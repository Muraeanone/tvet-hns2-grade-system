import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import {
  SubjectManager,
  type AssignmentRow,
  type ClassOption,
  type LecturerOption,
  type SemesterOption,
  type SubjectAssignmentBadge,
  type SubjectRow,
} from "@/components/admin/subject-manager";
import type { Level } from "@/types/database";

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export default async function SubjectManagementPage() {
  await requireRole(["admin"]);
  const supabase = createClient();

  const [
    { data: subjectsData },
    { data: assignmentsData },
    { data: levelsData },
    { data: semestersData },
    { data: classesData },
    { data: lecturersData },
  ] = await Promise.all([
    supabase
      .from("subjects")
      .select(
        "id, code, name, description, level_id, semester_id, credit_hours, is_active, levels(code), semesters(name, academic_years(name))"
      )
      .order("code", { ascending: true }),
    supabase
      .from("lecturer_assignments")
      .select(
        "id, lecturer_id, subject_id, class_id, semester_id, profiles(full_name, username), subjects(code, name), classes(name), semesters(name, academic_years(name))"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("levels")
      .select("*")
      .order("sort_order", { ascending: true }),
    supabase
      .from("semesters")
      .select("id, name, is_current, academic_years(name)")
      .eq("is_active", true)
      .order("is_current", { ascending: false }),
    supabase
      .from("classes")
      .select("id, name, academic_years(name)")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, username, full_name, is_active")
      .eq("role", "lecturer")
      .order("full_name", { ascending: true }),
  ]);

  const badgesBySubject = new Map<string, SubjectAssignmentBadge[]>();
  const assignments: AssignmentRow[] = (assignmentsData ?? []).map((row) => {
    const lec = unwrap(row.profiles as unknown as { full_name: string; username: string } | { full_name: string; username: string }[] | null);
    const subj = unwrap(row.subjects as unknown as { code: string; name: string } | { code: string; name: string }[] | null);
    const cls = unwrap(row.classes as unknown as { name: string } | { name: string }[] | null);
    const sem = unwrap(row.semesters as unknown as { name: string; academic_years: { name: string } | { name: string }[] | null } | null);
    const yr = unwrap(sem?.academic_years);
    const semLabel = `${yr?.name ?? "—"} — ${sem?.name ?? "—"}`;

    const badge: SubjectAssignmentBadge = {
      id: row.id,
      lecturer_id: row.lecturer_id,
      lecturer_name: lec?.full_name ?? "—",
      lecturer_username: lec?.username ?? "—",
      class_id: row.class_id,
      class_name: cls?.name ?? "—",
      semester_id: row.semester_id,
      semester_name: sem?.name ?? "—",
    };
    const arr = badgesBySubject.get(row.subject_id) ?? [];
    arr.push(badge);
    badgesBySubject.set(row.subject_id, arr);

    return {
      id: row.id,
      lecturer_id: row.lecturer_id,
      lecturer_name: lec?.full_name ?? "—",
      lecturer_username: lec?.username ?? "—",
      subject_id: row.subject_id,
      subject_code: subj?.code ?? "—",
      subject_name: subj?.name ?? "—",
      class_id: row.class_id,
      class_name: cls?.name ?? "—",
      semester_id: row.semester_id,
      semester_label: semLabel,
    };
  });

  const subjects: SubjectRow[] = (subjectsData ?? []).map((s) => {
    const lvl = unwrap(s.levels as unknown as { code: string } | { code: string }[] | null);
    const sem = unwrap(s.semesters as unknown as { name: string; academic_years: { name: string } | { name: string }[] | null } | null);
    const yr = unwrap(sem?.academic_years);

    return {
      id: s.id,
      code: s.code,
      name: s.name,
      description: s.description ?? null,
      level_id: s.level_id,
      level_code: lvl?.code ?? "—",
      semester_id: s.semester_id ?? null,
      semester_label: sem ? `${yr?.name ?? ""} ${sem.name}`.trim() : null,
      credit_hours: s.credit_hours,
      is_active: s.is_active,
      assignments: badgesBySubject.get(s.id) ?? [],
    };
  });

  const semesters: SemesterOption[] = (semestersData ?? []).map((s) => {
    const yr = unwrap(s.academic_years as unknown as { name: string } | { name: string }[] | null);
    return {
      id: s.id,
      name: s.name,
      academic_year_name: yr?.name ?? "—",
      is_current: s.is_current,
    };
  });

  const classes: ClassOption[] = (classesData ?? []).map((c) => {
    const yr = unwrap(c.academic_years as unknown as { name: string } | { name: string }[] | null);
    return {
      id: c.id,
      name: c.name,
      academic_year_name: yr?.name ?? "—",
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Subject & Assignment Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage HNS2 subjects/modules and assign lecturers to specific classes and semesters.
        </p>
      </div>

      <SubjectManager
        subjects={subjects}
        assignments={assignments}
        levels={(levelsData ?? []) as Level[]}
        semesters={semesters}
        classes={classes}
        lecturers={(lecturersData ?? []) as LecturerOption[]}
      />
    </div>
  );
}
