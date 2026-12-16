import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import {
  SettingsManager,
  type AuditLogRow,
  type SemesterOption,
  type SettingsInitialData,
} from "@/components/admin/settings-manager";
import type { AcademicYear, GradingConfig } from "@/types/database";

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export default async function SystemSettingsPage() {
  await requireRole(["admin"]);
  const supabase = createClient();

  const [
    { data: settingsRows },
    { data: academicYears },
    { data: semestersData },
    { data: gradingConfigs },
    { data: logsData },
  ] = await Promise.all([
    supabase.from("system_settings").select("key, value"),
    supabase
      .from("academic_years")
      .select("*")
      .order("is_current", { ascending: false }),
    supabase
      .from("semesters")
      .select("id, name, academic_years(name)")
      .order("is_current", { ascending: false }),
    supabase
      .from("grading_configs")
      .select("*")
      .order("is_active", { ascending: false }),
    supabase
      .from("audit_logs")
      .select("id, action, target_table, created_at, profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  const map = new Map<string, Record<string, unknown>>();
  for (const row of settingsRows ?? []) {
    map.set(row.key, (row.value as Record<string, unknown>) ?? {});
  }

  const inst = map.get("institution_info") ?? {};
  const acad = map.get("academic_defaults") ?? {};
  const resVis = map.get("results_visible_to_students") ?? {};
  const lecPub = map.get("lecturer_direct_publish") ?? {};
  const resPol = map.get("result_policy") ?? {};
  const secPol = map.get("security_policy") ?? {};

  const initial: SettingsInitialData = {
    institution: {
      institution: String(inst.institution ?? "TVET Technical Institute"),
      department: String(inst.department ?? "Hardware and Networking"),
      program: String(inst.program ?? "HNS2"),
      logoUrl: String(inst.logoUrl ?? ""),
      contactEmail: String(inst.contactEmail ?? ""),
      contactPhone: String(inst.contactPhone ?? ""),
      address: String(inst.address ?? ""),
    },
    academicDefaults: {
      defaultAcademicYearId: String(acad.defaultAcademicYearId ?? ""),
      defaultSemesterId: String(acad.defaultSemesterId ?? ""),
      defaultGradingConfigId: String(acad.defaultGradingConfigId ?? ""),
    },
    resultSettings: {
      resultsVisible: resVis.enabled !== false,
      lecturerDirectPublish: lecPub.enabled === true,
      allowResultCorrections: resPol.allow_corrections !== false,
      showAssessmentBreakdown: resPol.show_assessment_breakdown !== false,
      reportFooterNote: String(
        resPol.report_footer_note ??
          "Official TVET HNS2 Academic Result Report."
      ),
    },
    securitySettings: {
      minPasswordLength: Number(secPol.minPasswordLength ?? 8),
      forcePasswordChangeOnReset: secPol.forcePasswordChangeOnReset !== false,
      sessionIdleMinutes: Number(secPol.sessionIdleMinutes ?? 120),
    },
  };

  const semesters: SemesterOption[] = (semestersData ?? []).map((s) => {
    const yr = unwrap(
      s.academic_years as unknown as { name: string } | { name: string }[] | null
    );
    return {
      id: s.id,
      name: s.name,
      academic_year_name: yr?.name ?? "—",
    };
  });

  const auditLogs: AuditLogRow[] = (logsData ?? []).map((l) => {
    const actor = unwrap(
      l.profiles as unknown as
        | { full_name: string }
        | { full_name: string }[]
        | null
    );
    return {
      id: l.id,
      action: l.action,
      target_table: l.target_table,
      created_at: l.created_at,
      actor_name: actor?.full_name ?? "System",
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          System Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage institution branding, default academic terms, result visibility, and security policies.
        </p>
      </div>

      <SettingsManager
        initial={initial}
        academicYears={(academicYears ?? []) as AcademicYear[]}
        semesters={semesters}
        gradingConfigs={(gradingConfigs ?? []) as GradingConfig[]}
        auditLogs={auditLogs}
      />
    </div>
  );
}
