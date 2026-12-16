import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import {
  ResultUploadManager,
  type ExistingResultRow,
  type ScopedAssessment,
  type ScopedAssignment,
  type ScopedStudent,
} from "@/components/lecturer/result-upload-manager";
import type { AssessmentConfig, ResultStatus } from "@/types/database";

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export default async function LecturerUploadPage({
  searchParams,
}: {
  searchParams: { subjectId?: string; classId?: string; semesterId?: string };
}) {
  const profile = await requireRole(["lecturer"]);
  const supabase = createClient();

  const [
    { data: assignmentsData },
    { data: configsData },
    { data: assessmentsData },
    { data: resultsData },
    { data: pubSetting },
  ] = await Promise.all([
    supabase
      .from("lecturer_assignments")
      .select(
        "id, subject_id, class_id, semester_id, subjects(code, name), classes(name, level_id), semesters(name, academic_year_id, academic_years(name))"
      )
      .eq("lecturer_id", profile.id),
    supabase
      .from("grading_configs")
      .select("id, semester_id, level_id")
      .eq("is_active", true),
    supabase
      .from("assessment_configs")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("results")
      .select(
        "id, student_id, subject_id, class_id, semester_id, assessment_config_id, marks_obtained, status, remarks, review_notes, updated_at, profiles!results_student_id_fkey(username, full_name), subjects(code), classes(name), semesters(name, academic_years(name)), assessment_configs(title, assessment_type, max_marks)"
      )
      .order("updated_at", { ascending: false }),
    supabase
      .from("system_settings")
      .select("value")
      .eq("key", "lecturer_direct_publish")
      .maybeSingle(),
  ]);

  const assignments: ScopedAssignment[] = (assignmentsData ?? []).map((row) => {
    const subj = unwrap(
      row.subjects as unknown as
        | { code: string; name: string }
        | { code: string; name: string }[]
        | null
    );
    const cls = unwrap(
      row.classes as unknown as
        | { name: string; level_id: string }
        | { name: string; level_id: string }[]
        | null
    );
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
      semester_id: row.semester_id,
      semester_name: sem?.name ?? "—",
      academic_year_id: sem?.academic_year_id ?? "",
      academic_year_name: yr?.name ?? "—",
    };
  });

  const classIds = Array.from(new Set(assignments.map((a) => a.class_id)));
  let students: ScopedStudent[] = [];

  if (classIds.length > 0) {
    const { data: enrollData } = await supabase
      .from("student_enrollments")
      .select("student_id, class_id, semester_id, profiles(username, full_name)")
      .in("class_id", classIds);

    students = (enrollData ?? []).map((e) => {
      const stu = unwrap(
        e.profiles as unknown as
          | { username: string; full_name: string }
          | { username: string; full_name: string }[]
          | null
      );
      return {
        student_id: e.student_id,
        username: stu?.username ?? "—",
        full_name: stu?.full_name ?? "—",
        class_id: e.class_id,
        semester_id: e.semester_id,
      };
    });
  }

  const configMap = new Map(
    (configsData ?? []).map((c) => [c.id, { semester_id: c.semester_id, level_id: c.level_id }])
  );

  const assessments: ScopedAssessment[] = ((assessmentsData ?? []) as AssessmentConfig[])
    .map((a) => {
      const cfg = configMap.get(a.grading_config_id);
      if (!cfg) return null;
      return {
        ...a,
        semester_id: cfg.semester_id,
        level_id: cfg.level_id,
      };
    })
    .filter((a): a is ScopedAssessment => a !== null);

  const results: ExistingResultRow[] = (resultsData ?? []).map((r) => {
    const stu = unwrap(
      r.profiles as unknown as
        | { username: string; full_name: string }
        | { username: string; full_name: string }[]
        | null
    );
    const subj = unwrap(
      r.subjects as unknown as { code: string } | { code: string }[] | null
    );
    const cls = unwrap(
      r.classes as unknown as { name: string } | { name: string }[] | null
    );
    const sem = unwrap(
      r.semesters as unknown as
        | {
            name: string;
            academic_years: { name: string } | { name: string }[] | null;
          }
        | {
            name: string;
            academic_years: { name: string } | { name: string }[] | null;
          }[]
        | null
    );
    const yr = unwrap(sem?.academic_years);
    const assess = unwrap(
      r.assessment_configs as unknown as
        | { title: string; assessment_type: string; max_marks: number }
        | { title: string; assessment_type: string; max_marks: number }[]
        | null
    );

    return {
      id: r.id,
      student_id: r.student_id,
      student_username: stu?.username ?? "—",
      student_name: stu?.full_name ?? "—",
      subject_id: r.subject_id,
      subject_code: subj?.code ?? "—",
      class_id: r.class_id,
      class_name: cls?.name ?? "—",
      semester_id: r.semester_id,
      semester_label: `${yr?.name ?? "—"} ${sem?.name ?? ""}`.trim(),
      assessment_config_id: r.assessment_config_id,
      assessment_title: assess?.title ?? "—",
      assessment_type: assess?.assessment_type ?? "other",
      max_marks: Number(assess?.max_marks ?? 100),
      marks_obtained: Number(r.marks_obtained),
      status: r.status as ResultStatus,
      remarks: r.remarks ?? null,
      review_notes: (r as { review_notes?: string | null }).review_notes ?? null,
      updated_at: r.updated_at,
    };
  });

  const lecturerDirectPublish =
    (pubSetting?.value as { enabled?: boolean } | null)?.enabled === true;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Result Upload & Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter student marks individually or via Excel/CSV, save drafts, and submit for approval.
        </p>
      </div>

      <ResultUploadManager
        assignments={assignments}
        students={students}
        assessments={assessments}
        results={results}
        lecturerDirectPublish={lecturerDirectPublish}
        initialSelection={searchParams}
      />
    </div>
  );
}
