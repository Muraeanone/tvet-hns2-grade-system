import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import {
  LecturerManager,
  type ClassOption,
  type LecturerAssignmentInfo,
  type LecturerRow,
  type SemesterOption,
  type SubjectOption,
} from "@/components/admin/lecturer-manager";

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export default async function LecturerManagementPage() {
  await requireRole(["admin"]);
  const supabase = createClient();

  const [
    { data: lecturerProfiles },
    { data: assignmentsData },
    { data: subjectsData },
    { data: classesData },
    { data: semestersData },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, username, full_name, is_active, must_change_password, contact_email, phone, specialization, qualification, address, office_room, employment_type, notes, created_at"
      )
      .eq("role", "lecturer")
      .order("created_at", { ascending: false }),
    supabase
      .from("lecturer_assignments")
      .select(
        "id, lecturer_id, subject_id, class_id, semester_id, subjects(code, name), classes(name), semesters(name, academic_years(name))"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("subjects")
      .select("id, code, name")
      .eq("is_active", true)
      .order("code", { ascending: true }),
    supabase
      .from("classes")
      .select("id, name, academic_years(name)")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("semesters")
      .select("id, name, is_current, academic_years(name)")
      .eq("is_active", true)
      .order("is_current", { ascending: false }),
  ]);

  const assignMap = new Map<string, LecturerAssignmentInfo[]>();
  for (const row of assignmentsData ?? []) {
    const subj = unwrap(row.subjects as unknown as { code: string; name: string } | { code: string; name: string }[] | null);
    const cls = unwrap(row.classes as unknown as { name: string } | { name: string }[] | null);
    const sem = unwrap(row.semesters as unknown as { name: string; academic_years: { name: string } | { name: string }[] | null } | null);
    const yr = unwrap(sem?.academic_years);

    const item: LecturerAssignmentInfo = {
      id: row.id,
      subject_id: row.subject_id,
      subject_code: subj?.code ?? "—",
      subject_name: subj?.name ?? "—",
      class_id: row.class_id,
      class_name: cls?.name ?? "—",
      semester_id: row.semester_id,
      semester_name: sem?.name ?? "—",
      academic_year_name: yr?.name ?? "—",
    };
    const arr = assignMap.get(row.lecturer_id) ?? [];
    arr.push(item);
    assignMap.set(row.lecturer_id, arr);
  }

  const lecturers: LecturerRow[] = (lecturerProfiles ?? []).map((p) => ({
    ...p,
    contact_email: p.contact_email ?? null,
    phone: p.phone ?? null,
    specialization: p.specialization ?? null,
    qualification: p.qualification ?? null,
    address: p.address ?? null,
    office_room: p.office_room ?? null,
    employment_type: p.employment_type ?? null,
    notes: p.notes ?? null,
    assignments: assignMap.get(p.id) ?? [],
  }));

  const subjects: SubjectOption[] = (subjectsData ?? []).map((s) => ({
    id: s.id,
    code: s.code,
    name: s.name,
  }));

  const classes: ClassOption[] = (classesData ?? []).map((c) => {
    const yr = unwrap(c.academic_years as unknown as { name: string } | { name: string }[] | null);
    return {
      id: c.id,
      name: c.name,
      academic_year_name: yr?.name ?? "—",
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Lecturer Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Register lecturers, manage accounts and credentials, and assign modules and classes.
        </p>
      </div>

      <LecturerManager
        lecturers={lecturers}
        subjects={subjects}
        classes={classes}
        semesters={semesters}
      />
    </div>
  );
}
