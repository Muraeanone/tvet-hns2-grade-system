"use client";

import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import {
  Activity,
  Building2,
  Calendar,
  Eye,
  KeyRound,
  Save,
  ShieldCheck,
} from "lucide-react";
import {
  saveAcademicDefaultsAction,
  saveInstitutionSettingsAction,
  saveResultSettingsAction,
  saveSecuritySettingsAction,
} from "@/app/admin/settings/actions";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormFeedback } from "@/components/ui/form-feedback";
import type { AcademicYear, GradingConfig } from "@/types/database";

export interface SettingsInitialData {
  institution: {
    institution: string;
    department: string;
    program: string;
    logoUrl: string;
    contactEmail: string;
    contactPhone: string;
    address: string;
  };
  academicDefaults: {
    defaultAcademicYearId: string;
    defaultSemesterId: string;
    defaultGradingConfigId: string;
  };
  resultSettings: {
    resultsVisible: boolean;
    lecturerDirectPublish: boolean;
    allowResultCorrections: boolean;
    showAssessmentBreakdown: boolean;
    reportFooterNote: string;
  };
  securitySettings: {
    minPasswordLength: number;
    forcePasswordChangeOnReset: boolean;
    sessionIdleMinutes: number;
  };
}

export interface SemesterOption {
  id: string;
  name: string;
  academic_year_name: string;
}

export interface AuditLogRow {
  id: string;
  action: string;
  target_table: string;
  created_at: string;
  actor_name: string;
}

function SaveBtn({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
    >
      <Save className="h-3.5 w-3.5" />
      {pending ? "Saving..." : label}
    </button>
  );
}

export function SettingsManager({
  initial,
  academicYears,
  semesters,
  gradingConfigs,
  auditLogs,
}: {
  initial: SettingsInitialData;
  academicYears: AcademicYear[];
  semesters: SemesterOption[];
  gradingConfigs: GradingConfig[];
  auditLogs: AuditLogRow[];
}) {
  const [instState, instAction] = useFormState(saveInstitutionSettingsAction, null);
  const [acadState, acadAction] = useFormState(saveAcademicDefaultsAction, null);
  const [resState, resAction] = useFormState(saveResultSettingsAction, null);
  const [secState, secAction] = useFormState(saveSecuritySettingsAction, null);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Institution Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              Institution Information
            </CardTitle>
            <CardDescription>
              Displayed on headers and printed student grade reports
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <FormFeedback state={instState} />
            <form action={instAction} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Institution Name *
                </label>
                <input
                  name="institution"
                  required
                  defaultValue={initial.institution.institution}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Department Name *
                  </label>
                  <input
                    name="department"
                    required
                    defaultValue={initial.institution.department}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Program Name *
                  </label>
                  <input
                    name="program"
                    required
                    defaultValue={initial.institution.program}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Institution Logo URL (Optional)
                </label>
                <input
                  name="logoUrl"
                  defaultValue={initial.institution.logoUrl}
                  placeholder="https://..."
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Contact Email
                  </label>
                  <input
                    name="contactEmail"
                    type="email"
                    defaultValue={initial.institution.contactEmail}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Contact Phone
                  </label>
                  <input
                    name="contactPhone"
                    defaultValue={initial.institution.contactPhone}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Address</label>
                <input
                  name="address"
                  defaultValue={initial.institution.address}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end">
                <SaveBtn label="Save Institution Info" />
              </div>
            </form>
          </CardContent>
        </Card>

        {/* 2. Academic Defaults */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              Academic Defaults
            </CardTitle>
            <CardDescription>
              Set the default academic year, semester, and grading configuration
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <FormFeedback state={acadState} />
            <form action={acadAction} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Default Academic Year
                </label>
                <select
                  name="defaultAcademicYearId"
                  defaultValue={initial.academicDefaults.defaultAcademicYearId}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Select academic year...</option>
                  {academicYears.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name} {y.is_current ? "(Current)" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Default Semester
                </label>
                <select
                  name="defaultSemesterId"
                  defaultValue={initial.academicDefaults.defaultSemesterId}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Select semester...</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.academic_year_name} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Default Grading Configuration
                </label>
                <select
                  name="defaultGradingConfigId"
                  defaultValue={initial.academicDefaults.defaultGradingConfigId}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Select grading config...</option>
                  {gradingConfigs.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} (Pass {g.pass_mark_total}%)
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end pt-2">
                <SaveBtn label="Save Academic Defaults" />
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 3. Result Publication & Report Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-primary" />
              Result Visibility & Report Settings
            </CardTitle>
            <CardDescription>
              Control student access to published grades, lecturer publishing, and report formatting
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <FormFeedback state={resState} />
            <form action={resAction} className="space-y-3">
              <label className="flex items-start gap-2.5 rounded-md border border-border p-3 text-sm">
                <input
                  type="checkbox"
                  name="resultsVisible"
                  defaultChecked={initial.resultSettings.resultsVisible}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-medium">
                    Global Student Result Visibility
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    When disabled, students cannot view any published results across the portal.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-md border border-border p-3 text-sm">
                <input
                  type="checkbox"
                  name="lecturerDirectPublish"
                  defaultChecked={initial.resultSettings.lecturerDirectPublish}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-medium">
                    Allow Lecturers to Publish Directly
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    When off, lecturers submit marks for Administrator approval before publishing.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-md border border-border p-3 text-sm">
                <input
                  type="checkbox"
                  name="allowResultCorrections"
                  defaultChecked={initial.resultSettings.allowResultCorrections}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-medium">Allow Result Corrections</span>
                  <span className="block text-xs text-muted-foreground">
                    Enables authorized edits to submitted or rejected marks with audit logging.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-md border border-border p-3 text-sm">
                <input
                  type="checkbox"
                  name="showAssessmentBreakdown"
                  defaultChecked={initial.resultSettings.showAssessmentBreakdown}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-medium">
                    Show Assessment Breakdown on Printable Report
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Includes individual quiz, test, assignment, practical, and exam scores on student slips.
                  </span>
                </span>
              </label>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Printable Report Footer Note
                </label>
                <input
                  name="reportFooterNote"
                  defaultValue={initial.resultSettings.reportFooterNote}
                  placeholder="Official TVET HNS2 Academic Transcript — Valid without alteration."
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end">
                <SaveBtn label="Save Result Settings" />
              </div>
            </form>
          </CardContent>
        </Card>

        {/* 4. User & Security Settings + Permissions Matrix */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              User, Security & Permissions
            </CardTitle>
            <CardDescription>
              Password policy, account management shortcuts, and RBAC permission summary
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormFeedback state={secState} />
            <form action={secAction} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Minimum Password Length
                  </label>
                  <input
                    name="minPasswordLength"
                    type="number"
                    min={8}
                    max={32}
                    defaultValue={initial.securitySettings.minPasswordLength}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Session Idle Guidance (min)
                  </label>
                  <input
                    name="sessionIdleMinutes"
                    type="number"
                    min={15}
                    max={1440}
                    defaultValue={initial.securitySettings.sessionIdleMinutes}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  name="forcePasswordChangeOnReset"
                  defaultChecked={initial.securitySettings.forcePasswordChangeOnReset}
                />
                Require password change on first login after admin reset
              </label>
              <div className="flex justify-end">
                <SaveBtn label="Save Security Policy" />
              </div>
            </form>

            <div className="rounded-md border border-border bg-muted/20 p-3">
              <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                Quick Account & Password Controls
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/admin/students"
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <KeyRound className="h-3.5 w-3.5 text-primary" />
                  Manage Students & Resets
                </Link>
                <Link
                  href="/admin/users"
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <KeyRound className="h-3.5 w-3.5 text-primary" />
                  Manage Lecturers & Resets
                </Link>
              </div>
            </div>

            <div className="rounded-md border border-border p-3 text-xs">
              <p className="mb-2 font-semibold uppercase text-muted-foreground">
                Role & RLS Permission Matrix
              </p>
              <ul className="space-y-1.5 text-muted-foreground">
                <li>
                  <strong className="text-foreground">Student:</strong> Own published
                  results & personal profile only.
                </li>
                <li>
                  <strong className="text-foreground">Lecturer:</strong> Assigned
                  classes/subjects only; draft & submit grades.
                </li>
                <li>
                  <strong className="text-foreground">Administrator:</strong> Full
                  system, user, academic, grading, and publication control.
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 5. Audit Logs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            System Audit Logs
          </CardTitle>
          <CardDescription>
            Latest 25 administrative, authentication, and configuration actions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Target Table</th>
                  <th className="px-3 py-2">Actor</th>
                  <th className="px-3 py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-6 text-center text-muted-foreground"
                    >
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-2 font-semibold">{l.action}</td>
                      <td className="px-3 py-2">
                        <Badge variant="secondary">{l.target_table}</Badge>
                      </td>
                      <td className="px-3 py-2">{l.actor_name}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {new Date(l.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
