"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent, requireRole } from "@/lib/auth/server";
import type { ActionResult } from "@/components/ui/form-feedback";

const dateRangeRefine = (
  data: { startDate?: string; endDate?: string },
  ctx: z.RefinementCtx
) => {
  if (data.startDate && data.endDate && data.startDate > data.endDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Start date cannot be later than end date.",
      path: ["endDate"],
    });
  }
};

const academicYearSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(4, "Academic year name is required (e.g. 2025/2026)."),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    isCurrent: z.boolean().default(false),
  })
  .superRefine(dateRangeRefine);

const semesterSchema = z
  .object({
    academicYearId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid academic year."),
    name: z.string().trim().min(2, "Semester name is required (e.g. Semester 1)."),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    resultsVisible: z.boolean().default(true),
    isCurrent: z.boolean().default(false),
  })
  .superRefine(dateRangeRefine);

const levelSchema = z.object({
  code: z.string().trim().min(2, "Level code is required (e.g. HNS2).").max(20),
  name: z.string().trim().min(3, "Level name is required."),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

const classSchema = z.object({
  name: z.string().trim().min(2, "Class name is required (e.g. HNS2-A)."),
  levelId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid level."),
  academicYearId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid academic year."),
  description: z.string().trim().max(200).optional(),
  capacity: z
    .union([z.literal(""), z.coerce.number().int().positive("Capacity must be positive.")])
    .optional(),
});

function friendlyDbError(message: string, fallback: string): string {
  if (message.toLowerCase().includes("duplicate") || message.includes("23505")) {
    return "A record with that name or code already exists.";
  }
  return message || fallback;
}

// ----------------------------------------------------------------------------
// Academic Years
// ----------------------------------------------------------------------------

export async function createAcademicYearAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = academicYearSchema.safeParse({
    name: formData.get("name"),
    startDate: formData.get("startDate") || undefined,
    endDate: formData.get("endDate") || undefined,
    isCurrent: formData.get("isCurrent") === "on",
  });

  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = createClient();

  if (parsed.data.isCurrent) {
    await supabase
      .from("academic_years")
      .update({ is_current: false })
      .neq("id", "00000000-0000-0000-0000-000000000000");
  }

  const { data, error } = await supabase
    .from("academic_years")
    .insert({
      name: parsed.data.name,
      start_date: parsed.data.startDate || null,
      end_date: parsed.data.endDate || null,
      is_current: parsed.data.isCurrent,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, message: friendlyDbError(error.message, "Failed to create academic year.") };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "ACADEMIC_YEAR_CREATED",
    targetTable: "academic_years",
    targetId: data.id,
    details: { name: parsed.data.name },
  });

  revalidatePath("/admin/academic");
  revalidatePath("/admin");
  return { success: true, message: `Academic year "${parsed.data.name}" created.` };
}

export async function updateAcademicYearAction(
  yearId: string,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = academicYearSchema.safeParse({
    name: formData.get("name"),
    startDate: formData.get("startDate") || undefined,
    endDate: formData.get("endDate") || undefined,
    isCurrent: false,
  });

  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("academic_years")
    .update({
      name: parsed.data.name,
      start_date: parsed.data.startDate || null,
      end_date: parsed.data.endDate || null,
    })
    .eq("id", yearId);

  if (error) {
    return { success: false, message: friendlyDbError(error.message, "Failed to update academic year.") };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "ACADEMIC_YEAR_UPDATED",
    targetTable: "academic_years",
    targetId: yearId,
    details: { name: parsed.data.name },
  });

  revalidatePath("/admin/academic");
  revalidatePath("/admin");
  return { success: true, message: `Academic year "${parsed.data.name}" updated.` };
}

export async function toggleAcademicYearActiveAction(
  yearId: string,
  nextActive: boolean,
  isCurrent: boolean
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  if (!nextActive && isCurrent) {
    return {
      success: false,
      message: "Set another academic year as current before deactivating this one.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("academic_years")
    .update({ is_active: nextActive })
    .eq("id", yearId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: nextActive ? "ACADEMIC_YEAR_ACTIVATED" : "ACADEMIC_YEAR_DEACTIVATED",
    targetTable: "academic_years",
    targetId: yearId,
  });

  revalidatePath("/admin/academic");
  revalidatePath("/admin");
  return {
    success: true,
    message: nextActive ? "Academic year activated." : "Academic year deactivated.",
  };
}

export async function setCurrentAcademicYearAction(
  yearId: string
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  await supabase
    .from("academic_years")
    .update({ is_current: false })
    .neq("id", yearId);

  const { error } = await supabase
    .from("academic_years")
    .update({ is_current: true, is_active: true })
    .eq("id", yearId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "ACADEMIC_YEAR_SET_CURRENT",
    targetTable: "academic_years",
    targetId: yearId,
  });

  revalidatePath("/admin/academic");
  revalidatePath("/admin");
  return { success: true, message: "Current academic year updated." };
}

// ----------------------------------------------------------------------------
// Semesters
// ----------------------------------------------------------------------------

export async function createSemesterAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = semesterSchema.safeParse({
    academicYearId: formData.get("academicYearId"),
    name: formData.get("name"),
    startDate: formData.get("startDate") || undefined,
    endDate: formData.get("endDate") || undefined,
    resultsVisible: formData.get("resultsVisible") === "on",
    isCurrent: formData.get("isCurrent") === "on",
  });

  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = createClient();

  if (parsed.data.isCurrent) {
    await supabase
      .from("semesters")
      .update({ is_current: false })
      .neq("id", "00000000-0000-0000-0000-000000000000");
  }

  const { data, error } = await supabase
    .from("semesters")
    .insert({
      academic_year_id: parsed.data.academicYearId,
      name: parsed.data.name,
      start_date: parsed.data.startDate || null,
      end_date: parsed.data.endDate || null,
      results_visible_to_students: parsed.data.resultsVisible,
      is_current: parsed.data.isCurrent,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, message: friendlyDbError(error.message, "Failed to create semester.") };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "SEMESTER_CREATED",
    targetTable: "semesters",
    targetId: data.id,
    details: { name: parsed.data.name },
  });

  revalidatePath("/admin/academic");
  revalidatePath("/admin");
  return { success: true, message: `Semester "${parsed.data.name}" created.` };
}

export async function updateSemesterAction(
  semesterId: string,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = semesterSchema.safeParse({
    academicYearId: formData.get("academicYearId"),
    name: formData.get("name"),
    startDate: formData.get("startDate") || undefined,
    endDate: formData.get("endDate") || undefined,
    resultsVisible: true,
    isCurrent: false,
  });

  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("semesters")
    .update({
      academic_year_id: parsed.data.academicYearId,
      name: parsed.data.name,
      start_date: parsed.data.startDate || null,
      end_date: parsed.data.endDate || null,
    })
    .eq("id", semesterId);

  if (error) {
    return { success: false, message: friendlyDbError(error.message, "Failed to update semester.") };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "SEMESTER_UPDATED",
    targetTable: "semesters",
    targetId: semesterId,
    details: { name: parsed.data.name },
  });

  revalidatePath("/admin/academic");
  revalidatePath("/admin");
  return { success: true, message: `Semester "${parsed.data.name}" updated.` };
}

export async function setCurrentSemesterAction(
  semesterId: string
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  await supabase
    .from("semesters")
    .update({ is_current: false })
    .neq("id", semesterId);

  const { error } = await supabase
    .from("semesters")
    .update({ is_current: true, is_active: true })
    .eq("id", semesterId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "SEMESTER_SET_CURRENT",
    targetTable: "semesters",
    targetId: semesterId,
  });

  revalidatePath("/admin/academic");
  revalidatePath("/admin");
  return { success: true, message: "Current semester updated." };
}

export async function toggleSemesterActiveAction(
  semesterId: string,
  nextActive: boolean,
  isCurrent: boolean
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  if (!nextActive && isCurrent) {
    return {
      success: false,
      message: "Set another semester as current before deactivating this one.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("semesters")
    .update({ is_active: nextActive })
    .eq("id", semesterId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: nextActive ? "SEMESTER_ACTIVATED" : "SEMESTER_DEACTIVATED",
    targetTable: "semesters",
    targetId: semesterId,
  });

  revalidatePath("/admin/academic");
  return {
    success: true,
    message: nextActive ? "Semester activated." : "Semester deactivated.",
  };
}

export async function toggleSemesterVisibilityAction(
  semesterId: string,
  nextVisible: boolean
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase
    .from("semesters")
    .update({ results_visible_to_students: nextVisible })
    .eq("id", semesterId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "SEMESTER_VISIBILITY_UPDATED",
    targetTable: "semesters",
    targetId: semesterId,
    details: { results_visible_to_students: nextVisible },
  });

  revalidatePath("/admin/academic");
  return {
    success: true,
    message: nextVisible
      ? "Semester results are now visible to students."
      : "Semester results are now hidden from students.",
  };
}

// ----------------------------------------------------------------------------
// Levels
// ----------------------------------------------------------------------------

export async function createLevelAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = levelSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
    sortOrder: formData.get("sortOrder") || 0,
  });

  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = createClient();
  const codeUpper = parsed.data.code.toUpperCase();

  const { data, error } = await supabase
    .from("levels")
    .insert({
      code: codeUpper,
      name: parsed.data.name,
      sort_order: parsed.data.sortOrder,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, message: friendlyDbError(error.message, "Failed to create level.") };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "LEVEL_CREATED",
    targetTable: "levels",
    targetId: data.id,
    details: { code: codeUpper, sort_order: parsed.data.sortOrder },
  });

  revalidatePath("/admin/academic");
  return { success: true, message: `Level "${codeUpper}" created.` };
}

export async function updateLevelAction(
  levelId: string,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = levelSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
    sortOrder: formData.get("sortOrder") || 0,
  });

  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = createClient();
  const codeUpper = parsed.data.code.toUpperCase();

  const { error } = await supabase
    .from("levels")
    .update({
      code: codeUpper,
      name: parsed.data.name,
      sort_order: parsed.data.sortOrder,
    })
    .eq("id", levelId);

  if (error) {
    return { success: false, message: friendlyDbError(error.message, "Failed to update level.") };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "LEVEL_UPDATED",
    targetTable: "levels",
    targetId: levelId,
    details: { code: codeUpper, sort_order: parsed.data.sortOrder },
  });

  revalidatePath("/admin/academic");
  return { success: true, message: `Level "${codeUpper}" updated.` };
}

// ----------------------------------------------------------------------------
// Classes
// ----------------------------------------------------------------------------

export async function createClassAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = classSchema.safeParse({
    name: formData.get("name"),
    levelId: formData.get("levelId"),
    academicYearId: formData.get("academicYearId"),
    description: formData.get("description") || undefined,
    capacity: formData.get("capacity") || "",
  });

  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("classes")
    .insert({
      name: parsed.data.name,
      level_id: parsed.data.levelId,
      academic_year_id: parsed.data.academicYearId,
      description: parsed.data.description || null,
      capacity:
        typeof parsed.data.capacity === "number" ? parsed.data.capacity : null,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, message: friendlyDbError(error.message, "Failed to create class.") };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "CLASS_CREATED",
    targetTable: "classes",
    targetId: data.id,
    details: { name: parsed.data.name },
  });

  revalidatePath("/admin/academic");
  revalidatePath("/admin");
  return { success: true, message: `Class "${parsed.data.name}" created.` };
}

export async function updateClassAction(
  classId: string,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = classSchema.safeParse({
    name: formData.get("name"),
    levelId: formData.get("levelId"),
    academicYearId: formData.get("academicYearId"),
    description: formData.get("description") || undefined,
    capacity: formData.get("capacity") || "",
  });

  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("classes")
    .update({
      name: parsed.data.name,
      level_id: parsed.data.levelId,
      academic_year_id: parsed.data.academicYearId,
      description: parsed.data.description || null,
      capacity:
        typeof parsed.data.capacity === "number" ? parsed.data.capacity : null,
    })
    .eq("id", classId);

  if (error) {
    return { success: false, message: friendlyDbError(error.message, "Failed to update class.") };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "CLASS_UPDATED",
    targetTable: "classes",
    targetId: classId,
    details: { name: parsed.data.name },
  });

  revalidatePath("/admin/academic");
  return { success: true, message: `Class "${parsed.data.name}" updated.` };
}

export async function toggleClassActiveAction(
  classId: string,
  nextActive: boolean
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase
    .from("classes")
    .update({ is_active: nextActive })
    .eq("id", classId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: nextActive ? "CLASS_ACTIVATED" : "CLASS_DEACTIVATED",
    targetTable: "classes",
    targetId: classId,
  });

  revalidatePath("/admin/academic");
  return {
    success: true,
    message: nextActive ? "Class activated." : "Class deactivated.",
  };
}

export async function deleteClassAction(classId: string): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase.from("classes").delete().eq("id", classId);

  if (error) {
    return {
      success: false,
      message:
        "Cannot delete this class because students, assignments, or results are linked to it.",
    };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "CLASS_DELETED",
    targetTable: "classes",
    targetId: classId,
  });

  revalidatePath("/admin/academic");
  revalidatePath("/admin");
  return { success: true, message: "Class deleted." };
}
