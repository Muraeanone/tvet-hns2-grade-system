import {
  calculateWeightedSubjectResult,
  type CalculatedSubjectGrade,
} from "@/lib/grading/calculator";
import type {
  AssessmentConfig,
  GradeScale,
  GradingConfig,
  ResultRecord,
  Subject,
} from "@/types/database";

export interface StudentSubjectSummary {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  creditHours: number;
  semesterId: string;
  semesterName: string;
  academicYearId: string;
  academicYearName: string;
  levelId: string;
  className: string;
  passMarkTotal: number;
  publishedAssessmentsCount: number;
  totalConfiguredAssessments: number;
  grade: CalculatedSubjectGrade;
}

export interface StudentOverallPerformance {
  enrolledSubjectsCount: number;
  publishedAssessmentsCount: number;
  completedSubjectsCount: number;
  passedCount: number;
  failedCount: number;
  incompleteCount: number;
  overallAverage: number | null;
}

export function computeStudentSubjectSummaries(params: {
  publishedResults: ResultRecord[];
  subjects: Subject[];
  semesters: {
    id: string;
    name: string;
    academic_year_id: string;
    results_visible_to_students: boolean;
  }[];
  academicYears: { id: string; name: string }[];
  classes: { id: string; name: string; level_id: string }[];
  enrollments: { class_id: string; semester_id: string }[];
  gradingConfigs: GradingConfig[];
  assessmentConfigs: AssessmentConfig[];
  gradeScales: GradeScale[];
  globalResultsVisible: boolean;
}): {
  summaries: StudentSubjectSummary[];
  overall: StudentOverallPerformance;
} {
  const subjectMap = new Map(params.subjects.map((s) => [s.id, s]));
  const semesterMap = new Map(params.semesters.map((s) => [s.id, s]));
  const yearMap = new Map(params.academicYears.map((y) => [y.id, y]));
  const classMap = new Map(params.classes.map((c) => [c.id, c]));

  // Only include strictly published results when global & semester visibility allow
  const visiblePublished = params.publishedResults.filter((r) => {
    if (r.status !== "published") return false;
    if (!params.globalResultsVisible) return false;
    const sem = semesterMap.get(r.semester_id);
    if (!sem || sem.results_visible_to_students === false) return false;
    return true;
  });

  // Group results by (subject_id, semester_id)
  const resultsBySubjectSem = new Map<string, ResultRecord[]>();
  for (const r of visiblePublished) {
    const key = `${r.subject_id}::${r.semester_id}`;
    const list = resultsBySubjectSem.get(key) ?? [];
    list.push(r);
    resultsBySubjectSem.set(key, list);
  }

  // Build candidate (subject, semester, class) pairs from enrollments + any visible published results
  const pairMap = new Map<
    string,
    { subjectId: string; semesterId: string; classId: string }
  >();

  for (const enr of params.enrollments) {
    const cls = classMap.get(enr.class_id);
    if (!cls) continue;
    for (const subj of params.subjects) {
      if (subj.is_active === false) continue;
      if (subj.level_id !== cls.level_id) continue;
      if (subj.semester_id && subj.semester_id !== enr.semester_id) continue;
      const key = `${subj.id}::${enr.semester_id}`;
      if (!pairMap.has(key)) {
        pairMap.set(key, {
          subjectId: subj.id,
          semesterId: enr.semester_id,
          classId: enr.class_id,
        });
      }
    }
  }

  for (const r of visiblePublished) {
    const key = `${r.subject_id}::${r.semester_id}`;
    if (!pairMap.has(key)) {
      pairMap.set(key, {
        subjectId: r.subject_id,
        semesterId: r.semester_id,
        classId: r.class_id,
      });
    }
  }

  const summaries: StudentSubjectSummary[] = [];

  for (const [key, pair] of Array.from(pairMap.entries())) {
    const subject = subjectMap.get(pair.subjectId);
    const semester = semesterMap.get(pair.semesterId);
    const cls = classMap.get(pair.classId);
    if (!subject || !semester) continue;

    const year = yearMap.get(semester.academic_year_id);
    const levelId = cls?.level_id ?? subject.level_id;

    // Match grading config by (semester_id, level_id), falling back to any active config
    const gradingConfig =
      params.gradingConfigs.find(
        (g) =>
          g.is_active !== false &&
          g.semester_id === semester.id &&
          g.level_id === levelId
      ) ??
      params.gradingConfigs.find((g) => g.is_active !== false) ??
      null;

    const assessments = gradingConfig
      ? params.assessmentConfigs.filter(
          (a) => a.grading_config_id === gradingConfig.id && a.is_active !== false
        )
      : [];

    const scales = gradingConfig
      ? params.gradeScales.filter((gs) => gs.grading_config_id === gradingConfig.id)
      : [];

    const passMarkTotal = Number(gradingConfig?.pass_mark_total ?? 50);
    const subjectResults = resultsBySubjectSem.get(key) ?? [];

    const marksByAssessmentId: Record<
      string,
      { marks_obtained: number; is_published?: boolean } | undefined
    > = {};
    for (const r of subjectResults) {
      marksByAssessmentId[r.assessment_config_id] = {
        marks_obtained: Number(r.marks_obtained),
        is_published: r.status === "published",
      };
    }

    const grade = calculateWeightedSubjectResult({
      assessments,
      marksByAssessmentId,
      gradeScales: scales,
      passMarkTotal,
      requireAllPublished: true,
    });

    summaries.push({
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      creditHours: Number(subject.credit_hours ?? 0),
      semesterId: semester.id,
      semesterName: semester.name,
      academicYearId: year?.id ?? "",
      academicYearName: year?.name ?? "—",
      levelId,
      className: cls?.name ?? "—",
      passMarkTotal,
      publishedAssessmentsCount: subjectResults.length,
      totalConfiguredAssessments: assessments.length,
      grade,
    });
  }

  summaries.sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));

  const completed = summaries.filter((s) => s.grade.isComplete);
  const passedCount = completed.filter((s) => s.grade.status === "Pass").length;
  const failedCount = completed.filter((s) => s.grade.status === "Fail").length;
  const incompleteCount = summaries.length - completed.length;

  const overallAverage =
    completed.length > 0
      ? Number(
          (
            completed.reduce((sum, s) => sum + s.grade.totalWeightedScore, 0) /
            completed.length
          ).toFixed(2)
        )
      : null;

  return {
    summaries,
    overall: {
      enrolledSubjectsCount: summaries.length,
      publishedAssessmentsCount: visiblePublished.length,
      completedSubjectsCount: completed.length,
      passedCount,
      failedCount,
      incompleteCount,
      overallAverage,
    },
  };
}
