"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { usernameToInternalEmail } from "@/lib/auth/rbac";
import { logAuditEvent, requireRole } from "@/lib/auth/server";
import type { ActionResult } from "@/components/ui/form-feedback";

const registerStudentSchema = z.object({
  studentId: z
    .string()
    .trim()
    .min(3, "Student ID must be at least 3 characters.")
    .max(40),
  fullName: z.string().trim().min(2, "Full name is required.").max(120),
  password: z
    .string()
    .min(8, "Initial password must be at least 8 characters.")
    .max(100),
  classId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid class."),
  semesterId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid semester."),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(200).optional(),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactPhone: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(300).optional(),
});

const updateStudentSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required.").max(120),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(200).optional(),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactPhone: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(300).optional(),
});

const transferStudentSchema = z.object({
  studentId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid identifier."),
  classId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a destination class."),
  semesterId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a semester."),
});

const resetPasswordSchema = z.object({
  studentId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid identifier."),
  newPassword: z
    .string()
    .min(8, "Temporary password must be at least 8 characters.")
    .max(100),
});

const bulkRowSchema = z.object({
  studentId: z.string().trim().min(3, "Student ID is required.").max(40),
  fullName: z.string().trim().min(2, "Full name is required.").max(120),
  password: z.string().min(8, "Password must be at least 8 characters.").max(100),
  classId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Valid class is required."),
  semesterId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Valid semester is required."),
  phone: z.string().trim().max(40).optional(),
});

export interface BulkImportSummary {
  created: number;
  failed: { rowNumber: number; studentId: string; reason: string }[];
}

export async function registerStudentAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);

  const parsed = registerStudentSchema.safeParse({
    studentId: formData.get("studentId"),
    fullName: formData.get("fullName"),
    password: formData.get("password"),
    classId: formData.get("classId"),
    semesterId: formData.get("semesterId"),
    phone: formData.get("phone") || undefined,
    address: formData.get("address") || undefined,
    emergencyContactName: formData.get("emergencyContactName") || undefined,
    emergencyContactPhone: formData.get("emergencyContactPhone") || undefined,
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid student details.",
    };
  }

  const normalizedId = parsed.data.studentId.toUpperCase();
  let authEmail: string;
  try {
    authEmail = usernameToInternalEmail(normalizedId);
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Invalid Student ID format.",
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
      message: `Student ID "${normalizedId}" is already registered.`,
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
    role: "student",
    is_active: true,
    must_change_password: true,
    phone: parsed.data.phone || null,
    address: parsed.data.address || null,
    emergency_contact_name: parsed.data.emergencyContactName || null,
    emergency_contact_phone: parsed.data.emergencyContactPhone || null,
    notes: parsed.data.notes || null,
  });

  if (profileError) {
    await adminClient.auth.admin.deleteUser(newUserId);
    return {
      success: false,
      message: `Failed to create student profile: ${profileError.message}`,
    };
  }

  const { error: enrollError } = await adminClient
    .from("student_enrollments")
    .insert({
      student_id: newUserId,
      class_id: parsed.data.classId,
      semester_id: parsed.data.semesterId,
    });

  if (enrollError) {
    await adminClient.auth.admin.deleteUser(newUserId);
    return {
      success: false,
      message: `Failed to assign student to class: ${enrollError.message}`,
    };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "STUDENT_CREATED",
    targetTable: "profiles",
    targetId: newUserId,
    details: {
      student_id: normalizedId,
      class_id: parsed.data.classId,
      semester_id: parsed.data.semesterId,
    },
  });

  revalidatePath("/admin/students");
  revalidatePath("/admin/academic");
  revalidatePath("/admin");
  return {
    success: true,
    message: `Student "${parsed.data.fullName}" (${normalizedId}) registered and assigned.`,
  };
}

export async function updateStudentAction(
  studentUuid: string,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = updateStudentSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone") || undefined,
    address: formData.get("address") || undefined,
    emergencyContactName: formData.get("emergencyContactName") || undefined,
    emergencyContactPhone: formData.get("emergencyContactPhone") || undefined,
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
      phone: parsed.data.phone || null,
      address: parsed.data.address || null,
      emergency_contact_name: parsed.data.emergencyContactName || null,
      emergency_contact_phone: parsed.data.emergencyContactPhone || null,
      notes: parsed.data.notes || null,
    })
    .eq("id", studentUuid)
    .eq("role", "student");

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "STUDENT_UPDATED",
    targetTable: "profiles",
    targetId: studentUuid,
    details: { full_name: parsed.data.fullName },
  });

  revalidatePath("/admin/students");
  return { success: true, message: "Student information updated." };
}

export async function transferStudentClassAction(
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = transferStudentSchema.safeParse({
    studentId: formData.get("studentId"),
    classId: formData.get("classId"),
    semesterId: formData.get("semesterId"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid transfer details.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase.from("student_enrollments").upsert(
    {
      student_id: parsed.data.studentId,
      class_id: parsed.data.classId,
      semester_id: parsed.data.semesterId,
    },
    { onConflict: "student_id,semester_id" }
  );

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "STUDENT_TRANSFERRED",
    targetTable: "student_enrollments",
    targetId: parsed.data.studentId,
    details: {
      class_id: parsed.data.classId,
      semester_id: parsed.data.semesterId,
    },
  });

  revalidatePath("/admin/students");
  revalidatePath("/admin/academic");
  return { success: true, message: "Student class assignment updated." };
}

export async function toggleStudentActiveAction(
  studentUuid: string,
  nextActive: boolean
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase
    .from("profiles")
    .update({ is_active: nextActive })
    .eq("id", studentUuid)
    .eq("role", "student");

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: nextActive ? "STUDENT_ACTIVATED" : "STUDENT_DEACTIVATED",
    targetTable: "profiles",
    targetId: studentUuid,
  });

  revalidatePath("/admin/students");
  revalidatePath("/admin");
  return {
    success: true,
    message: nextActive
      ? "Student account reactivated."
      : "Student account deactivated.",
  };
}

export async function resetStudentPasswordAction(
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = resetPasswordSchema.safeParse({
    studentId: formData.get("studentId"),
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
    parsed.data.studentId,
    { password: parsed.data.newPassword }
  );

  if (authError) {
    return { success: false, message: authError.message };
  }

  await adminClient
    .from("profiles")
    .update({ must_change_password: true })
    .eq("id", parsed.data.studentId);

  await logAuditEvent({
    actorId: admin.id,
    action: "STUDENT_PASSWORD_RESET",
    targetTable: "profiles",
    targetId: parsed.data.studentId,
  });

  revalidatePath("/admin/students");
  return {
    success: true,
    message: "Temporary password updated. Student will be prompted to change it on next login.",
  };
}

export async function bulkImportStudentsAction(
  rows: {
    rowNumber: number;
    studentId: string;
    fullName: string;
    password: string;
    classId: string;
    semesterId: string;
    phone?: string;
  }[]
): Promise<BulkImportSummary> {
  const admin = await requireRole(["admin"]);
  const adminClient = createAdminClient();

  let created = 0;
  const failed: { rowNumber: number; studentId: string; reason: string }[] = [];

  for (const row of rows) {
    const parsed = bulkRowSchema.safeParse(row);
    if (!parsed.success) {
      failed.push({
        rowNumber: row.rowNumber,
        studentId: row.studentId || "—",
        reason: parsed.error.issues[0]?.message ?? "Invalid row data.",
      });
      continue;
    }

    const normalizedId = parsed.data.studentId.toUpperCase();
    let authEmail: string;
    try {
      authEmail = usernameToInternalEmail(normalizedId);
    } catch (err) {
      failed.push({
        rowNumber: row.rowNumber,
        studentId: normalizedId,
        reason: err instanceof Error ? err.message : "Invalid Student ID.",
      });
      continue;
    }

    const { data: existing } = await adminClient
      .from("profiles")
      .select("id")
      .ilike("username", normalizedId)
      .maybeSingle();

    if (existing) {
      failed.push({
        rowNumber: row.rowNumber,
        studentId: normalizedId,
        reason: "Student ID already exists.",
      });
      continue;
    }

    const { data: authData, error: authError } =
      await adminClient.auth.admin.createUser({
        email: authEmail,
        password: parsed.data.password,
        email_confirm: true,
      });

    if (authError || !authData.user) {
      failed.push({
        rowNumber: row.rowNumber,
        studentId: normalizedId,
        reason: authError?.message ?? "Auth creation failed.",
      });
      continue;
    }

    const uid = authData.user.id;
    const { error: profileError } = await adminClient.from("profiles").insert({
      id: uid,
      username: normalizedId,
      full_name: parsed.data.fullName,
      role: "student",
      is_active: true,
      must_change_password: true,
      phone: parsed.data.phone || null,
    });

    if (profileError) {
      await adminClient.auth.admin.deleteUser(uid);
      failed.push({
        rowNumber: row.rowNumber,
        studentId: normalizedId,
        reason: profileError.message,
      });
      continue;
    }

    const { error: enrollError } = await adminClient
      .from("student_enrollments")
      .insert({
        student_id: uid,
        class_id: parsed.data.classId,
        semester_id: parsed.data.semesterId,
      });

    if (enrollError) {
      await adminClient.auth.admin.deleteUser(uid);
      failed.push({
        rowNumber: row.rowNumber,
        studentId: normalizedId,
        reason: enrollError.message,
      });
      continue;
    }

    created += 1;
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "STUDENTS_BULK_IMPORTED",
    targetTable: "profiles",
    details: { created, failed_count: failed.length },
  });

  revalidatePath("/admin/students");
  revalidatePath("/admin/academic");
  revalidatePath("/admin");

  return { created, failed };
}
