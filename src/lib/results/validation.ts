import type { ResultStatus } from "@/types/database";

export interface MarkValidationResult {
  valid: boolean;
  error: string | null;
}

export function validateMarkEntry(
  marks: number,
  maxMarks: number
): MarkValidationResult {
  if (!Number.isFinite(marks) || Number.isNaN(marks)) {
    return { valid: false, error: "Marks must be a valid number." };
  }
  if (marks < 0) {
    return { valid: false, error: "Marks cannot be negative." };
  }
  if (marks > maxMarks) {
    return {
      valid: false,
      error: `Marks (${marks}) cannot exceed maximum allowed (${maxMarks}).`,
    };
  }
  return { valid: true, error: null };
}

export function canLecturerTransitionStatus(
  currentStatus: ResultStatus | null,
  targetStatus: ResultStatus,
  lecturerDirectPublish: boolean
): { allowed: boolean; reason: string | null } {
  if (currentStatus === "approved" || currentStatus === "published") {
    return {
      allowed: false,
      reason: `Cannot modify a result that is already ${currentStatus}.`,
    };
  }

  if (targetStatus === "approved") {
    return {
      allowed: false,
      reason: "Only administrators can mark results as approved.",
    };
  }

  if (targetStatus === "published" && !lecturerDirectPublish) {
    return {
      allowed: false,
      reason:
        "Direct publishing is disabled by system policy. Submit results for administrator approval.",
    };
  }

  if (
    targetStatus === "draft" ||
    targetStatus === "submitted" ||
    (targetStatus === "published" && lecturerDirectPublish)
  ) {
    return { allowed: true, reason: null };
  }

  return { allowed: false, reason: "Invalid target result status." };
}

export function findDuplicateStudentIds(
  studentIds: string[]
): Set<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const raw of studentIds) {
    const norm = raw.trim().toUpperCase();
    if (!norm) continue;
    if (seen.has(norm)) {
      duplicates.add(norm);
    }
    seen.add(norm);
  }
  return duplicates;
}
