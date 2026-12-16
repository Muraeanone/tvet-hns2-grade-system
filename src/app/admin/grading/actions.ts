"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent, requireRole } from "@/lib/auth/server";
import type { ActionResult } from "@/components/ui/form-feedback";

const gradingConfigSchema = z.object({
  name: z.string().trim().min(3, "Configuration name is required."),
  semesterId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid semester."),
  levelId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid level."),
  passMarkTotal: z.coerce
    .number()
    .min(0, "Pass mark must be >= 0.")
    .max(100, "Pass mark must be <= 100."),
  isActive: z.boolean().default(true),
});

const assessmentSchema = z.object({
  gradingConfigId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a grading configuration."),
  assessmentType: z.enum([
    "class_test",
    "assignment",
    "quiz",
    "midterm",
    "practical",
    "final",
    "other",
  ]),
  title: z.string().trim().min(2, "Assessment title is required.").max(100),
  maxMarks: z.coerce.number().positive("Maximum marks must be greater than 0."),
  weightPercentage: z.coerce
    .number()
    .min(0, "Weight must be >= 0.")
    .max(100, "Weight must be <= 100."),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

const gradeScaleSchema = z
  .object({
    gradingConfigId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a grading configuration."),
    letterGrade: z.string().trim().min(1, "Letter grade is required.").max(10),
    minPercentage: z.coerce.number().min(0).max(100),
    maxPercentage: z.coerce.number().min(0).max(100),
    statusLabel: z.enum(["Pass", "Fail"]),
    description: z.string().trim().max(120).optional(),
  })
  .refine((d) => d.minPercentage <= d.maxPercentage, {
    message: "Minimum percentage cannot exceed maximum percentage.",
    path: ["maxPercentage"],
  });

export async function createGradingConfigAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = gradingConfigSchema.safeParse({
    name: formData.get("name"),
    semesterId: formData.get("semesterId"),
    levelId: formData.get("levelId"),
    passMarkTotal: formData.get("passMarkTotal") ?? 50,
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid grading config.",
    };
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("grading_configs")
    .insert({
      name: parsed.data.name,
      semester_id: parsed.data.semesterId,
      level_id: parsed.data.levelId,
      pass_mark_total: parsed.data.passMarkTotal,
      is_active: parsed.data.isActive,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "GRADING_CONFIG_CREATED",
    targetTable: "grading_configs",
    targetId: data.id,
    details: { name: parsed.data.name, pass_mark_total: parsed.data.passMarkTotal },
  });

  revalidatePath("/admin/grading");
  revalidatePath("/admin");
  return {
    success: true,
    message: `Grading configuration "${parsed.data.name}" created.`,
  };
}

export async function updateGradingConfigAction(
  configId: string,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = gradingConfigSchema.safeParse({
    name: formData.get("name"),
    semesterId: formData.get("semesterId"),
    levelId: formData.get("levelId"),
    passMarkTotal: formData.get("passMarkTotal"),
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid grading config.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("grading_configs")
    .update({
      name: parsed.data.name,
      semester_id: parsed.data.semesterId,
      level_id: parsed.data.levelId,
      pass_mark_total: parsed.data.passMarkTotal,
      is_active: parsed.data.isActive,
    })
    .eq("id", configId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "GRADING_CONFIG_UPDATED",
    targetTable: "grading_configs",
    targetId: configId,
    details: { name: parsed.data.name, pass_mark_total: parsed.data.passMarkTotal },
  });

  revalidatePath("/admin/grading");
  revalidatePath("/admin");
  return { success: true, message: "Grading configuration updated." };
}

export async function createAssessmentConfigAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = assessmentSchema.safeParse({
    gradingConfigId: formData.get("gradingConfigId"),
    assessmentType: formData.get("assessmentType"),
    title: formData.get("title"),
    maxMarks: formData.get("maxMarks"),
    weightPercentage: formData.get("weightPercentage"),
    sortOrder: formData.get("sortOrder") || 0,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid assessment category.",
    };
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("assessment_configs")
    .insert({
      grading_config_id: parsed.data.gradingConfigId,
      assessment_type: parsed.data.assessmentType,
      title: parsed.data.title,
      max_marks: parsed.data.maxMarks,
      weight_percentage: parsed.data.weightPercentage,
      sort_order: parsed.data.sortOrder,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "ASSESSMENT_CATEGORY_CREATED",
    targetTable: "assessment_configs",
    targetId: data.id,
    details: {
      title: parsed.data.title,
      weight_percentage: parsed.data.weightPercentage,
    },
  });

  revalidatePath("/admin/grading");
  return {
    success: true,
    message: `Assessment category "${parsed.data.title}" added.`,
  };
}

export async function updateAssessmentConfigAction(
  assessmentId: string,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = assessmentSchema.safeParse({
    gradingConfigId: formData.get("gradingConfigId"),
    assessmentType: formData.get("assessmentType"),
    title: formData.get("title"),
    maxMarks: formData.get("maxMarks"),
    weightPercentage: formData.get("weightPercentage"),
    sortOrder: formData.get("sortOrder") || 0,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid assessment category.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("assessment_configs")
    .update({
      assessment_type: parsed.data.assessmentType,
      title: parsed.data.title,
      max_marks: parsed.data.maxMarks,
      weight_percentage: parsed.data.weightPercentage,
      sort_order: parsed.data.sortOrder,
    })
    .eq("id", assessmentId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "ASSESSMENT_CATEGORY_UPDATED",
    targetTable: "assessment_configs",
    targetId: assessmentId,
    details: {
      title: parsed.data.title,
      weight_percentage: parsed.data.weightPercentage,
    },
  });

  revalidatePath("/admin/grading");
  return { success: true, message: `Assessment "${parsed.data.title}" updated.` };
}

export async function toggleAssessmentActiveAction(
  assessmentId: string,
  nextActive: boolean
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase
    .from("assessment_configs")
    .update({ is_active: nextActive })
    .eq("id", assessmentId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: nextActive
      ? "ASSESSMENT_CATEGORY_ACTIVATED"
      : "ASSESSMENT_CATEGORY_DEACTIVATED",
    targetTable: "assessment_configs",
    targetId: assessmentId,
  });

  revalidatePath("/admin/grading");
  return {
    success: true,
    message: nextActive ? "Assessment activated." : "Assessment deactivated.",
  };
}

export async function createGradeScaleAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = gradeScaleSchema.safeParse({
    gradingConfigId: formData.get("gradingConfigId"),
    letterGrade: formData.get("letterGrade"),
    minPercentage: formData.get("minPercentage"),
    maxPercentage: formData.get("maxPercentage"),
    statusLabel: formData.get("statusLabel"),
    description: formData.get("description") || undefined,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid grade scale.",
    };
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("grade_scales")
    .insert({
      grading_config_id: parsed.data.gradingConfigId,
      letter_grade: parsed.data.letterGrade.toUpperCase(),
      min_percentage: parsed.data.minPercentage,
      max_percentage: parsed.data.maxPercentage,
      status_label: parsed.data.statusLabel,
      description: parsed.data.description || null,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "GRADE_SCALE_CREATED",
    targetTable: "grade_scales",
    targetId: data.id,
    details: {
      letter_grade: parsed.data.letterGrade.toUpperCase(),
      min: parsed.data.minPercentage,
      max: parsed.data.maxPercentage,
    },
  });

  revalidatePath("/admin/grading");
  return {
    success: true,
    message: `Grade "${parsed.data.letterGrade.toUpperCase()}" added.`,
  };
}

export async function updateGradeScaleAction(
  scaleId: string,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = gradeScaleSchema.safeParse({
    gradingConfigId: formData.get("gradingConfigId"),
    letterGrade: formData.get("letterGrade"),
    minPercentage: formData.get("minPercentage"),
    maxPercentage: formData.get("maxPercentage"),
    statusLabel: formData.get("statusLabel"),
    description: formData.get("description") || undefined,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid grade scale.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("grade_scales")
    .update({
      letter_grade: parsed.data.letterGrade.toUpperCase(),
      min_percentage: parsed.data.minPercentage,
      max_percentage: parsed.data.maxPercentage,
      status_label: parsed.data.statusLabel,
      description: parsed.data.description || null,
    })
    .eq("id", scaleId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "GRADE_SCALE_UPDATED",
    targetTable: "grade_scales",
    targetId: scaleId,
    details: { letter_grade: parsed.data.letterGrade.toUpperCase() },
  });

  revalidatePath("/admin/grading");
  return { success: true, message: "Grade scale updated." };
}

export async function deleteGradeScaleAction(
  scaleId: string
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase.from("grade_scales").delete().eq("id", scaleId);
  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "GRADE_SCALE_DELETED",
    targetTable: "grade_scales",
    targetId: scaleId,
  });

  revalidatePath("/admin/grading");
  return { success: true, message: "Grade scale removed." };
}
