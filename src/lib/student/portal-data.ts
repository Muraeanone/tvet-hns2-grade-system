import "server-only";

import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import {
  computeStudentSubjectSummaries,
  type StudentOverallPerformance,
  type StudentSubjectSummary,
} from "@/lib/student/summary";
import type {
  AcademicYear,
  AssessmentConfig,
  GradeScale,
  GradingConfig,
  Level,
  Profile,
  ResultRecord,
  Semester,
  Subject,
} from "@/types/database";

export interface InstitutionInfo {
  institution: string;
  department: string;
  program: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  reportFooterNote: string;
}

export interface StudentEnrollmentView {
  id: string;
  classId: string;
  className: string;
  levelId: string;
  levelCode: string;
  levelName: string;
  semesterId: string;
  semesterName: string;
  isCurrentSemester: boolean;
  academicYearId: string;
  academicYearName: string;
  isCurrentYear: boolean;
  enrolledAt: string;
}

export interface RecentPublishedActivity {
  id: string;
  subjectCode: string;
  subjectName: string;
  assessmentTitle: string;
  assessmentType: string;
  marksObtained: number;
  maxMarks: number;
  semesterName: string;
  updatedAt: string;
}

export interface StudentPortalData {
  profile: Profile;
  institution: InstitutionInfo;
  globalResultsVisible: boolean;
  showAssessmentBreakdown: boolean;
  currentAcademicYear: AcademicYear | null;
  currentSemester: Semester | null;
  currentEnrollment: StudentEnrollmentView | null;
  enrollments: StudentEnrollmentView[];
  summaries: StudentSubjectSummary[];
  overall: StudentOverallPerformance;
  recentActivities: RecentPublishedActivity[];
  academicYears: AcademicYear[];
  semesters: Semester[];
}

export async function loadStudentPortalData(): Promise<StudentPortalData> {
  const profile = await requireRole(["student"]);
  const supabase = createClient();

  const [
    { data: enrollmentsData },
    { data: resultsData },
    { data: academicYearsData },
    { data: semestersData },
    { data: levelsData },
    { data: classesData },
    { data: subjectsData },
    { data: gradingConfigsData },
    { data: assessmentConfigsData },
    { data: gradeScalesData },
    { data: settingsData },
  ] = await Promise.all([
    supabase
      .from("student_enrollments")
      .select("id, class_id, semester_id, enrolled_at")
      .eq("student_id", profile.id)
      .order("enrolled_at", { ascending: false }),
    supabase
      .from("results")
      .select("*")
      .eq("student_id", profile.id)
      .eq("status", "published")
      .order("updated_at", { ascending: false }),
    supabase
      .from("academic_years")
      .select("*")
      .order("start_date", { ascending: false }),
    supabase
      .from("semesters")
      .select("*")
      .order("start_date", { ascending: false }),
    supabase.from("levels").select("*").order("sort_order", { ascending: true }),
    supabase.from("classes").select("*"),
    supabase.from("subjects").select("*"),
    supabase.from("grading_configs").select("*"),
    supabase.from("assessment_configs").select("*"),
    supabase.from("grade_scales").select("*"),
    supabase
      .from("system_settings")
      .select("key, value")
      .in("key", [
        "institution_info",
        "results_visible_to_students",
        "result_display_settings",
      ]),
  ]);

  const academicYears = (academicYearsData ?? []) as AcademicYear[];
  const semesters = (semestersData ?? []) as Semester[];
  const levels = (levelsData ?? []) as Level[];
  const classes = (classesData ?? []) as {
    id: string;
    name: string;
    level_id: string;
    academic_year_id: string;
  }[];
  const subjects = (subjectsData ?? []) as Subject[];
  const gradingConfigs = (gradingConfigsData ?? []) as GradingConfig[];
  const assessmentConfigs = (assessmentConfigsData ?? []) as AssessmentConfig[];
  const gradeScales = (gradeScalesData ?? []) as GradeScale[];
  const publishedResults = (resultsData ?? []) as ResultRecord[];

  const yearMap = new Map(academicYears.map((y) => [y.id, y]));
  const semesterMap = new Map(semesters.map((s) => [s.id, s]));
  const levelMap = new Map(levels.map((l) => [l.id, l]));
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const assessmentMap = new Map(assessmentConfigs.map((a) => [a.id, a]));

  const settingsMap = new Map(
    (settingsData ?? []).map((s) => [s.key, s.value as Record<string, unknown>])
  );

  const instRaw = settingsMap.get("institution_info") ?? {};
  const visRaw = settingsMap.get("results_visible_to_students") ?? {};
  const displayRaw = settingsMap.get("result_display_settings") ?? {};

  const globalResultsVisible = visRaw.enabled !== false;
  const showAssessmentBreakdown = displayRaw.showAssessmentBreakdown !== false;

  const institution: InstitutionInfo = {
    institution:
      typeof instRaw.institution === "string" && instRaw.institution
        ? instRaw.institution
        : "TVET College",
    department:
      typeof instRaw.department === "string" && instRaw.department
        ? instRaw.department
        : "Hardware and Networking",
    program:
      typeof instRaw.program === "string" && instRaw.program
        ? instRaw.program
        : "HNS2",
    logoUrl: typeof instRaw.logoUrl === "string" ? instRaw.logoUrl : "",
    contactEmail:
      typeof instRaw.contactEmail === "string" ? instRaw.contactEmail : "",
    contactPhone:
      typeof instRaw.contactPhone === "string" ? instRaw.contactPhone : "",
    address: typeof instRaw.address === "string" ? instRaw.address : "",
    reportFooterNote:
      typeof displayRaw.reportFooterNote === "string"
        ? displayRaw.reportFooterNote
        : "Official academic transcript generated by the TVET HNS2 Grade Management System.",
  };

  const enrollments: StudentEnrollmentView[] = (enrollmentsData ?? []).map(
    (enr) => {
      const cls = classMap.get(enr.class_id);
      const sem = semesterMap.get(enr.semester_id);
      const yr = sem ? yearMap.get(sem.academic_year_id) : undefined;
      const lvl = cls ? levelMap.get(cls.level_id) : undefined;

      return {
        id: enr.id,
        classId: enr.class_id,
        className: cls?.name ?? "Unassigned",
        levelId: cls?.level_id ?? "",
        levelCode: lvl?.code ?? "HNS2",
        levelName: lvl?.name ?? "Hardware & Networking Level 2",
        semesterId: enr.semester_id,
        semesterName: sem?.name ?? "—",
        isCurrentSemester: sem?.is_current === true,
        academicYearId: yr?.id ?? "",
        academicYearName: yr?.name ?? "—",
        isCurrentYear: yr?.is_current === true,
        enrolledAt: enr.enrolled_at,
      };
    }
  );

  const currentAcademicYear =
    academicYears.find((y) => y.is_current) ?? academicYears[0] ?? null;
  const currentSemester =
    semesters.find((s) => s.is_current) ?? semesters[0] ?? null;

  const currentEnrollment =
    enrollments.find((e) => e.isCurrentSemester) ??
    enrollments.find((e) => e.isCurrentYear) ??
    enrollments[0] ??
    null;

  const { summaries, overall } = computeStudentSubjectSummaries({
    publishedResults,
    subjects,
    semesters,
    academicYears,
    classes,
    enrollments: (enrollmentsData ?? []).map((e) => ({
      class_id: e.class_id,
      semester_id: e.semester_id,
    })),
    gradingConfigs,
    assessmentConfigs,
    gradeScales,
    globalResultsVisible,
  });

  const recentActivities: RecentPublishedActivity[] = publishedResults
    .filter((r) => {
      if (!globalResultsVisible) return false;
      const sem = semesterMap.get(r.semester_id);
      return sem && sem.results_visible_to_students !== false;
    })
    .slice(0, 8)
    .map((r) => {
      const subj = subjectMap.get(r.subject_id);
      const assess = assessmentMap.get(r.assessment_config_id);
      const sem = semesterMap.get(r.semester_id);
      return {
        id: r.id,
        subjectCode: subj?.code ?? "SUB",
        subjectName: subj?.name ?? "Subject",
        assessmentTitle: assess?.title ?? "Assessment",
        assessmentType: assess?.assessment_type ?? "other",
        marksObtained: Number(r.marks_obtained),
        maxMarks: Number(assess?.max_marks ?? 100),
        semesterName: sem?.name ?? "—",
        updatedAt: r.updated_at,
      };
    });

  return {
    profile,
    institution,
    globalResultsVisible,
    showAssessmentBreakdown,
    currentAcademicYear,
    currentSemester,
    currentEnrollment,
    enrollments,
    summaries,
    overall,
    recentActivities,
    academicYears,
    semesters,
  };
}
