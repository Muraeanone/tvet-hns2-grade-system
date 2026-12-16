"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent, requireRole } from "@/lib/auth/server";
import type { ActionResult } from "@/components/ui/form-feedback";

const subjectSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Subject code is required (e.g. HNS201).")
    .max(20),
  name: z.string().trim().min(2, "Subject name is required.").max(150),
  description: z.string().trim().max(400).optional(),
  levelId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid level."),
  semesterId: z.string().optional(),
  creditHours: z.coerce
    .number()
    .int()
    .min(1, "Credit hours must be at least 1.")
    .max(20),
});

const assignmentSchema = z.object({
  lecturerId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid lecturer."),
  subjectId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid subject."),
  classId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid class."),
  semesterId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid semester."),
});

function friendlyDbError(msg: string, fallback: string): string {
  if (msg.toLowerCase().includes("duplicate") || msg.includes("23505")) {
    return "A subject or assignment with those exact details already exists.";
  }
  return msg || fallback;
}

export async function createSubjectAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = subjectSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    levelId: formData.get("levelId"),
    semesterId: formData.get("semesterId") || undefined,
    creditHours: formData.get("creditHours") || 3,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid subject input.",
    };
  }

  const codeUpper = parsed.data.code.toUpperCase();
  const supabase = createClient();

  const { data, error } = await supabase
    .from("subjects")
    .insert({
      code: codeUpper,
      name: parsed.data.name,
      description: parsed.data.description || null,
      level_id: parsed.data.levelId,
      semester_id: parsed.data.semesterId || null,
      credit_hours: parsed.data.creditHours,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    return {
      success: false,
      message: friendlyDbError(error.message, "Failed to create subject."),
    };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "SUBJECT_CREATED",
    targetTable: "subjects",
    targetId: data.id,
    details: { code: codeUpper, name: parsed.data.name },
  });

  revalidatePath("/admin/subjects");
  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return {
    success: true,
    message: `Subject "${codeUpper} — ${parsed.data.name}" created.`,
  };
}

export async function updateSubjectAction(
  subjectId: string,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = subjectSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    levelId: formData.get("levelId"),
    semesterId: formData.get("semesterId") || undefined,
    creditHours: formData.get("creditHours") || 3,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid subject input.",
    };
  }

  const codeUpper = parsed.data.code.toUpperCase();
  const supabase = createClient();

  const { error } = await supabase
    .from("subjects")
    .update({
      code: codeUpper,
      name: parsed.data.name,
      description: parsed.data.description || null,
      level_id: parsed.data.levelId,
      semester_id: parsed.data.semesterId || null,
      credit_hours: parsed.data.creditHours,
    })
    .eq("id", subjectId);

  if (error) {
    return {
      success: false,
      message: friendlyDbError(error.message, "Failed to update subject."),
    };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "SUBJECT_UPDATED",
    targetTable: "subjects",
    targetId: subjectId,
    details: { code: codeUpper, name: parsed.data.name },
  });

  revalidatePath("/admin/subjects");
  revalidatePath("/admin/users");
  return { success: true, message: `Subject "${codeUpper}" updated.` };
}

export async function toggleSubjectActiveAction(
  subjectId: string,
  nextActive: boolean
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase
    .from("subjects")
    .update({ is_active: nextActive })
    .eq("id", subjectId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: nextActive ? "SUBJECT_ACTIVATED" : "SUBJECT_DEACTIVATED",
    targetTable: "subjects",
    targetId: subjectId,
  });

  revalidatePath("/admin/subjects");
  revalidatePath("/admin");
  return {
    success: true,
    message: nextActive ? "Subject activated." : "Subject deactivated.",
  };
}

export async function createAssignmentAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = assignmentSchema.safeParse({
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
      message: "Duplicate assignment: that lecturer is already assigned to this subject, class, and semester.",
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
    return {
      success: false,
      message: friendlyDbError(error.message, "Failed to assign lecturer."),
    };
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

  revalidatePath("/admin/subjects");
  revalidatePath("/admin/users");
  return { success: true, message: "Lecturer assigned to subject and class." };
}

export async function updateAssignmentLecturerAction(
  assignmentId: string,
  newLecturerId: string
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase
    .from("lecturer_assignments")
    .update({ lecturer_id: newLecturerId })
    .eq("id", assignmentId);

  if (error) {
    return {
      success: false,
      message: friendlyDbError(
        error.message,
        "Cannot reassign: lecturer already has this exact subject/class/semester."
      ),
    };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "LECTURER_REASSIGNED",
    targetTable: "lecturer_assignments",
    targetId: assignmentId,
    details: { new_lecturer_id: newLecturerId },
  });

  revalidatePath("/admin/subjects");
  revalidatePath("/admin/users");
  return { success: true, message: "Assignment updated." };
}

export async function deleteAssignmentAction(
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

  revalidatePath("/admin/subjects");
  revalidatePath("/admin/users");
  return { success: true, message: "Assignment removed." };
}
