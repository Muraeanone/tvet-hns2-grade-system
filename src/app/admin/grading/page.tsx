import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import {
  GradingManager,
  type SemesterOption,
} from "@/components/admin/grading-manager";
import type {
  AssessmentConfig,
  GradeScale,
  GradingConfig,
  Level,
} from "@/types/database";

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export default async function GradingConfigurationPage() {
  await requireRole(["admin"]);
  const supabase = createClient();

  const [
    { data: configsData },
    { data: assessmentsData },
    { data: scalesData },
    { data: semestersData },
    { data: levelsData },
  ] = await Promise.all([
    supabase
      .from("grading_configs")
      .select("*")
      .order("is_active", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("assessment_configs")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("grade_scales")
      .select("*")
      .order("min_percentage", { ascending: false }),
    supabase
      .from("semesters")
      .select("id, name, is_current, academic_years(name)")
      .eq("is_active", true)
      .order("is_current", { ascending: false }),
    supabase
      .from("levels")
      .select("*")
      .order("sort_order", { ascending: true }),
  ]);

  const semesters: SemesterOption[] = (semestersData ?? []).map((s) => {
    const yr = unwrap(
      s.academic_years as unknown as
        | { name: string }
        | { name: string }[]
        | null
    );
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
          Grading Configuration
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure assessment categories, maximum marks, weights, pass thresholds, and letter grade scales.
        </p>
      </div>

      <GradingManager
        configs={(configsData ?? []) as GradingConfig[]}
        assessments={(assessmentsData ?? []) as AssessmentConfig[]}
        scales={(scalesData ?? []) as GradeScale[]}
        semesters={semesters}
        levels={(levelsData ?? []) as Level[]}
      />
    </div>
  );
}
