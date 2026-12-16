import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import {
  LecturerDashboardClient,
  type EnrolledStudentView,
  type GradingPolicyBundle,
  type LecturerAssignmentView,
  type LecturerResultView,
} from "@/components/lecturer/lecturer-dashboard-client";
import type { AssessmentConfig, GradeScale } from "@/types/database";

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export default async function LecturerDashboardPage() {
  const profile = await requireRole(["lecturer"]);
  const supabase = createClient();

  const [
    { data: assignmentsData },
    { data: resultsData },
    { data: configsData },
    { data: assessmentsData },
    { data: scalesData },
    { data: activityData },
  ] = await Promise.all([
    supabase
      .from("lecturer_assignments")
      .select(
        "id, subject_id, class_id, semester_id, subjects(code, name), classes(name, level_id, levels(code)), semesters(name, academic_year_id, academic_years(name))"
      )
      .eq("lecturer_id", profile.id),
    supabase
      .from("results")
      .select(
        "id, student_id, subject_id, class_id, semester_id, assessment_config_id, marks_obtained, status, updated_at"
      ),
    supabase
      .from("grading_configs")
      .select("id, semester_id, level_id, pass_mark_total")
      .eq("is_active", true),
    supabase
      .from("assessment_configs")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("grade_scales")
      .select("*")
      .order("min_percentage", { ascending: false }),
    supabase
      .from("audit_logs")
      .select("id, action, target_table, created_at")
      .eq("actor_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const assignments: LecturerAssignmentView[] = (assignmentsData ?? []).map(
    (row) => {
      const subj = unwrap(
        row.subjects as unknown as
          | { code: string; name: string }
          | { code: string; name: string }[]
          | null
      );
      const cls = unwrap(
        row.classes as unknown as
          | {
              name: string;
              level_id: string;
              levels: { code: string } | { code: string }[] | null;
            }
          | {
              name: string;
              level_id: string;
              levels: { code: string } | { code: string }[] | null;
            }[]
          | null
      );
      const lvl = unwrap(cls?.levels);
      const sem = unwrap(
        row.semesters as unknown as
          | {
              name: string;
              academic_year_id: string;
              academic_years: { name: string } | { name: string }[] | null;
            }
          | {
              name: string;
              academic_year_id: string;
              academic_years: { name: string } | { name: string }[] | null;
            }[]
          | null
      );
      const yr = unwrap(sem?.academic_years);

      return {
        id: row.id,
        subject_id: row.subject_id,
        subject_code: subj?.code ?? "—",
        subject_name: subj?.name ?? "—",
        class_id: row.class_id,
        class_name: cls?.name ?? "—",
        level_id: cls?.level_id ?? "",
        level_code: lvl?.code ?? "—",
        semester_id: row.semester_id,
        semester_name: sem?.name ?? "—",
        academic_year_id: sem?.academic_year_id ?? "",
        academic_year_name: yr?.name ?? "—",
      };
    }
  );

  // Fetch enrollments strictly for assigned classes & semesters (RLS also enforces this)
  const classIds = Array.from(new Set(assignments.map((a) => a.class_id)));
  let enrollments: EnrolledStudentView[] = [];

  if (classIds.length > 0) {
    const { data: enrollData } = await supabase
      .from("student_enrollments")
      .select("student_id, class_id, semester_id, profiles(username, full_name, is_active)")
      .in("class_id", classIds);

    enrollments = (enrollData ?? []).map((e) => {
      const stu = unwrap(
        e.profiles as unknown as
          | { username: string; full_name: string; is_active: boolean }
          | { username: string; full_name: string; is_active: boolean }[]
          | null
      );
      return {
        student_id: e.student_id,
        username: stu?.username ?? "—",
        full_name: stu?.full_name ?? "—",
        is_active: stu?.is_active ?? true,
        class_id: e.class_id,
        semester_id: e.semester_id,
      };
    });
  }

  const gradingPolicies: GradingPolicyBundle[] = (configsData ?? []).map((cfg) => ({
    semester_id: cfg.semester_id,
    level_id: cfg.level_id,
    pass_mark_total: Number(cfg.pass_mark_total),
    assessments: ((assessmentsData ?? []) as AssessmentConfig[]).filter(
      (a) => a.grading_config_id === cfg.id
    ),
    scales: ((scalesData ?? []) as GradeScale[]).filter(
      (s) => s.grading_config_id === cfg.id
    ),
  }));

  return (
    <LecturerDashboardClient
      fullName={profile.full_name}
      username={profile.username}
      assignments={assignments}
      enrollments={enrollments}
      results={(resultsData ?? []) as LecturerResultView[]}
      gradingPolicies={gradingPolicies}
      activities={activityData ?? []}
    />
  );
}
