import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import {
  StudentManager,
  type ClassOption,
  type SemesterOption,
  type StudentEnrollmentInfo,
  type StudentRow,
} from "@/components/admin/student-manager";
import type { AcademicYear, Level } from "@/types/database";

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export default async function StudentManagementPage() {
  await requireRole(["admin"]);
  const supabase = createClient();

  const [
    { data: studentProfiles },
    { data: enrollments },
    { data: classesData },
    { data: semestersData },
    { data: yearsData },
    { data: levelsData },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, full_name, is_active, must_change_password, phone, address, emergency_contact_name, emergency_contact_phone, notes, created_at")
      .eq("role", "student")
      .order("created_at", { ascending: false }),
    supabase
      .from("student_enrollments")
      .select(
        "id, student_id, semester_id, class_id, semesters(name, academic_year_id, academic_years(name)), classes(name, level_id, academic_year_id, levels(code), academic_years(name))"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("classes")
      .select("id, name, level_id, academic_year_id, levels(code), academic_years(name)")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("semesters")
      .select("id, name, academic_year_id, is_current, academic_years(name)")
      .eq("is_active", true)
      .order("is_current", { ascending: false }),
    supabase
      .from("academic_years")
      .select("*")
      .order("is_current", { ascending: false }),
    supabase
      .from("levels")
      .select("*")
      .order("sort_order", { ascending: true }),
  ]);

  const enrollMap = new Map<string, StudentEnrollmentInfo[]>();
  for (const row of enrollments ?? []) {
    const sem = unwrap(row.semesters as unknown as { name: string; academic_year_id: string; academic_years: { name: string } | { name: string }[] | null } | null);
    const cls = unwrap(row.classes as unknown as { name: string; level_id: string; academic_year_id: string; levels: { code: string } | { code: string }[] | null; academic_years: { name: string } | { name: string }[] | null } | null);
    const yrFromSem = unwrap(sem?.academic_years);
    const yrFromCls = unwrap(cls?.academic_years);
    const lvl = unwrap(cls?.levels);

    const info: StudentEnrollmentInfo = {
      id: row.id,
      semester_id: row.semester_id,
      semester_name: sem?.name ?? "—",
      academic_year_id: cls?.academic_year_id ?? sem?.academic_year_id ?? "",
      academic_year_name: yrFromCls?.name ?? yrFromSem?.name ?? "—",
      class_id: row.class_id,
      class_name: cls?.name ?? "—",
      level_id: cls?.level_id ?? "",
      level_code: lvl?.code ?? "—",
    };

    const existing = enrollMap.get(row.student_id) ?? [];
    existing.push(info);
    enrollMap.set(row.student_id, existing);
  }

  const students: StudentRow[] = (studentProfiles ?? []).map((p) => ({
    ...p,
    phone: p.phone ?? null,
    address: p.address ?? null,
    emergency_contact_name: p.emergency_contact_name ?? null,
    emergency_contact_phone: p.emergency_contact_phone ?? null,
    notes: p.notes ?? null,
    enrollments: enrollMap.get(p.id) ?? [],
  }));

  const classes: ClassOption[] = (classesData ?? []).map((c) => {
    const lvl = unwrap(c.levels as unknown as { code: string } | { code: string }[] | null);
    const yr = unwrap(c.academic_years as unknown as { name: string } | { name: string }[] | null);
    return {
      id: c.id,
      name: c.name,
      level_id: c.level_id,
      level_code: lvl?.code ?? "—",
      academic_year_id: c.academic_year_id,
      academic_year_name: yr?.name ?? "—",
    };
  });

  const semesters: SemesterOption[] = (semestersData ?? []).map((s) => {
    const yr = unwrap(s.academic_years as unknown as { name: string } | { name: string }[] | null);
    return {
      id: s.id,
      name: s.name,
      academic_year_id: s.academic_year_id,
      academic_year_name: yr?.name ?? "—",
      is_current: s.is_current,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Class & Student Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Register students, import cohorts via Excel/CSV, manage profiles, and transfer classes.
        </p>
      </div>

      <StudentManager
        students={students}
        classes={classes}
        semesters={semesters}
        academicYears={(yearsData ?? []) as AcademicYear[]}
        levels={(levelsData ?? []) as Level[]}
      />
    </div>
  );
}
