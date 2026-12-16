"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent, requireRole } from "@/lib/auth/server";
import {
  canLecturerTransitionStatus,
  validateMarkEntry,
} from "@/lib/results/validation";
import type { ResultStatus } from "@/types/database";
import type { ActionResult } from "@/components/ui/form-feedback";

const batchEntrySchema = z.object({
  subjectId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid subject."),
  classId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid class."),
  semesterId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid semester."),
  assessmentConfigId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Select a valid assessment category."),
  targetStatus: z.enum(["draft", "submitted", "published"]),
  entries: z
    .array(
      z.object({
        studentId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid identifier."),
        marksObtained: z.number(),
        remarks: z.string().max(250).optional(),
      })
    )
    .min(1, "Enter at least one student mark before saving."),
});

export async function saveResultsBatchAction(payload: {
  subjectId: string;
  classId: string;
  semesterId: string;
  assessmentConfigId: string;
  targetStatus: "draft" | "submitted" | "published";
  entries: { studentId: string; marksObtained: number; remarks?: string }[];
}): Promise<ActionResult> {
  const lecturer = await requireRole(["lecturer"]);
  const parsed = batchEntrySchema.safeParse(payload);

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid result submission.",
    };
  }

  const {
    subjectId,
    classId,
    semesterId,
    assessmentConfigId,
    targetStatus,
    entries,
  } = parsed.data;

  const supabase = createClient();

  // 1. Verify lecturer assignment
  const { data: assignment } = await supabase
    .from("lecturer_assignments")
    .select("id")
    .eq("lecturer_id", lecturer.id)
    .eq("subject_id", subjectId)
    .eq("class_id", classId)
    .eq("semester_id", semesterId)
    .maybeSingle();

  if (!assignment) {
    return {
      success: false,
      message: "Unauthorized: You are not assigned to this subject, class, and semester.",
    };
  }

  // 2. Verify assessment max_marks
  const { data: assessment } = await supabase
    .from("assessment_configs")
    .select("id, max_marks, is_active")
    .eq("id", assessmentConfigId)
    .single();

  if (!assessment || assessment.is_active === false) {
    return {
      success: false,
      message: "Selected assessment category is invalid or inactive.",
    };
  }

  const maxMarks = Number(assessment.max_marks);

  // 3. Check system policy for direct publishing
  const { data: pubSetting } = await supabase
    .from("system_settings")
    .select("value")
    .eq("key", "lecturer_direct_publish")
    .maybeSingle();

  const lecturerDirectPublish =
    (pubSetting?.value as { enabled?: boolean } | null)?.enabled === true;

  // 4. Validate all marks on the server
  for (const entry of entries) {
    const check = validateMarkEntry(entry.marksObtained, maxMarks);
    if (!check.valid) {
      return { success: false, message: check.error ?? "Invalid mark value." };
    }
  }

  // 5. Fetch existing results to enforce workflow transition rules
  const { data: existingRows } = await supabase
    .from("results")
    .select("student_id, status")
    .eq("subject_id", subjectId)
    .eq("class_id", classId)
    .eq("semester_id", semesterId)
    .eq("assessment_config_id", assessmentConfigId);

  const existingStatusMap = new Map<string, ResultStatus>(
    (existingRows ?? []).map((r) => [r.student_id, r.status as ResultStatus])
  );

  const rowsToUpsert = [];
  let skippedLocked = 0;

  for (const entry of entries) {
    const currentStatus = existingStatusMap.get(entry.studentId) ?? null;
    const transition = canLecturerTransitionStatus(
      currentStatus,
      targetStatus,
      lecturerDirectPublish
    );

    if (!transition.allowed) {
      if (currentStatus === "approved" || currentStatus === "published") {
        skippedLocked += 1;
        continue;
      }
      return {
        success: false,
        message: transition.reason ?? "Status transition not allowed.",
      };
    }

    rowsToUpsert.push({
      student_id: entry.studentId,
      subject_id: subjectId,
      class_id: classId,
      semester_id: semesterId,
      assessment_config_id: assessmentConfigId,
      marks_obtained: entry.marksObtained,
      status: targetStatus,
      remarks: entry.remarks?.trim() || null,
      uploaded_by: lecturer.id,
    });
  }

  if (rowsToUpsert.length === 0) {
    return {
      success: false,
      message:
        "No records were updated because selected results are already approved or published.",
    };
  }

  const { error: upsertError } = await supabase
    .from("results")
    .upsert(rowsToUpsert, {
      onConflict: "student_id,subject_id,semester_id,assessment_config_id",
    });

  if (upsertError) {
    return { success: false, message: upsertError.message };
  }

  await logAuditEvent({
    actorId: lecturer.id,
    action:
      targetStatus === "draft"
        ? "RESULTS_SAVED_DRAFT"
        : targetStatus === "submitted"
        ? "RESULTS_SUBMITTED"
        : "RESULTS_PUBLISHED",
    targetTable: "results",
    details: {
      subject_id: subjectId,
      class_id: classId,
      semester_id: semesterId,
      assessment_config_id: assessmentConfigId,
      count: rowsToUpsert.length,
      skipped_locked: skippedLocked,
    },
  });

  revalidatePath("/lecturer");
  revalidatePath("/lecturer/upload");

  const statusLabel =
    targetStatus === "draft"
      ? "saved as draft"
      : targetStatus === "submitted"
      ? "submitted for approval"
      : "published";

  return {
    success: true,
    message: `${rowsToUpsert.length} student result(s) ${statusLabel}.${
      skippedLocked > 0
        ? ` (${skippedLocked} locked approved/published row(s) skipped.)`
        : ""
    }`,
  };
}

export async function deleteDraftResultAction(
  resultId: string
): Promise<ActionResult> {
  const lecturer = await requireRole(["lecturer"]);
  const supabase = createClient();

  const { error } = await supabase
    .from("results")
    .delete()
    .eq("id", resultId)
    .eq("status", "draft");

  if (error) {
    return { success: false, message: error.message };
  }

  await logAuditEvent({
    actorId: lecturer.id,
    action: "RESULT_DRAFT_DELETED",
    targetTable: "results",
    targetId: resultId,
  });

  revalidatePath("/lecturer");
  revalidatePath("/lecturer/upload");
  return { success: true, message: "Draft result deleted." };
}
