"use client";

import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import {
  Calendar,
  Check,
  Eye,
  EyeOff,
  Layers,
  Pencil,
  Plus,
  Power,
  School,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  createAcademicYearAction,
  createClassAction,
  createLevelAction,
  createSemesterAction,
  deleteClassAction,
  setCurrentAcademicYearAction,
  setCurrentSemesterAction,
  toggleAcademicYearActiveAction,
  toggleClassActiveAction,
  toggleSemesterActiveAction,
  toggleSemesterVisibilityAction,
  updateAcademicYearAction,
  updateClassAction,
  updateLevelAction,
  updateSemesterAction,
} from "@/app/admin/academic/actions";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormFeedback, type ActionResult } from "@/components/ui/form-feedback";
import type { AcademicYear, Level } from "@/types/database";

interface SemesterRow {
  id: string;
  academic_year_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  is_active: boolean;
  results_visible_to_students: boolean;
  academic_years: { name: string } | { name: string }[] | null;
}

interface ClassRow {
  id: string;
  name: string;
  level_id: string;
  academic_year_id: string;
  description: string | null;
  capacity: number | null;
  is_active: boolean;
  levels: { code: string; name: string } | { code: string; name: string }[] | null;
  academic_years: { name: string } | { name: string }[] | null;
  student_count: number;
}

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

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export function AcademicManager({
  academicYears,
  semesters,
  levels,
  classes,
}: {
  academicYears: AcademicYear[];
  semesters: SemesterRow[];
  levels: Level[];
  classes: ClassRow[];
}) {
  const [yearState, yearFormAction] = useFormState(createAcademicYearAction, null);
  const [semState, semFormAction] = useFormState(createSemesterAction, null);
  const [levelState, levelFormAction] = useFormState(createLevelAction, null);
  const [classState, classFormAction] = useFormState(createClassAction, null);

  const [inlineFeedback, setInlineFeedback] = useState<ActionResult | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editingYearId, setEditingYearId] = useState<string | null>(null);
  const [editingSemId, setEditingSemId] = useState<string | null>(null);
  const [editingLevelId, setEditingLevelId] = useState<string | null>(null);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);

  async function runAction(id: string, fn: () => Promise<ActionResult>) {
    setBusyId(id);
    const res = await fn();
    setInlineFeedback(res);
    setBusyId(null);
    return res;
  }

  return (
    <div className="space-y-6">
      <FormFeedback state={inlineFeedback} />

      {/* 1. Academic Years & Semesters */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Academic Years */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              Academic Years
            </CardTitle>
            <CardDescription>
              Create, edit, activate/deactivate years, and set the active year
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormFeedback state={yearState} />
            <form
              action={yearFormAction}
              className="space-y-3 rounded-md border border-border bg-muted/30 p-3"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Year Name</label>
                  <input
                    name="name"
                    required
                    placeholder="2026/2027"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Start Date</label>
                  <input
                    name="startDate"
                    type="date"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">End Date</label>
                  <input
                    name="endDate"
                    type="date"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" name="isCurrent" className="rounded border-input" />
                  Set as current active year
                </label>
                <SubmitBtn label="Add Academic Year" />
              </div>
            </form>

            <div className="divide-y divide-border rounded-md border border-border">
              {academicYears.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  No academic years configured.
                </p>
              ) : (
                academicYears.map((y) =>
                  editingYearId === y.id ? (
                    <form
                      key={y.id}
                      action={async (fd) => {
                        const res = await runAction(y.id, () =>
                          updateAcademicYearAction(y.id, fd)
                        );
                        if (res?.success) setEditingYearId(null);
                      }}
                      className="space-y-2 bg-muted/20 p-3"
                    >
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          name="name"
                          required
                          defaultValue={y.name}
                          className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                        />
                        <input
                          name="startDate"
                          type="date"
                          defaultValue={y.start_date ?? ""}
                          className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                        />
                        <input
                          name="endDate"
                          type="date"
                          defaultValue={y.end_date ?? ""}
                          className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingYearId(null)}
                          className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted"
                        >
                          <X className="h-3.5 w-3.5" /> Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busyId === y.id}
                          className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                        >
                          <Check className="h-3.5 w-3.5" /> Save
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div
                      key={y.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground">
                            {y.name}
                          </p>
                          {!y.is_active && (
                            <Badge variant="secondary">Inactive</Badge>
                          )}
                          {y.is_current && (
                            <Badge variant="success">Current</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {y.start_date || "—"} to {y.end_date || "—"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!y.is_current && y.is_active && (
                          <button
                            type="button"
                            disabled={busyId === y.id}
                            onClick={() =>
                              runAction(y.id, () => setCurrentAcademicYearAction(y.id))
                            }
                            className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted disabled:opacity-50"
                          >
                            Set Current
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingYearId(y.id)}
                          title="Edit academic year"
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `act-${y.id}`}
                          onClick={() =>
                            runAction(`act-${y.id}`, () =>
                              toggleAcademicYearActiveAction(
                                y.id,
                                !y.is_active,
                                y.is_current
                              )
                            )
                          }
                          title={y.is_active ? "Deactivate" : "Activate"}
                          className={`rounded-md p-1.5 hover:bg-muted ${
                            y.is_active ? "text-emerald-600" : "text-muted-foreground"
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                )
              )}
            </div>
          </CardContent>
        </Card>

        {/* Semesters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              Semesters
            </CardTitle>
            <CardDescription>
              Manage semesters, dates, status, and student result visibility
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormFeedback state={semState} />
            <form
              action={semFormAction}
              className="space-y-3 rounded-md border border-border bg-muted/30 p-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Academic Year</label>
                  <select
                    name="academicYearId"
                    required
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  >
                    <option value="">Select year...</option>
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Semester Name</label>
                  <input
                    name="name"
                    required
                    placeholder="Semester 1"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Start Date</label>
                  <input
                    name="startDate"
                    type="date"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">End Date</label>
                  <input
                    name="endDate"
                    type="date"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      name="resultsVisible"
                      defaultChecked
                      className="rounded border-input"
                    />
                    Results visible
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <input type="checkbox" name="isCurrent" className="rounded border-input" />
                    Current semester
                  </label>
                </div>
                <SubmitBtn label="Add Semester" />
              </div>
            </form>

            <div className="divide-y divide-border rounded-md border border-border">
              {semesters.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  No semesters configured.
                </p>
              ) : (
                semesters.map((s) => {
                  const year = unwrap(s.academic_years);
                  if (editingSemId === s.id) {
                    return (
                      <form
                        key={s.id}
                        action={async (fd) => {
                          const res = await runAction(s.id, () =>
                            updateSemesterAction(s.id, fd)
                          );
                          if (res?.success) setEditingSemId(null);
                        }}
                        className="space-y-2 bg-muted/20 p-3"
                      >
                        <div className="grid gap-2 sm:grid-cols-2">
                          <select
                            name="academicYearId"
                            defaultValue={s.academic_year_id}
                            required
                            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                          >
                            {academicYears.map((y) => (
                              <option key={y.id} value={y.id}>
                                {y.name}
                              </option>
                            ))}
                          </select>
                          <input
                            name="name"
                            required
                            defaultValue={s.name}
                            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                          />
                          <input
                            name="startDate"
                            type="date"
                            defaultValue={s.start_date ?? ""}
                            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                          />
                          <input
                            name="endDate"
                            type="date"
                            defaultValue={s.end_date ?? ""}
                            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingSemId(null)}
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted"
                          >
                            <X className="h-3.5 w-3.5" /> Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={busyId === s.id}
                            className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                          >
                            <Check className="h-3.5 w-3.5" /> Save
                          </button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground">
                            {s.name}
                          </p>
                          {!s.is_active && (
                            <Badge variant="secondary">Inactive</Badge>
                          )}
                          {s.is_current && (
                            <Badge variant="success">Current</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {year?.name ?? "Unknown Year"} • {s.start_date || "—"} to{" "}
                          {s.end_date || "—"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === `vis-${s.id}`}
                          onClick={() =>
                            runAction(`vis-${s.id}`, () =>
                              toggleSemesterVisibilityAction(
                                s.id,
                                !s.results_visible_to_students
                              )
                            )
                          }
                          title="Toggle student result visibility"
                          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
                        >
                          {s.results_visible_to_students ? (
                            <>
                              <Eye className="h-3.5 w-3.5 text-emerald-600" />
                              <span>Visible</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                              <span>Hidden</span>
                            </>
                          )}
                        </button>

                        {!s.is_current && s.is_active && (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() =>
                              runAction(s.id, () => setCurrentSemesterAction(s.id))
                            }
                            className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
                          >
                            Set Current
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingSemId(s.id)}
                          title="Edit semester"
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `sact-${s.id}`}
                          onClick={() =>
                            runAction(`sact-${s.id}`, () =>
                              toggleSemesterActiveAction(
                                s.id,
                                !s.is_active,
                                s.is_current
                              )
                            )
                          }
                          title={s.is_active ? "Deactivate" : "Activate"}
                          className={`rounded-md p-1.5 hover:bg-muted ${
                            s.is_active ? "text-emerald-600" : "text-muted-foreground"
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. Academic Levels & HNS2 Classes */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Levels */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              Academic Levels
            </CardTitle>
            <CardDescription>
              Manage HNS2 training levels with flexible naming and display order
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormFeedback state={levelState} />
            <form
              action={levelFormAction}
              className="space-y-3 rounded-md border border-border bg-muted/30 p-3"
            >
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium">Level Code</label>
                  <input
                    name="code"
                    required
                    placeholder="HNS2"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">Level Name</label>
                  <input
                    name="name"
                    required
                    placeholder="Level 2 - Hardware & Networking"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Order</label>
                  <input
                    name="sortOrder"
                    type="number"
                    min={0}
                    defaultValue={levels.length + 1}
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <SubmitBtn label="Add Level" />
              </div>
            </form>

            <div className="divide-y divide-border rounded-md border border-border">
              {levels.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  No levels found.
                </p>
              ) : (
                levels.map((lvl) =>
                  editingLevelId === lvl.id ? (
                    <form
                      key={lvl.id}
                      action={async (fd) => {
                        const res = await runAction(lvl.id, () =>
                          updateLevelAction(lvl.id, fd)
                        );
                        if (res?.success) setEditingLevelId(null);
                      }}
                      className="space-y-2 bg-muted/20 p-3"
                    >
                      <div className="grid gap-2 sm:grid-cols-4">
                        <input
                          name="code"
                          required
                          defaultValue={lvl.code}
                          className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                        />
                        <input
                          name="name"
                          required
                          defaultValue={lvl.name}
                          className="rounded-md border border-input bg-background px-2 py-1 text-sm sm:col-span-2"
                        />
                        <input
                          name="sortOrder"
                          type="number"
                          min={0}
                          defaultValue={lvl.sort_order}
                          className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingLevelId(null)}
                          className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted"
                        >
                          <X className="h-3.5 w-3.5" /> Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busyId === lvl.id}
                          className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                        >
                          <Check className="h-3.5 w-3.5" /> Save
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div
                      key={lvl.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {lvl.code}
                          </span>
                          <Badge variant="secondary">Order #{lvl.sort_order}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{lvl.name}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingLevelId(lvl.id)}
                        title="Edit level"
                        className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )
                )
              )}
            </div>
          </CardContent>
        </Card>

        {/* Classes */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <School className="h-4 w-4 text-primary" />
              Classes / Sections
            </CardTitle>
            <CardDescription>
              Assign classes to levels and years, and view enrolled student counts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormFeedback state={classState} />
            <form
              action={classFormAction}
              className="space-y-3 rounded-md border border-border bg-muted/30 p-3"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Class Name</label>
                  <input
                    name="name"
                    required
                    placeholder="HNS2-A"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Level</label>
                  <select
                    name="levelId"
                    required
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  >
                    <option value="">Select level...</option>
                    {levels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Academic Year</label>
                  <select
                    name="academicYearId"
                    required
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  >
                    <option value="">Select year...</option>
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium">
                    Description / Room (Optional)
                  </label>
                  <input
                    name="description"
                    placeholder="Lab 2 - Morning Cohort"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Capacity</label>
                  <input
                    name="capacity"
                    type="number"
                    min={1}
                    placeholder="35"
                    className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <SubmitBtn label="Add Class" />
              </div>
            </form>

            <div className="divide-y divide-border rounded-md border border-border">
              {classes.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  No classes configured.
                </p>
              ) : (
                classes.map((c) => {
                  const lvl = unwrap(c.levels);
                  const year = unwrap(c.academic_years);
                  if (editingClassId === c.id) {
                    return (
                      <form
                        key={c.id}
                        action={async (fd) => {
                          const res = await runAction(c.id, () =>
                            updateClassAction(c.id, fd)
                          );
                          if (res?.success) setEditingClassId(null);
                        }}
                        className="space-y-2 bg-muted/20 p-3"
                      >
                        <div className="grid gap-2 sm:grid-cols-3">
                          <input
                            name="name"
                            required
                            defaultValue={c.name}
                            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                          />
                          <select
                            name="levelId"
                            defaultValue={c.level_id}
                            required
                            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                          >
                            {levels.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.code}
                              </option>
                            ))}
                          </select>
                          <select
                            name="academicYearId"
                            defaultValue={c.academic_year_id}
                            required
                            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                          >
                            {academicYears.map((y) => (
                              <option key={y.id} value={y.id}>
                                {y.name}
                              </option>
                            ))}
                          </select>
                          <input
                            name="description"
                            defaultValue={c.description ?? ""}
                            placeholder="Description / Room"
                            className="rounded-md border border-input bg-background px-2 py-1 text-sm sm:col-span-2"
                          />
                          <input
                            name="capacity"
                            type="number"
                            min={1}
                            defaultValue={c.capacity ?? ""}
                            placeholder="Capacity"
                            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingClassId(null)}
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted"
                          >
                            <X className="h-3.5 w-3.5" /> Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={busyId === c.id}
                            className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                          >
                            <Check className="h-3.5 w-3.5" /> Save
                          </button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground">
                            {c.name}
                          </p>
                          {!c.is_active && (
                            <Badge variant="secondary">Inactive</Badge>
                          )}
                          <Badge variant="default" className="gap-1">
                            <Users className="h-3 w-3" />
                            {c.student_count}
                            {c.capacity ? ` / ${c.capacity}` : ""}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {lvl?.code ?? "—"} • {year?.name ?? "—"}
                          {c.description ? ` • ${c.description}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingClassId(c.id)}
                          title="Edit class"
                          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `cact-${c.id}`}
                          onClick={() =>
                            runAction(`cact-${c.id}`, () =>
                              toggleClassActiveAction(c.id, !c.is_active)
                            )
                          }
                          title={c.is_active ? "Deactivate class" : "Activate class"}
                          className={`rounded-md p-1.5 hover:bg-muted ${
                            c.is_active ? "text-emerald-600" : "text-muted-foreground"
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() =>
                            runAction(c.id, () => deleteClassAction(c.id))
                          }
                          title="Delete unused class"
                          className="rounded-md p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
