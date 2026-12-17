"use client";

import { useMemo, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  Power,
  Sliders,
  Trash2,
  X,
} from "lucide-react";
import {
  createAssessmentConfigAction,
  createGradeScaleAction,
  createGradingConfigAction,
  deleteGradeScaleAction,
  toggleAssessmentActiveAction,
  updateAssessmentConfigAction,
  updateGradeScaleAction,
  updateGradingConfigAction,
} from "@/app/admin/grading/actions";
import {
  calculateWeightedSubjectResult,
  validateAssessmentWeights,
  validateGradeScales,
} from "@/lib/grading/calculator";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormFeedback, type ActionResult } from "@/components/ui/form-feedback";
import type {
  AssessmentConfig,
  GradeScale,
  GradingConfig,
  Level,
} from "@/types/database";

export interface SemesterOption {
  id: string;
  name: string;
  academic_year_name: string;
  is_current: boolean;
}

const ASSESSMENT_TYPE_LABELS: Record<string, string> = {
  class_test: "Class Test",
  assignment: "Assignment",
  quiz: "Quiz",
  midterm: "Midterm Exam",
  practical: "Practical Exam",
  final: "Final Exam",
  other: "Other",
};

function SubmitBtn({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
    >
      <Plus className="h-3.5 w-3.5" />
      {pending ? "Saving..." : label}
    </button>
  );
}

export function GradingManager({
  configs,
  assessments,
  scales,
  semesters,
  levels,
}: {
  configs: GradingConfig[];
  assessments: AssessmentConfig[];
  scales: GradeScale[];
  semesters: SemesterOption[];
  levels: Level[];
}) {
  const [selectedConfigId, setSelectedConfigId] = useState(configs[0]?.id ?? "");
  const [feedback, setFeedback] = useState<ActionResult | null>(null);
  const [cfgState, cfgFormAction] = useFormState(createGradingConfigAction, null);
  const [assessState, assessFormAction] = useFormState(
    createAssessmentConfigAction,
    null
  );
  const [scaleState, scaleFormAction] = useFormState(createGradeScaleAction, null);

  const [editingCfg, setEditingCfg] = useState(false);
  const [editingAssessId, setEditingAssessId] = useState<string | null>(null);
  const [editingScaleId, setEditingScaleId] = useState<string | null>(null);

  // Interactive preview marks
  const [sampleMarks, setSampleMarks] = useState<Record<string, number>>({});

  const selectedConfig = configs.find((c) => c.id === selectedConfigId) ?? null;

  const configAssessments = useMemo(
    () =>
      assessments
        .filter((a) => a.grading_config_id === selectedConfigId)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [assessments, selectedConfigId]
  );

  const configScales = useMemo(
    () =>
      scales
        .filter((s) => s.grading_config_id === selectedConfigId)
        .sort((a, b) => b.min_percentage - a.min_percentage),
    [scales, selectedConfigId]
  );

  const weightCheck = useMemo(
    () => validateAssessmentWeights(configAssessments),
    [configAssessments]
  );

  const scaleCheck = useMemo(
    () => validateGradeScales(configScales),
    [configScales]
  );

  const previewResult = useMemo(() => {
    if (!selectedConfig) return null;
    const marksMap: Record<string, { marks_obtained: number; is_published: boolean }> =
      {};
    for (const a of configAssessments) {
      if (a.is_active === false) continue;
      const val =
        sampleMarks[a.id] !== undefined
          ? sampleMarks[a.id]
          : Math.round(Number(a.max_marks) * 0.75);
      marksMap[a.id] = { marks_obtained: val, is_published: true };
    }
    return calculateWeightedSubjectResult({
      assessments: configAssessments,
      marksByAssessmentId: marksMap,
      gradeScales: configScales,
      passMarkTotal: Number(selectedConfig.pass_mark_total),
      requireAllPublished: true,
    });
  }, [selectedConfig, configAssessments, configScales, sampleMarks]);

  const defaultSem = semesters.find((s) => s.is_current)?.id ?? semesters[0]?.id ?? "";

  return (
    <div className="space-y-6">
      <FormFeedback state={feedback} />

      {/* 1. Grading Configuration Selector & Creation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-primary" />
              Active Grading Configuration
            </CardTitle>
            <CardDescription>
              Select a configuration profile to edit its weights, pass mark, and grade scale
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <select
              value={selectedConfigId}
              onChange={(e) => setSelectedConfigId(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-medium"
            >
              {configs.length === 0 ? (
                <option value="">No grading configurations yet</option>
              ) : (
                configs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Pass: {c.pass_mark_total}%){" "}
                    {c.is_active ? "• Active" : "• Inactive"}
                  </option>
                ))
              )}
            </select>

            {selectedConfig && !editingCfg && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/20 p-3 text-sm">
                <div>
                  <p className="font-semibold">{selectedConfig.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Minimum Pass Mark: {selectedConfig.pass_mark_total}% •{" "}
                    {selectedConfig.is_active ? "Active" : "Inactive"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCfg(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit Rules
                </button>
              </div>
            )}

            {selectedConfig && editingCfg && (
              <form
                action={async (fd) => {
                  const res = await updateGradingConfigAction(selectedConfig.id, fd);
                  setFeedback(res);
                  if (res?.success) setEditingCfg(false);
                }}
                className="space-y-3 rounded-md border border-border bg-muted/20 p-3"
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    name="name"
                    required
                    defaultValue={selectedConfig.name}
                    className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm sm:col-span-2"
                  />
                  <select
                    name="semesterId"
                    defaultValue={selectedConfig.semester_id}
                    className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  >
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.academic_year_name} — {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    name="levelId"
                    defaultValue={selectedConfig.level_id}
                    className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  >
                    {levels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.code}
                      </option>
                    ))}
                  </select>
                  <div>
                    <label className="mb-1 block text-xs">Pass Mark (%)</label>
                    <input
                      name="passMarkTotal"
                      type="number"
                      step="0.01"
                      min={0}
                      max={100}
                      required
                      defaultValue={selectedConfig.pass_mark_total}
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <label className="flex items-center gap-2 self-end pb-1.5 text-xs">
                    <input
                      type="checkbox"
                      name="isActive"
                      defaultChecked={selectedConfig.is_active}
                    />
                    Active configuration
                  </label>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCfg(false)}
                    className="rounded-md border border-border px-2.5 py-1 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-md bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
                  >
                    Save Config
                  </button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Create New Grading Configuration</CardTitle>
            <CardDescription>
              Add a new grading policy for a specific semester and training level
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <FormFeedback state={cfgState} />
            <form action={cfgFormAction} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">
                    Configuration Name *
                  </label>
                  <input
                    name="name"
                    required
                    placeholder="HNS2 Grading 2026/2027 S1"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Semester *</label>
                  <select
                    name="semesterId"
                    required
                    defaultValue={defaultSem}
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  >
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.academic_year_name} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Level *</label>
                  <select
                    name="levelId"
                    required
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  >
                    {levels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Pass Mark Threshold (%) *
                  </label>
                  <input
                    name="passMarkTotal"
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    defaultValue={50}
                    required
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 self-end pb-1.5 text-xs">
                  <input type="checkbox" name="isActive" defaultChecked />
                  Active immediately
                </label>
              </div>
              <div className="flex justify-end">
                <SubmitBtn label="Create Configuration" />
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {selectedConfig && (
        <>
          {/* 2. Assessment Categories */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Assessment Categories & Weights</CardTitle>
                  <CardDescription>
                    Configure assessment types, maximum marks, weights, and display order
                  </CardDescription>
                </div>
                <Badge variant={weightCheck.isValid ? "success" : "warning"}>
                  {weightCheck.isValid ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Total Weight: 100%
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5" /> Total Weight:{" "}
                      {weightCheck.totalWeight}% (must equal 100%)
                    </span>
                  )}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormFeedback state={assessState} />

              <form
                action={assessFormAction}
                className="grid gap-3 rounded-md border border-border bg-muted/30 p-3 sm:grid-cols-6"
              >
                <input
                  type="hidden"
                  name="gradingConfigId"
                  value={selectedConfig.id}
                />
                <div>
                  <label className="mb-1 block text-xs font-medium">Type *</label>
                  <select
                    name="assessmentType"
                    required
                    className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                  >
                    {Object.entries(ASSESSMENT_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">Title *</label>
                  <input
                    name="title"
                    required
                    placeholder="Practical Exam"
                    className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Max Marks *</label>
                  <input
                    name="maxMarks"
                    type="number"
                    step="0.01"
                    min={1}
                    required
                    defaultValue={50}
                    className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Weight % *</label>
                  <input
                    name="weightPercentage"
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    required
                    defaultValue={25}
                    className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="w-16">
                    <label className="mb-1 block text-xs font-medium">Order</label>
                    <input
                      name="sortOrder"
                      type="number"
                      min={0}
                      defaultValue={configAssessments.length + 1}
                      className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                    />
                  </div>
                  <SubmitBtn label="Add" />
                </div>
              </form>

              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Order</th>
                      <th className="px-3 py-2">Title</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Max Marks</th>
                      <th className="px-3 py-2">Weight %</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {configAssessments.map((a) =>
                      editingAssessId === a.id ? (
                        <tr key={a.id} className="bg-muted/20">
                          <td colSpan={7} className="p-3">
                            <form
                              action={async (fd) => {
                                const res = await updateAssessmentConfigAction(a.id, fd);
                                setFeedback(res);
                                if (res?.success) setEditingAssessId(null);
                              }}
                              className="grid gap-2 sm:grid-cols-6"
                            >
                              <input
                                type="hidden"
                                name="gradingConfigId"
                                value={selectedConfig.id}
                              />
                              <input
                                name="sortOrder"
                                type="number"
                                defaultValue={a.sort_order ?? 0}
                                className="rounded border border-input bg-background px-2 py-1 text-sm"
                              />
                              <input
                                name="title"
                                required
                                defaultValue={a.title}
                                className="rounded border border-input bg-background px-2 py-1 text-sm"
                              />
                              <select
                                name="assessmentType"
                                defaultValue={a.assessment_type}
                                className="rounded border border-input bg-background px-2 py-1 text-sm"
                              >
                                {Object.entries(ASSESSMENT_TYPE_LABELS).map(([k, v]) => (
                                  <option key={k} value={k}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                              <input
                                name="maxMarks"
                                type="number"
                                step="0.01"
                                defaultValue={a.max_marks}
                                className="rounded border border-input bg-background px-2 py-1 text-sm"
                              />
                              <input
                                name="weightPercentage"
                                type="number"
                                step="0.01"
                                defaultValue={a.weight_percentage}
                                className="rounded border border-input bg-background px-2 py-1 text-sm"
                              />
                              <div className="flex justify-end gap-1">
                                <button
                                  type="submit"
                                  className="rounded bg-primary p-1.5 text-primary-foreground"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingAssessId(null)}
                                  className="rounded border border-border p-1.5"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            </form>
                          </td>
                        </tr>
                      ) : (
                        <tr key={a.id}>
                          <td className="px-3 py-2 text-xs">{a.sort_order ?? 0}</td>
                          <td className="px-3 py-2 font-medium">{a.title}</td>
                          <td className="px-3 py-2 text-xs text-muted-foreground">
                            {ASSESSMENT_TYPE_LABELS[a.assessment_type] ?? a.assessment_type}
                          </td>
                          <td className="px-3 py-2">{a.max_marks}</td>
                          <td className="px-3 py-2 font-semibold">{a.weight_percentage}%</td>
                          <td className="px-3 py-2">
                            <Badge variant={a.is_active !== false ? "success" : "secondary"}>
                              {a.is_active !== false ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingAssessId(a.id)}
                                className="rounded p-1.5 text-muted-foreground hover:bg-muted"
                                title="Edit category"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await toggleAssessmentActiveAction(
                                    a.id,
                                    a.is_active === false
                                  );
                                  setFeedback(res);
                                }}
                                title={a.is_active !== false ? "Deactivate" : "Activate"}
                                className={`rounded p-1.5 hover:bg-muted ${
                                  a.is_active !== false
                                    ? "text-emerald-600"
                                    : "text-muted-foreground"
                                }`}
                              >
                                <Power className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* 3. Letter Grade Scales & Live Preview */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Letter Grade Scale</CardTitle>
                    <CardDescription>
                      Define score ranges, letter grades, descriptions, and pass/fail labels
                    </CardDescription>
                  </div>
                  {!scaleCheck.isValid && (
                    <Badge variant="destructive">Overlapping ranges</Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormFeedback state={scaleState} />
                {!scaleCheck.isValid && (
                  <p className="text-xs text-destructive">{scaleCheck.errors[0]}</p>
                )}

                <form
                  action={scaleFormAction}
                  className="grid gap-2 rounded-md border border-border bg-muted/30 p-3 sm:grid-cols-6"
                >
                  <input
                    type="hidden"
                    name="gradingConfigId"
                    value={selectedConfig.id}
                  />
                  <input
                    name="letterGrade"
                    required
                    placeholder="Grade (A)"
                    className="rounded border border-input bg-background px-2 py-1.5 text-sm uppercase"
                  />
                  <input
                    name="minPercentage"
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    required
                    placeholder="Min %"
                    className="rounded border border-input bg-background px-2 py-1.5 text-sm"
                  />
                  <input
                    name="maxPercentage"
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    required
                    placeholder="Max %"
                    className="rounded border border-input bg-background px-2 py-1.5 text-sm"
                  />
                  <select
                    name="statusLabel"
                    className="rounded border border-input bg-background px-2 py-1.5 text-sm"
                  >
                    <option value="Pass">Pass</option>
                    <option value="Fail">Fail</option>
                  </select>
                  <input
                    name="description"
                    placeholder="Distinction"
                    className="rounded border border-input bg-background px-2 py-1.5 text-sm"
                  />
                  <SubmitBtn label="Add" />
                </form>

                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Grade</th>
                        <th className="px-3 py-2">Range (%)</th>
                        <th className="px-3 py-2">Description</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {configScales.map((s) =>
                        editingScaleId === s.id ? (
                          <tr key={s.id} className="bg-muted/20">
                            <td colSpan={5} className="p-2">
                              <form
                                action={async (fd) => {
                                  const res = await updateGradeScaleAction(s.id, fd);
                                  setFeedback(res);
                                  if (res?.success) setEditingScaleId(null);
                                }}
                                className="grid gap-2 sm:grid-cols-6"
                              >
                                <input
                                  type="hidden"
                                  name="gradingConfigId"
                                  value={selectedConfig.id}
                                />
                                <input
                                  name="letterGrade"
                                  required
                                  defaultValue={s.letter_grade}
                                  className="rounded border border-input bg-background px-2 py-1 text-sm"
                                />
                                <input
                                  name="minPercentage"
                                  type="number"
                                  step="0.01"
                                  defaultValue={s.min_percentage}
                                  className="rounded border border-input bg-background px-2 py-1 text-sm"
                                />
                                <input
                                  name="maxPercentage"
                                  type="number"
                                  step="0.01"
                                  defaultValue={s.max_percentage}
                                  className="rounded border border-input bg-background px-2 py-1 text-sm"
                                />
                                <select
                                  name="statusLabel"
                                  defaultValue={s.status_label}
                                  className="rounded border border-input bg-background px-2 py-1 text-sm"
                                >
                                  <option value="Pass">Pass</option>
                                  <option value="Fail">Fail</option>
                                </select>
                                <input
                                  name="description"
                                  defaultValue={s.description ?? ""}
                                  placeholder="Description"
                                  className="rounded border border-input bg-background px-2 py-1 text-sm"
                                />
                                <div className="flex justify-end gap-1">
                                  <button
                                    type="submit"
                                    className="rounded bg-primary p-1.5 text-primary-foreground"
                                  >
                                    <Check className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingScaleId(null)}
                                    className="rounded border border-border p-1.5"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              </form>
                            </td>
                          </tr>
                        ) : (
                          <tr key={s.id}>
                            <td className="px-3 py-2 font-bold">{s.letter_grade}</td>
                            <td className="px-3 py-2 text-xs">
                              {s.min_percentage}% – {s.max_percentage}%
                            </td>
                            <td className="px-3 py-2 text-xs text-muted-foreground">
                              {s.description || "—"}
                            </td>
                            <td className="px-3 py-2">
                              <Badge
                                variant={
                                  s.status_label === "Pass" ? "success" : "destructive"
                                }
                              >
                                {s.status_label}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <div className="flex justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingScaleId(s.id)}
                                  className="rounded p-1 text-muted-foreground hover:bg-muted"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!window.confirm(`Delete grade ${s.letter_grade}?`))
                                      return;
                                    const res = await deleteGradeScaleAction(s.id);
                                    setFeedback(res);
                                  }}
                                  className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Interactive Grading Preview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-primary" />
                  Live Grading Calculation Preview
                </CardTitle>
                <CardDescription>
                  Test sample marks to verify how weighted scores, letter grades, and pass/fail status are calculated
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {previewResult && (
                  <>
                    <div className="space-y-2">
                      {previewResult.breakdown.map((b) => (
                        <div
                          key={b.assessmentId}
                          className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-foreground">{b.title}</p>
                            <p className="text-muted-foreground">
                              Weight: {b.weightPercentage}% • Max: {b.maxMarks}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={b.maxMarks}
                              step="0.5"
                              value={b.marksObtained ?? 0}
                              onChange={(e) =>
                                setSampleMarks((prev) => ({
                                  ...prev,
                                  [b.assessmentId]: Number(e.target.value),
                                }))
                              }
                              className="w-20 rounded border border-input bg-background px-2 py-1 text-right text-xs"
                            />
                            <span className="w-16 text-right font-mono font-semibold text-primary">
                              {b.weightedScore.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 p-4">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Weighted Total Score
                        </p>
                        <p className="text-2xl font-bold text-foreground">
                          {previewResult.totalWeightedScore.toFixed(2)}%
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-xl font-bold text-primary">
                            Grade {previewResult.letterGrade}
                          </span>
                          <Badge
                            variant={
                              previewResult.status === "Pass"
                                ? "success"
                                : previewResult.status === "Fail"
                                ? "destructive"
                                : "warning"
                            }
                          >
                            {previewResult.status}
                          </Badge>
                        </div>
                        {previewResult.gradeDescription && (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {previewResult.gradeDescription}
                          </p>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
