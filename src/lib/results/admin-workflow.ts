import type { ResultStatus } from "@/types/database";

export function canAdminTransitionResult(
  currentStatus: ResultStatus,
  targetStatus: "approved" | "rejected" | "published"
): { allowed: boolean; reason: string | null } {
  if (targetStatus === "approved") {
    if (currentStatus === "approved") {
      return {
        allowed: false,
        reason: "Duplicate approval blocked: result is already approved.",
      };
    }
    if (currentStatus === "published") {
      return {
        allowed: false,
        reason: "Result is already published. Unpublish it first if needed.",
      };
    }
    if (currentStatus === "draft") {
      return {
        allowed: false,
        reason: "Cannot approve a draft result. Lecturer must submit it first.",
      };
    }
    return { allowed: true, reason: null };
  }

  if (targetStatus === "rejected") {
    if (currentStatus === "published") {
      return {
        allowed: false,
        reason: "Unpublish this result before rejecting it back to the lecturer.",
      };
    }
    if (currentStatus === "draft") {
      return {
        allowed: false,
        reason: "Draft results have not been submitted for review.",
      };
    }
    return { allowed: true, reason: null };
  }

  if (targetStatus === "published") {
    if (currentStatus === "published") {
      return { allowed: false, reason: "Result is already published." };
    }
    if (currentStatus !== "approved") {
      return {
        allowed: false,
        reason: "Only approved results can be published to students.",
      };
    }
    return { allowed: true, reason: null };
  }

  return { allowed: false, reason: "Invalid status transition." };
}

export function canAdminUnpublishResult(currentStatus: ResultStatus): {
  allowed: boolean;
  reason: string | null;
} {
  if (currentStatus !== "published") {
    return {
      allowed: false,
      reason: "Only published results can be unpublished.",
    };
  }
  return { allowed: true, reason: null };
}

export function validateRejectionReason(reason: string): {
  valid: boolean;
  error: string | null;
} {
  const trimmed = reason.trim();
  if (trimmed.length < 5) {
    return {
      valid: false,
      error: "Please provide a clear rejection explanation (at least 5 characters).",
    };
  }
  return { valid: true, error: null };
}
