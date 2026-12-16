"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent, requireRole } from "@/lib/auth/server";
import {
  canAdminTransitionResult,
  canAdminUnpublishResult,
  validateRejectionReason,
} from "@/lib/results/admin-workflow";
import type { ResultStatus } from "@/types/database";
import type { ActionResult } from "@/components/ui/form-feedback";

const batchKeySchema = z.object({
  subjectId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid identifier."),
  classId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid identifier."),
  semesterId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid identifier."),
  assessmentConfigId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid identifier."),
});

async function fetchBatchRows(
  subjectId: string,
  classId: string,
  semesterId: string,
  assessmentConfigId: string
) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("results")
    .select("id, status")
    .eq("subject_id", subjectId)
    .eq("class_id", classId)
    .eq("semester_id", semesterId)
    .eq("assessment_config_id", assessmentConfigId)
    .neq("status", "draft");

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function approveSubmissionAction(payload: {
  subjectId: string;
  classId: string;
  semesterId: string;
  assessmentConfigId: string;
}): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = batchKeySchema.safeParse(payload);
  if (!parsed.success) {
    return { success: false, message: "Invalid submission identifier." };
  }

  const { subjectId, classId, semesterId, assessmentConfigId } = parsed.data;
  const rows = await fetchBatchRows(
    subjectId,
    classId,
    semesterId,
    assessmentConfigId
  );

  const eligibleIds = rows
    .filter((r) => canAdminTransitionResult(r.status as ResultStatus, "approved").allowed)
    .map((r) => r.id);

  if (eligibleIds.length === 0) {
    return {
      success: false,
      message: "No pending or rejected results in this batch require approval.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("results")
    .update({
      status: "approved",
      approved_by: admin.id,
      reviewed_at: new Date().toISOString(),
      review_notes: null,
    })
    .in("id", eligibleIds);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "RESULTS_APPROVED",
    targetTable: "results",
    details: {
      subject_id: subjectId,
      class_id: classId,
      semester_id: semesterId,
      assessment_config_id: assessmentConfigId,
      count: eligibleIds.length,
    },
  });

  revalidatePath("/admin/results");
  revalidatePath("/admin");
  revalidatePath("/lecturer");
  revalidatePath("/lecturer/upload");
  return {
    success: true,
    message: `Approved ${eligibleIds.length} student result(s). Ready to publish.`,
  };
}

export async function rejectSubmissionAction(payload: {
  subjectId: string;
  classId: string;
  semesterId: string;
  assessmentConfigId: string;
  reason: string;
}): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = batchKeySchema.safeParse(payload);
  if (!parsed.success) {
    return { success: false, message: "Invalid submission identifier." };
  }

  const reasonCheck = validateRejectionReason(payload.reason);
  if (!reasonCheck.valid) {
    return { success: false, message: reasonCheck.error ?? "Invalid reason." };
  }

  const { subjectId, classId, semesterId, assessmentConfigId } = parsed.data;
  const rows = await fetchBatchRows(
    subjectId,
    classId,
    semesterId,
    assessmentConfigId
  );

  const eligibleIds = rows
    .filter((r) => canAdminTransitionResult(r.status as ResultStatus, "rejected").allowed)
    .map((r) => r.id);

  if (eligibleIds.length === 0) {
    return {
      success: false,
      message: "No submitted or approved results can be rejected in this batch.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("results")
    .update({
      status: "rejected",
      approved_by: admin.id,
      reviewed_at: new Date().toISOString(),
      review_notes: payload.reason.trim(),
    })
    .in("id", eligibleIds);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "RESULTS_REJECTED",
    targetTable: "results",
    details: {
      subject_id: subjectId,
      class_id: classId,
      semester_id: semesterId,
      assessment_config_id: assessmentConfigId,
      count: eligibleIds.length,
      reason: payload.reason.trim(),
    },
  });

  revalidatePath("/admin/results");
  revalidatePath("/admin");
  revalidatePath("/lecturer");
  revalidatePath("/lecturer/upload");
  return {
    success: true,
    message: `Rejected ${eligibleIds.length} result(s) and returned to lecturer for correction.`,
  };
}

export async function publishSubmissionAction(payload: {
  subjectId: string;
  classId: string;
  semesterId: string;
  assessmentConfigId: string;
}): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = batchKeySchema.safeParse(payload);
  if (!parsed.success) {
    return { success: false, message: "Invalid submission identifier." };
  }

  const { subjectId, classId, semesterId, assessmentConfigId } = parsed.data;
  const rows = await fetchBatchRows(
    subjectId,
    classId,
    semesterId,
    assessmentConfigId
  );

  const eligibleIds = rows
    .filter((r) => canAdminTransitionResult(r.status as ResultStatus, "published").allowed)
    .map((r) => r.id);

  if (eligibleIds.length === 0) {
    return {
      success: false,
      message: "Only approved results can be published. Approve the submission first.",
    };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("results")
    .update({
      status: "published",
      approved_by: admin.id,
      reviewed_at: new Date().toISOString(),
    })
    .in("id", eligibleIds);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "RESULTS_PUBLISHED",
    targetTable: "results",
    details: {
      subject_id: subjectId,
      class_id: classId,
      semester_id: semesterId,
      assessment_config_id: assessmentConfigId,
      count: eligibleIds.length,
    },
  });

  revalidatePath("/admin/results");
  revalidatePath("/admin");
  revalidatePath("/lecturer");
  revalidatePath("/student");
  revalidatePath("/student/results");
  return {
    success: true,
    message: `Published ${eligibleIds.length} result(s) to students.`,
  };
}

export async function unpublishSubmissionAction(payload: {
  subjectId: string;
  classId: string;
  semesterId: string;
  assessmentConfigId: string;
  reason?: string;
}): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = batchKeySchema.safeParse(payload);
  if (!parsed.success) {
    return { success: false, message: "Invalid submission identifier." };
  }

  const { subjectId, classId, semesterId, assessmentConfigId } = parsed.data;
  const rows = await fetchBatchRows(
    subjectId,
    classId,
    semesterId,
    assessmentConfigId
  );

  const eligibleIds = rows
    .filter((r) => canAdminUnpublishResult(r.status as ResultStatus).allowed)
    .map((r) => r.id);

  if (eligibleIds.length === 0) {
    return {
      success: false,
      message: "No published results found in this batch.",
    };
  }

  const note = payload.reason?.trim() || "Unpublished by administrator";
  const supabase = createClient();
  const { error } = await supabase
    .from("results")
    .update({
      status: "approved",
      review_notes: note,
      reviewed_at: new Date().toISOString(),
    })
    .in("id", eligibleIds);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "RESULTS_UNPUBLISHED",
    targetTable: "results",
    details: {
      subject_id: subjectId,
      class_id: classId,
      semester_id: semesterId,
      assessment_config_id: assessmentConfigId,
      count: eligibleIds.length,
      reason: note,
    },
  });

  revalidatePath("/admin/results");
  revalidatePath("/admin");
  revalidatePath("/lecturer");
  revalidatePath("/student");
  revalidatePath("/student/results");
  return {
    success: true,
    message: `Unpublished ${eligibleIds.length} result(s). Students can no longer view them.`,
  };
}

const semesterVisibilitySchema = z.object({
  semesterId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid identifier."),
  visible: z.boolean(),
});

export async function toggleGlobalVisibilityAction(
  visible: boolean
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const supabase = createClient();

  const { error } = await supabase.from("system_settings").upsert(
    {
      key: "results_visible_to_students",
      value: { enabled: visible },
      updated_by: admin.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "GLOBAL_VISIBILITY_UPDATED",
    targetTable: "system_settings",
    targetId: "results_visible_to_students",
    details: { enabled: visible },
  });

  revalidatePath("/admin/results");
  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  revalidatePath("/student");
  revalidatePath("/student/results");

  return {
    success: true,
    message: visible
      ? "Global student result visibility enabled."
      : "Global student result visibility disabled. Students cannot view results.",
  };
}

export async function toggleSemesterVisibilityAction(payload: {
  semesterId: string;
  visible: boolean;
}): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = semesterVisibilitySchema.safeParse(payload);
  if (!parsed.success) {
    return { success: false, message: "Invalid semester identifier." };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("semesters")
    .update({ results_visible_to_students: parsed.data.visible })
    .eq("id", parsed.data.semesterId);

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: admin.id,
    action: "SEMESTER_VISIBILITY_UPDATED",
    targetTable: "semesters",
    targetId: parsed.data.semesterId,
    details: { results_visible_to_students: parsed.data.visible },
  });

  revalidatePath("/admin/results");
  revalidatePath("/admin/academic");
  revalidatePath("/student");
  revalidatePath("/student/results");

  return {
    success: true,
    message: parsed.data.visible
      ? "Semester results are now visible to students once published."
      : "Semester results hidden from students.",
  };
}
