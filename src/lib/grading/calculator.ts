import type { AssessmentConfig, GradeScale } from "@/types/database";

export interface WeightValidationResult {
  totalWeight: number;
  isValid: boolean;
  difference: number;
}

export function validateAssessmentWeights(
  assessments: Pick<AssessmentConfig, "weight_percentage" | "is_active">[]
): WeightValidationResult {
  const active = assessments.filter((a) => a.is_active !== false);
  const totalWeight = Number(
    active.reduce((sum, a) => sum + Number(a.weight_percentage), 0).toFixed(2)
  );
  const difference = Number((100 - totalWeight).toFixed(2));
  return {
    totalWeight,
    isValid: Math.abs(difference) <= 0.01,
    difference,
  };
}

export function validateGradeScales(
  scales: Pick<GradeScale, "letter_grade" | "min_percentage" | "max_percentage">[]
): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  const sorted = [...scales].sort((a, b) => a.min_percentage - b.min_percentage);

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    if (cur.min_percentage > cur.max_percentage) {
      errors.push(
        `Grade "${cur.letter_grade}" has min (${cur.min_percentage}%) > max (${cur.max_percentage}%).`
      );
    }
    if (i > 0) {
      const prev = sorted[i - 1];
      if (cur.min_percentage <= prev.max_percentage) {
        errors.push(
          `Grade "${cur.letter_grade}" (${cur.min_percentage}%) overlaps with "${prev.letter_grade}" (up to ${prev.max_percentage}%).`
        );
      }
    }
  }

  return { isValid: errors.length === 0, errors };
}

export interface AssessmentBreakdownItem {
  assessmentId: string;
  title: string;
  assessmentType: string;
  maxMarks: number;
  weightPercentage: number;
  marksObtained: number | null;
  weightedScore: number;
  isPublished: boolean;
}

export interface CalculatedSubjectGrade {
  breakdown: AssessmentBreakdownItem[];
  totalWeightedScore: number;
  isComplete: boolean;
  missingCount: number;
  letterGrade: string;
  gradeDescription: string | null;
  status: "Pass" | "Fail" | "Incomplete";
}

export function calculateWeightedSubjectResult(params: {
  assessments: AssessmentConfig[];
  marksByAssessmentId: Record<
    string,
    { marks_obtained: number; is_published?: boolean } | undefined
  >;
  gradeScales: GradeScale[];
  passMarkTotal: number;
  requireAllPublished?: boolean;
}): CalculatedSubjectGrade {
  const activeAssessments = [...params.assessments]
    .filter((a) => a.is_active !== false)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  let totalWeighted = 0;
  let missingCount = 0;

  const breakdown: AssessmentBreakdownItem[] = activeAssessments.map((a) => {
    const entry = params.marksByAssessmentId[a.id];
    const isPublished = entry ? entry.is_published !== false : false;
    const hasValidEntry =
      entry !== undefined && (!params.requireAllPublished || isPublished);

    if (!hasValidEntry) {
      missingCount += 1;
      return {
        assessmentId: a.id,
        title: a.title,
        assessmentType: a.assessment_type,
        maxMarks: Number(a.max_marks),
        weightPercentage: Number(a.weight_percentage),
        marksObtained: null,
        weightedScore: 0,
        isPublished: false,
      };
    }

    const clamped = Math.min(Math.max(Number(entry.marks_obtained), 0), Number(a.max_marks));
    const weighted = (clamped / Number(a.max_marks)) * Number(a.weight_percentage);
    totalWeighted += weighted;

    return {
      assessmentId: a.id,
      title: a.title,
      assessmentType: a.assessment_type,
      maxMarks: Number(a.max_marks),
      weightPercentage: Number(a.weight_percentage),
      marksObtained: clamped,
      weightedScore: Number(weighted.toFixed(2)),
      isPublished,
    };
  });

  const roundedTotal = Number(totalWeighted.toFixed(2));
  const isComplete = missingCount === 0 && activeAssessments.length > 0;

  if (!isComplete && params.requireAllPublished) {
    return {
      breakdown,
      totalWeightedScore: roundedTotal,
      isComplete: false,
      missingCount,
      letterGrade: "N/A",
      gradeDescription: "Pending remaining assessments",
      status: "Incomplete",
    };
  }

  const matchedScale = params.gradeScales.find(
    (s) =>
      roundedTotal >= Number(s.min_percentage) &&
      roundedTotal <= Number(s.max_percentage)
  );

  const passesThreshold = roundedTotal >= Number(params.passMarkTotal);
  const status: "Pass" | "Fail" =
    matchedScale?.status_label === "Fail"
      ? "Fail"
      : passesThreshold
      ? "Pass"
      : "Fail";

  return {
    breakdown,
    totalWeightedScore: roundedTotal,
    isComplete,
    missingCount,
    letterGrade: matchedScale?.letter_grade ?? (passesThreshold ? "P" : "F"),
    gradeDescription: matchedScale?.description ?? null,
    status,
  };
}
