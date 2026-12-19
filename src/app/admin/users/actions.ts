"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { usernameToInternalEmail } from "@/lib/auth/rbac";
import { logAuditEvent, requireRole } from "@/lib/auth/server";
import type { ActionResult } from "@/components/ui/form-feedback";

const registerLecturerSchema = z.object({
  lecturerId: z
    .string()
    .trim()
    .min(3, "Lecturer ID must be at least 3 characters.")
    .max(40),
  fullName: z.string().trim().min(2, "Full name is required.").max(120),
  password: z
    .string()
    .min(8, "Initial password must be at least 8 characters.")
    .max(100),
  contactEmail: z
    .union([z.literal(""), z.string().email("Enter a valid email address.")])
    .optional(),
  phone: z.string().trim().max(40).optional(),
  specialization: z.string().trim().max(120).optional(),
  qualification: z.string().trim().max(120).optional(),
  address: z.string().trim().max(200).optional(),
  officeRoom: z.string().trim().max(80).optional(),
  employmentType: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(300).optional(),
  subjectId: z.string().optional(),
  classId: z.string().optional(),
  semesterId: z.string().optional(),
});

const updateLecturerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required.").max(120),
  contactEmail: z
    .union([z.literal(""), z.string().email("Enter a valid email address.")])
    .optional(),
  phone: z.string().trim().max(40).optional(),
  specialization: z.string().trim().max(120).optional(),
  qualification: z.string().trim().max(120).optional(),
  address: z.string().trim().max(200).optional(),
  officeRoom: z.string().trim().max(80).optional(),
  employmentType: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(300).optional(),
});

const resetPasswordSchema = z.object({
  lecturerId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid identifier."),
  newPassword: z
    .string()
    .min(8, "Temporary password must be at least 8 characters.")
    .max(100),
});

const assignLecturerSchema = z.object({
  lecturerId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid lecturer."),
  subjectId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid subject."),
  classId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid class."),
  semesterId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid semester."),
});

export async function registerLecturerAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);

  const parsed = registerLecturerSchema.safeParse({
    lecturerId: formData.get("lecturerId"),
    fullName: formData.get("fullName"),
    password: formData.get("password"),
    contactEmail: formData.get("contactEmail") || "",
    phone: formData.get("phone") || undefined,
    specialization: formData.get("specialization") || undefined,
    qualification: formData.get("qualification") || undefined,
    address: formData.get("address") || undefined,
    officeRoom: formData.get("officeRoom") || undefined,
    employmentType: formData.get("employmentType") || undefined,
    notes: formData.get("notes") || undefined,
    subjectId: formData.get("subjectId") || undefined,
    classId: formData.get("classId") || undefined,
    semesterId: formData.get("semesterId") || undefined,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid lecturer details.",
    };
  }

  const normalizedId = parsed.data.lecturerId.toUpperCase();
  let authEmail: string;
  try {
    authEmail = usernameToInternalEmail(normalizedId);
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Invalid Lecturer ID format.",
    };
  }

  const supabase = createClient();
  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .ilike("username", normalizedId)
    .maybeSingle();

  if (existing) {
    return {
      success: false,
      message: `Lecturer ID "${normalizedId}" is already registered.`,
    };
  }

  const adminClient = createAdminClient();
  const { data: authData, error: authError } =
    await adminClient.auth.admin.createUser({
      email: authEmail,
      password: parsed.data.password,
      email_confirm: true,
    });

  if (authError || !authData.user) {
    return {
      success: false,
      message: authError?.message ?? "Failed to create authentication account.",
    };
  }

  const newUserId = authData.user.id;

  const { error: profileError } = await adminClient.from("profiles").insert({
    id: newUserId,
    username: normalizedId,
    full_name: parsed.data.fullName,
    role: "lecturer",
    is_active: true,
    must_change_password: true,
    contact_email: parsed.data.contactEmail || null,
    phone: parsed.data.phone || null,
    specialization: parsed.data.specialization || null,
    qualification: parsed.data.qualification || null,
    address: parsed.data.address || null,
    office_room: parsed.data.officeRoom || null,
    employment_type: parsed.data.employmentType || null,
    notes: parsed.data.notes || null,
  });

  if (profileError) {
    await adminClient.auth.admin.deleteUser(newUserId);
    return {
      success: false,
      message: `Failed to create lecturer profile: ${profileError.message}`,
    };
  }

  // Optional initial subject + class assignment
  if (parsed.data.subjectId && parsed.data.classId && parsed.data.semesterId) {
    const { error: assignErr } = await adminClient
      .from("lecturer_assignments")
      .insert({
        lecturer_id: newUserId,
        subject_id: parsed.data.subjectId,
        class_id: parsed.data.classId,
        semester_id: parsed.data.semesterId,
      });

    if (assignErr) {
      // Account is created; report warning cleanly
      await logAuditEvent({
        actorId: admin.id,
        action: "LECTURER_CREATED",
        targetTable: "profiles",
        targetId: newUserId,
        details: { lecturer_id: normalizedId },
      });
      revalidatePath("/admin/users");
      revalidatePath("/admin");
      return {
        success: true,
        message: `Lecturer "${parsed.data.fullName}" registered, but initial assignment failed: ${assignErr.message}`,
      };
    }
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "LECTURER_CREATED",
    targetTable: "profiles",
    targetId: newUserId,
    details: { lecturer_id: normalizedId },
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin/subjects");
  revalidatePath("/admin");
  return {
    success: true,
    message: `Lecturer "${parsed.data.fullName}" (${normalizedId}) registered.`,
  };
}

export async function updateLecturerAction(
  lecturerUuid: string,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = updateLecturerSchema.safeParse({
    fullName: formData.get("fullName"),
    contactEmail: formData.get("contactEmail") || "",
    phone: formData.get("phone") || undefined,
    specialization: formData.get("specialization") || undefined,
    qualification: formData.get("qualification") || undefined,
    address: formData.get("address") || undefined,
    officeRoom: formData.get("officeRoom") || undefined,
    employmentType: formData.get("employmentType") || undefined,
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      contact_email: parsed.data.contactEmail || null,
      phone: parsed.data.phone || null,
      specialization: parsed.data.specialization || null,
      qualification: parsed.data.qualification || null,
      address: parsed.data.address || null,
      office_room: parsed.data.officeRoom || null,
      employment_type: parsed.data.employmentType || null,
      notes: parsed.data.notes || null,
    })
    .eq("id", lecturerUuid)
    .eq("role", "lecturer");

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "LECTURER_UPDATED",
    targetTable: "profiles",
    targetId: lecturerUuid,
    details: { full_name: parsed.data.fullName },
  });

  revalidatePath("/admin/users");
  return { success: true, message: "Lecturer profile updated." };
}

export async function toggleLecturerActiveAction(
  lecturerUuid: string,
  nextActive: boolean
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase
    .from("profiles")
    .update({ is_active: nextActive })
    .eq("id", lecturerUuid)
    .eq("role", "lecturer");

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: nextActive ? "LECTURER_ACTIVATED" : "LECTURER_DEACTIVATED",
    targetTable: "profiles",
    targetId: lecturerUuid,
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return {
    success: true,
    message: nextActive
      ? "Lecturer account activated."
      : "Lecturer account deactivated.",
  };
}

export async function resetLecturerPasswordAction(
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = resetPasswordSchema.safeParse({
    lecturerId: formData.get("lecturerId"),
    newPassword: formData.get("newPassword"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid password.",
    };
  }

  const adminClient = createAdminClient();
  const { error: authError } = await adminClient.auth.admin.updateUserById(
    parsed.data.lecturerId,
    { password: parsed.data.newPassword }
  );

  if (authError) {
    return { success: false, message: authError.message };
  }

  await adminClient
    .from("profiles")
    .update({ must_change_password: true })
    .eq("id", parsed.data.lecturerId);

  await logAuditEvent({
    actorId: admin.id,
    action: "LECTURER_PASSWORD_RESET",
    targetTable: "profiles",
    targetId: parsed.data.lecturerId,
  });

  revalidatePath("/admin/users");
  return {
    success: true,
    message:
      "Temporary password reset. Lecturer will be required to change it on next login.",
  };
}

export async function assignLecturerSubjectClassAction(
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = assignLecturerSchema.safeParse({
    lecturerId: formData.get("lecturerId"),
    subjectId: formData.get("subjectId"),
    classId: formData.get("classId"),
    semesterId: formData.get("semesterId"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid assignment details.",
    };
  }

  const supabase = createClient();

  const { data: existing } = await supabase
    .from("lecturer_assignments")
    .select("id")
    .eq("lecturer_id", parsed.data.lecturerId)
    .eq("subject_id", parsed.data.subjectId)
    .eq("class_id", parsed.data.classId)
    .eq("semester_id", parsed.data.semesterId)
    .maybeSingle();

  if (existing) {
    return {
      success: false,
      message: "This lecturer is already assigned to that subject, class, and semester.",
    };
  }

  const { data, error } = await supabase
    .from("lecturer_assignments")
    .insert({
      lecturer_id: parsed.data.lecturerId,
      subject_id: parsed.data.subjectId,
      class_id: parsed.data.classId,
      semester_id: parsed.data.semesterId,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "LECTURER_ASSIGNED",
    targetTable: "lecturer_assignments",
    targetId: data.id,
    details: {
      lecturer_id: parsed.data.lecturerId,
      subject_id: parsed.data.subjectId,
      class_id: parsed.data.classId,
      semester_id: parsed.data.semesterId,
    },
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin/subjects");
  return { success: true, message: "Lecturer assigned to subject and class." };
}

export async function removeLecturerAssignmentAction(
  assignmentId: string
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase
    .from("lecturer_assignments")
    .delete()
    .eq("id", assignmentId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "LECTURER_ASSIGNMENT_REMOVED",
    targetTable: "lecturer_assignments",
    targetId: assignmentId,
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin/subjects");
  return { success: true, message: "Assignment removed." };
}
