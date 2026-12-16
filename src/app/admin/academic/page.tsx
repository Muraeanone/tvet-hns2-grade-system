import { Calendar, Layers, School, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import { AcademicManager } from "@/components/admin/academic-manager";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AcademicYear, Level } from "@/types/database";

export default async function AcademicManagementPage() {
  await requireRole(["admin"]);
  const supabase = createClient();

  const [
    { data: academicYears },
    { data: semesters },
    { data: levels },
    { data: classes },
    { data: enrollments },
  ] = await Promise.all([
    supabase
      .from("academic_years")
      .select("*")
      .order("is_current", { ascending: false })
      .order("name", { ascending: false }),
    supabase
      .from("semesters")
      .select(
        "id, academic_year_id, name, start_date, end_date, is_current, is_active, results_visible_to_students, academic_years(name)"
      )
      .order("is_current", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("levels")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("code", { ascending: true }),
    supabase
      .from("classes")
      .select(
        "id, name, level_id, academic_year_id, description, capacity, is_active, levels(code, name), academic_years(name)"
      )
      .order("name", { ascending: true }),
    supabase.from("student_enrollments").select("class_id"),
  ]);

  const studentCountsByClass = new Map<string, number>();
  for (const row of enrollments ?? []) {
    studentCountsByClass.set(
      row.class_id,
      (studentCountsByClass.get(row.class_id) ?? 0) + 1
    );
  }

  const classesWithCounts = (classes ?? []).map((c) => ({
    ...c,
    student_count: studentCountsByClass.get(c.id) ?? 0,
  }));

  const typedYears = (academicYears ?? []) as AcademicYear[];
  const activeSemestersCount = (semesters ?? []).filter((s) => s.is_active).length;
  const currentYear = typedYears.find((y) => y.is_current);
  const currentSemester = (semesters ?? []).find((s) => s.is_current);

  const summaryStats = [
    {
      label: "Academic Years",
      value: typedYears.length,
      icon: Calendar,
    },
    {
      label: "Active Semesters",
      value: activeSemestersCount,
      icon: Sparkles,
    },
    {
      label: "Training Levels",
      value: (levels ?? []).length,
      icon: Layers,
    },
    {
      label: "HNS2 Classes",
      value: classesWithCounts.length,
      icon: School,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Academic Years, Semesters & Classes
          </h1>
          <p className="text-sm text-muted-foreground">
            Configure academic terms, HNS2 training levels, classes, and student result visibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">
            Active Year: {currentYear?.name ?? "None Set"}
          </Badge>
          <Badge variant="success">
            Active Semester: {currentSemester?.name ?? "None Set"}
          </Badge>
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <Icon className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">
                  {stat.value}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <AcademicManager
        academicYears={typedYears}
        semesters={semesters ?? []}
        levels={(levels ?? []) as Level[]}
        classes={classesWithCounts}
      />
    </div>
  );
}
