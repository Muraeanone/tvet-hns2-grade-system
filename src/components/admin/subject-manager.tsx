"use client";

import { useMemo, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import {
  BookOpen,
  Check,
  Link2,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  createAssignmentAction,
  createSubjectAction,
  deleteAssignmentAction,
  toggleSubjectActiveAction,
  updateAssignmentLecturerAction,
  updateSubjectAction,
} from "@/app/admin/subjects/actions";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormFeedback, type ActionResult } from "@/components/ui/form-feedback";
import type { Level } from "@/types/database";

export interface SubjectAssignmentBadge {
  id: string;
  lecturer_id: string;
  lecturer_name: string;
  lecturer_username: string;
  class_id: string;
  class_name: string;
  semester_id: string;
  semester_name: string;
}

export interface SubjectRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  level_id: string;
  level_code: string;
  semester_id: string | null;
  semester_label: string | null;
  credit_hours: number;
  is_active: boolean;
  assignments: SubjectAssignmentBadge[];
}

export interface AssignmentRow {
  id: string;
  lecturer_id: string;
  lecturer_name: string;
  lecturer_username: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  class_id: string;
  class_name: string;
  semester_id: string;
  semester_label: string;
}

export interface LecturerOption {
  id: string;
  username: string;
  full_name: string;
  is_active: boolean;
}

export interface ClassOption {
  id: string;
  name: string;
  academic_year_name: string;
}

export interface SemesterOption {
  id: string;
  name: string;
  academic_year_name: string;
  is_current: boolean;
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

export function SubjectManager({
  subjects,
  assignments,
  levels,
  semesters,
  classes,
  lecturers,
}: {
  subjects: SubjectRow[];
  assignments: AssignmentRow[];
  levels: Level[];
  semesters: SemesterOption[];
  classes: ClassOption[];
  lecturers: LecturerOption[];
}) {
  const [activeTab, setActiveTab] = useState<"subjects" | "assignments">("subjects");
  const [feedback, setFeedback] = useState<ActionResult | null>(null);
  const [subjState, subjFormAction] = useFormState(createSubjectAction, null);
  const [assignState, assignFormAction] = useFormState(createAssignmentAction, null);

  // Subject filters
  const [search, setSearch] = useState("");
  const [filterLevel, setFilterLevel] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "inactive">("all");

  // Assignment filters
  const [assignSearch, setAssignSearch] = useState("");
  const [assignFilterSem, setAssignFilterSem] = useState("");

  // Modals / inline editing
  const [editingSubject, setEditingSubject] = useState<SubjectRow | null>(null);
  const [editingAssignId, setEditingAssignId] = useState<string | null>(null);
  const [reassignLecturerId, setReassignLecturerId] = useState<string>("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const defaultSem = semesters.find((s) => s.is_current)?.id ?? semesters[0]?.id ?? "";
  const activeLecturers = lecturers.filter((l) => l.is_active);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subjects.filter((s) => {
      if (
        q &&
        !s.code.toLowerCase().includes(q) &&
        !s.name.toLowerCase().includes(q) &&
        !(s.description ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filterLevel && s.level_id !== filterLevel) return false;
      if (filterStatus === "active" && !s.is_active) return false;
      if (filterStatus === "inactive" && s.is_active) return false;
      return true;
    });
  }, [subjects, search, filterLevel, filterStatus]);

  const filteredAssignments = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    return assignments.filter((a) => {
      if (
        q &&
        !a.lecturer_name.toLowerCase().includes(q) &&
        !a.subject_code.toLowerCase().includes(q) &&
        !a.subject_name.toLowerCase().includes(q) &&
        !a.class_name.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (assignFilterSem && a.semester_id !== assignFilterSem) return false;
      return true;
    });
  }, [assignments, assignSearch, assignFilterSem]);

  const activeSubjectsCount = subjects.filter((s) => s.is_active).length;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Subjects
            </CardTitle>
            <BookOpen className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{subjects.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Active Modules
            </CardTitle>
            <BookOpen className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeSubjectsCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Lecturer Assignments
            </CardTitle>
            <Link2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{assignments.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Active Lecturers
            </CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeLecturers.length}</div>
          </CardContent>
        </Card>
      </div>

      <FormFeedback state={feedback} />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("subjects")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "subjects"
              ? "bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Subjects / Modules ({subjects.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("assignments")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "assignments"
              ? "bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Link2 className="h-4 w-4" />
          Lecturer Assignments ({assignments.length})
        </button>
      </div>

      {/* TAB 1: SUBJECTS */}
      {activeTab === "subjects" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Add New Subject / Module</CardTitle>
              <CardDescription>
                Create an HNS2 module with unique code, credit hours, level, and optional semester
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormFeedback state={subjState} />
              <form action={subjFormAction} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Code *</label>
                    <input
                      name="code"
                      required
                      placeholder="HNS206"
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm uppercase"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-xs font-medium">
                      Subject Name *
                    </label>
                    <input
                      name="name"
                      required
                      placeholder="Wireless Networking & Administration"
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Level *</label>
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
                    <label className="mb-1 block text-xs font-medium">
                      Credit Hours *
                    </label>
                    <input
                      name="creditHours"
                      type="number"
                      min={1}
                      max={20}
                      defaultValue={3}
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium">
                      Description (Optional)
                    </label>
                    <input
                      name="description"
                      placeholder="Brief module overview and learning scope"
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      Target Semester (Optional)
                    </label>
                    <select
                      name="semesterId"
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                    >
                      <option value="">All / Any Semester</option>
                      {semesters.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.academic_year_name} — {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end">
                  <SubmitBtn label="Add Subject" />
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Subjects & Assigned Lecturers</CardTitle>
              <CardDescription>
                Search and filter modules, or inspect assigned classes and lecturers
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by code or name..."
                    className="w-full rounded-md border border-input bg-background py-1.5 pl-8 pr-3 text-sm"
                  />
                </div>
                <select
                  value={filterLevel}
                  onChange={(e) => setFilterLevel(e.target.value)}
                  className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                >
                  <option value="">All Levels</option>
                  {levels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.code}
                    </option>
                  ))}
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) =>
                    setFilterStatus(e.target.value as "all" | "active" | "inactive")
                  }
                  className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5">Code</th>
                      <th className="px-3 py-2.5">Module & Details</th>
                      <th className="px-3 py-2.5">Assigned Classes & Lecturers</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredSubjects.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-3 py-8 text-center text-xs text-muted-foreground"
                        >
                          No subjects match your filters.
                        </td>
                      </tr>
                    ) : (
                      filteredSubjects.map((s) => (
                        <tr key={s.id} className="hover:bg-muted/20">
                          <td className="px-3 py-2.5 font-mono text-xs font-semibold">
                            {s.code}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-foreground">{s.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {s.level_code} • {s.credit_hours} credits
                              {s.semester_label ? ` • ${s.semester_label}` : ""}
                            </p>
                            {s.description && (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {s.description}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-xs">
                            {s.assignments.length === 0 ? (
                              <span className="text-muted-foreground">
                                No lecturers assigned
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {s.assignments.map((a) => (
                                  <Badge key={a.id} variant="secondary">
                                    {a.class_name}: {a.lecturer_name}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant={s.is_active ? "success" : "secondary"}>
                              {s.is_active ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingSubject(s)}
                                title="Edit subject"
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={busyId === s.id}
                                onClick={async () => {
                                  const msg = s.is_active
                                    ? `Deactivate subject ${s.code}?`
                                    : `Activate subject ${s.code}?`;
                                  if (!window.confirm(msg)) return;
                                  setBusyId(s.id);
                                  const res = await toggleSubjectActiveAction(
                                    s.id,
                                    !s.is_active
                                  );
                                  setFeedback(res);
                                  setBusyId(null);
                                }}
                                title={s.is_active ? "Deactivate" : "Activate"}
                                className={`rounded-md p-1.5 hover:bg-muted ${
                                  s.is_active
                                    ? "text-emerald-600"
                                    : "text-muted-foreground"
                                }`}
                              >
                                <Power className="h-4 w-4" />
                              </button>
                            </div>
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
      )}

      {/* TAB 2: LECTURER ASSIGNMENTS */}
      {activeTab === "assignments" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Assign Lecturer to Subject & Class</CardTitle>
              <CardDescription>
                Lecturers can only manage grades for the subjects, classes, and semesters assigned here
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormFeedback state={assignState} />
              <form action={assignFormAction} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Lecturer *</label>
                    <select
                      name="lecturerId"
                      required
                      className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                    >
                      <option value="">Select lecturer...</option>
                      {activeLecturers.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.full_name} ({l.username})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Subject *</label>
                    <select
                      name="subjectId"
                      required
                      className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                    >
                      <option value="">Select subject...</option>
                      {subjects
                        .filter((s) => s.is_active)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.code} — {s.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Class *</label>
                    <select
                      name="classId"
                      required
                      className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                    >
                      <option value="">Select class...</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.academic_year_name})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Semester *</label>
                    <select
                      name="semesterId"
                      required
                      defaultValue={defaultSem}
                      className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                    >
                      {semesters.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.academic_year_name} — {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end">
                  <SubmitBtn label="Create Assignment" />
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>All Lecturer Assignments</CardTitle>
              <CardDescription>
                View, reassign, or remove lecturer-subject-class mappings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    value={assignSearch}
                    onChange={(e) => setAssignSearch(e.target.value)}
                    placeholder="Filter by lecturer, subject, or class..."
                    className="w-full rounded-md border border-input bg-background py-1.5 pl-8 pr-3 text-sm"
                  />
                </div>
                <select
                  value={assignFilterSem}
                  onChange={(e) => setAssignFilterSem(e.target.value)}
                  className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                >
                  <option value="">All Semesters</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.academic_year_name} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5">Lecturer</th>
                      <th className="px-3 py-2.5">Subject</th>
                      <th className="px-3 py-2.5">Class</th>
                      <th className="px-3 py-2.5">Semester</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredAssignments.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-3 py-8 text-center text-xs text-muted-foreground"
                        >
                          No assignments found.
                        </td>
                      </tr>
                    ) : (
                      filteredAssignments.map((a) => (
                        <tr key={a.id} className="hover:bg-muted/20">
                          <td className="px-3 py-2.5">
                            {editingAssignId === a.id ? (
                              <select
                                value={reassignLecturerId}
                                onChange={(e) => setReassignLecturerId(e.target.value)}
                                className="rounded-md border border-input bg-background px-2 py-1 text-xs"
                              >
                                {activeLecturers.map((l) => (
                                  <option key={l.id} value={l.id}>
                                    {l.full_name} ({l.username})
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <div>
                                <p className="font-medium">{a.lecturer_name}</p>
                                <p className="font-mono text-xs text-muted-foreground">
                                  {a.lecturer_username}
                                </p>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-xs">
                            <span className="font-mono font-semibold">
                              {a.subject_code}
                            </span>{" "}
                            — {a.subject_name}
                          </td>
                          <td className="px-3 py-2.5 text-xs font-medium">
                            {a.class_name}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-muted-foreground">
                            {a.semester_label}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex justify-end gap-1">
                              {editingAssignId === a.id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const res = await updateAssignmentLecturerAction(
                                        a.id,
                                        reassignLecturerId
                                      );
                                      setFeedback(res);
                                      if (res?.success) setEditingAssignId(null);
                                    }}
                                    className="rounded p-1.5 text-emerald-600 hover:bg-muted"
                                    title="Save reassignment"
                                  >
                                    <Check className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingAssignId(null)}
                                    className="rounded p-1.5 text-muted-foreground hover:bg-muted"
                                    title="Cancel"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingAssignId(a.id);
                                      setReassignLecturerId(a.lecturer_id);
                                    }}
                                    title="Change lecturer"
                                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (
                                        !window.confirm(
                                          `Remove ${a.lecturer_name} from ${a.subject_code} (${a.class_name})?`
                                        )
                                      ) {
                                        return;
                                      }
                                      const res = await deleteAssignmentAction(a.id);
                                      setFeedback(res);
                                    }}
                                    title="Remove assignment"
                                    className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </>
                              )}
                            </div>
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
      )}

      {/* MODAL: EDIT SUBJECT */}
      {editingSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            action={async (fd) => {
              const res = await updateSubjectAction(editingSubject.id, fd);
              setFeedback(res);
              if (res?.success) setEditingSubject(null);
            }}
            className="w-full max-w-lg space-y-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Edit Subject ({editingSubject.code})
              </h3>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="rounded-md p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Code *</label>
                <input
                  name="code"
                  required
                  defaultValue={editingSubject.code}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Credit Hours *</label>
                <input
                  name="creditHours"
                  type="number"
                  min={1}
                  max={20}
                  required
                  defaultValue={editingSubject.credit_hours}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">Name *</label>
                <input
                  name="name"
                  required
                  defaultValue={editingSubject.name}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Level *</label>
                <select
                  name="levelId"
                  required
                  defaultValue={editingSubject.level_id}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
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
                  Target Semester (Optional)
                </label>
                <select
                  name="semesterId"
                  defaultValue={editingSubject.semester_id ?? ""}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">All / Any Semester</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.academic_year_name} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium">Description</label>
                <input
                  name="description"
                  defaultValue={editingSubject.description ?? ""}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="rounded-md border border-border px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
