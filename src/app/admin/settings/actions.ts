"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent, requireRole } from "@/lib/auth/server";
import type { ActionResult } from "@/components/ui/form-feedback";

const institutionSchema = z.object({
  institution: z.string().trim().min(2, "Institution name is required.").max(150),
  department: z.string().trim().min(2, "Department name is required.").max(150),
  program: z.string().trim().min(2, "Program name is required.").max(80),
  logoUrl: z.string().trim().max(300).optional(),
  contactEmail: z
    .union([z.literal(""), z.string().email("Invalid contact email.")])
    .optional(),
  contactPhone: z.string().trim().max(50).optional(),
  address: z.string().trim().max(200).optional(),
});

const academicDefaultsSchema = z.object({
  defaultAcademicYearId: z.string().optional(),
  defaultSemesterId: z.string().optional(),
  defaultGradingConfigId: z.string().optional(),
});

const resultSettingsSchema = z.object({
  resultsVisible: z.boolean(),
  lecturerDirectPublish: z.boolean(),
  allowResultCorrections: z.boolean(),
  showAssessmentBreakdown: z.boolean(),
  reportFooterNote: z.string().trim().max(300).optional(),
});

const securitySettingsSchema = z.object({
  minPasswordLength: z.coerce.number().int().min(8).max(32),
  forcePasswordChangeOnReset: z.boolean(),
  sessionIdleMinutes: z.coerce.number().int().min(15).max(1440),
});

async function upsertSetting(
  key: string,
  value: Record<string, unknown>,
  actorId: string
) {
  const supabase = createClient();
  const { error } = await supabase.from("system_settings").upsert(
    {
      key,
      value,
      updated_by: actorId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
  if (error) throw new Error(error.message);
}

export async function saveInstitutionSettingsAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = institutionSchema.safeParse({
    institution: formData.get("institution"),
    department: formData.get("department"),
    program: formData.get("program"),
    logoUrl: formData.get("logoUrl") || "",
    contactEmail: formData.get("contactEmail") || "",
    contactPhone: formData.get("contactPhone") || "",
    address: formData.get("address") || "",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid institution settings.",
    };
  }

  try {
    await upsertSetting("institution_info", parsed.data, admin.id);
    await logAuditEvent({
      actorId: admin.id,
      action: "SYSTEM_SETTINGS_UPDATED",
      targetTable: "system_settings",
      targetId: "institution_info",
    });
    revalidatePath("/admin/settings");
    revalidatePath("/admin");
    return { success: true, message: "Institution information saved." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to save settings.",
    };
  }
}

export async function saveAcademicDefaultsAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = academicDefaultsSchema.safeParse({
    defaultAcademicYearId: formData.get("defaultAcademicYearId") || "",
    defaultSemesterId: formData.get("defaultSemesterId") || "",
    defaultGradingConfigId: formData.get("defaultGradingConfigId") || "",
  });

  if (!parsed.success) {
    return { success: false, message: "Invalid academic defaults." };
  }

  const supabase = createClient();

  if (parsed.data.defaultAcademicYearId) {
    await supabase
      .from("academic_years")
      .update({ is_current: false })
      .neq("id", parsed.data.defaultAcademicYearId);
    await supabase
      .from("academic_years")
      .update({ is_current: true, is_active: true })
      .eq("id", parsed.data.defaultAcademicYearId);
  }

  if (parsed.data.defaultSemesterId) {
    await supabase
      .from("semesters")
      .update({ is_current: false })
      .neq("id", parsed.data.defaultSemesterId);
    await supabase
      .from("semesters")
      .update({ is_current: true, is_active: true })
      .eq("id", parsed.data.defaultSemesterId);
  }

  try {
    await upsertSetting("academic_defaults", parsed.data, admin.id);
    await logAuditEvent({
      actorId: admin.id,
      action: "ACADEMIC_DEFAULTS_UPDATED",
      targetTable: "system_settings",
      targetId: "academic_defaults",
      details: parsed.data,
    });
    revalidatePath("/admin/settings");
    revalidatePath("/admin/academic");
    revalidatePath("/admin");
    return { success: true, message: "Default academic settings saved." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to save defaults.",
    };
  }
}

export async function saveResultSettingsAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = resultSettingsSchema.safeParse({
    resultsVisible: formData.get("resultsVisible") === "on",
    lecturerDirectPublish: formData.get("lecturerDirectPublish") === "on",
    allowResultCorrections: formData.get("allowResultCorrections") === "on",
    showAssessmentBreakdown: formData.get("showAssessmentBreakdown") === "on",
    reportFooterNote: formData.get("reportFooterNote") || "",
  });

  if (!parsed.success) {
    return { success: false, message: "Invalid result settings." };
  }

  try {
    await upsertSetting(
      "results_visible_to_students",
      { enabled: parsed.data.resultsVisible },
      admin.id
    );
    await upsertSetting(
      "lecturer_direct_publish",
      { enabled: parsed.data.lecturerDirectPublish },
      admin.id
    );
    await upsertSetting(
      "result_policy",
      {
        allow_corrections: parsed.data.allowResultCorrections,
        show_assessment_breakdown: parsed.data.showAssessmentBreakdown,
        report_footer_note: parsed.data.reportFooterNote ?? "",
      },
      admin.id
    );

    await logAuditEvent({
      actorId: admin.id,
      action: "RESULT_SETTINGS_UPDATED",
      targetTable: "system_settings",
      targetId: "result_policy",
      details: parsed.data,
    });

    revalidatePath("/admin/settings");
    revalidatePath("/admin");
    return { success: true, message: "Result publication & report settings saved." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to save result settings.",
    };
  }
}

export async function saveSecuritySettingsAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireRole(["admin"]);
  const parsed = securitySettingsSchema.safeParse({
    minPasswordLength: formData.get("minPasswordLength") ?? 8,
    forcePasswordChangeOnReset: formData.get("forcePasswordChangeOnReset") === "on",
    sessionIdleMinutes: formData.get("sessionIdleMinutes") ?? 120,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Invalid security settings.",
    };
  }

  try {
    await upsertSetting("security_policy", parsed.data, admin.id);
    await logAuditEvent({
      actorId: admin.id,
      action: "SECURITY_SETTINGS_UPDATED",
      targetTable: "system_settings",
      targetId: "security_policy",
      details: parsed.data,
    });
    revalidatePath("/admin/settings");
    return { success: true, message: "Security settings saved." };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Failed to save security settings.",
    };
  }
}
