"use client";

import { useMemo, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import {
  BookOpen,
  Eye,
  KeyRound,
  Link2,
  Pencil,
  Power,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  assignLecturerSubjectClassAction,
  registerLecturerAction,
  removeLecturerAssignmentAction,
  resetLecturerPasswordAction,
  toggleLecturerActiveAction,
  updateLecturerAction,
} from "@/app/admin/users/actions";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormFeedback, type ActionResult } from "@/components/ui/form-feedback";

export interface LecturerAssignmentInfo {
  id: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  class_id: string;
  class_name: string;
  semester_id: string;
  semester_name: string;
  academic_year_name: string;
}

export interface LecturerRow {
  id: string;
  username: string;
  full_name: string;
  is_active: boolean;
  must_change_password: boolean;
  contact_email: string | null;
  phone: string | null;
  specialization: string | null;
  qualification: string | null;
  address: string | null;
  office_room: string | null;
  employment_type: string | null;
  notes: string | null;
  created_at: string;
  assignments: LecturerAssignmentInfo[];
}

export interface SubjectOption {
  id: string;
  code: string;
  name: string;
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
      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
    >
      <UserPlus className="h-3.5 w-3.5" />
      {pending ? "Saving..." : label}
    </button>
  );
}

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let out = "Lec2!";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function LecturerManager({
  lecturers,
  subjects,
  classes,
  semesters,
}: {
  lecturers: LecturerRow[];
  subjects: SubjectOption[];
  classes: ClassOption[];
  semesters: SemesterOption[];
}) {
  const [activeTab, setActiveTab] = useState<"directory" | "register">("directory");
  const [feedback, setFeedback] = useState<ActionResult | null>(null);
  const [registerState, registerAction] = useFormState(registerLecturerAction, null);

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "inactive">("all");
  const [filterAssigned, setFilterAssigned] = useState<"all" | "assigned" | "unassigned">("all");

  const [genLecturerId, setGenLecturerId] = useState("");
  const [genPassword, setGenPassword] = useState("");

  const [viewingLecturer, setViewingLecturer] = useState<LecturerRow | null>(null);
  const [editingLecturer, setEditingLecturer] = useState<LecturerRow | null>(null);
  const [assigningLecturer, setAssigningLecturer] = useState<LecturerRow | null>(null);
  const [resetLecturer, setResetLecturer] = useState<LecturerRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const existingIdsSet = useMemo(
    () => new Set(lecturers.map((l) => l.username.toUpperCase())),
    [lecturers]
  );

  const defaultSem = semesters.find((s) => s.is_current)?.id ?? semesters[0]?.id ?? "";

  const filteredLecturers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lecturers.filter((l) => {
      if (
        q &&
        !l.full_name.toLowerCase().includes(q) &&
        !l.username.toLowerCase().includes(q) &&
        !(l.contact_email ?? "").toLowerCase().includes(q) &&
        !(l.specialization ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filterStatus === "active" && !l.is_active) return false;
      if (filterStatus === "inactive" && l.is_active) return false;
      if (filterAssigned === "assigned" && l.assignments.length === 0) return false;
      if (filterAssigned === "unassigned" && l.assignments.length > 0) return false;
      return true;
    });
  }, [lecturers, search, filterStatus, filterAssigned]);

  function handleAutoGenerateId() {
    const year = new Date().getFullYear();
    let seq = lecturers.length + 1;
    let candidate = `LEC-${year}-${String(seq).padStart(3, "0")}`;
    while (existingIdsSet.has(candidate)) {
      seq += 1;
      candidate = `LEC-${year}-${String(seq).padStart(3, "0")}`;
    }
    setGenLecturerId(candidate);
  }

  const totalAssignments = lecturers.reduce((sum, l) => sum + l.assignments.length, 0);
  const activeCount = lecturers.filter((l) => l.is_active).length;
  const unassignedCount = lecturers.filter((l) => l.assignments.length === 0).length;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Lecturers
            </CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{lecturers.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Active Accounts
            </CardTitle>
            <UserCheck className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Active Assignments
            </CardTitle>
            <BookOpen className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalAssignments}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Unassigned Lecturers
            </CardTitle>
            <Link2 className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{unassignedCount}</div>
          </CardContent>
        </Card>
      </div>

      <FormFeedback state={feedback} />

      {/* Mode Switch */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("directory")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "directory"
              ? "bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Users className="h-4 w-4" />
          Lecturer Directory ({lecturers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("register")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "register"
              ? "bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <UserPlus className="h-4 w-4" />
          Register Lecturer
        </button>
      </div>

      {/* DIRECTORY TAB */}
      {activeTab === "directory" && (
        <Card>
          <CardHeader>
            <CardTitle>Registered Lecturers</CardTitle>
            <CardDescription>
              Search, filter, view profiles, manage assignments, or reset lecturer credentials
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, ID, email, or specialization..."
                  className="w-full rounded-md border border-input bg-background py-1.5 pl-8 pr-3 text-sm"
                />
              </div>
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
              <select
                value={filterAssigned}
                onChange={(e) =>
                  setFilterAssigned(e.target.value as "all" | "assigned" | "unassigned")
                }
                className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
              >
                <option value="all">All Assignments</option>
                <option value="assigned">Has Assignments</option>
                <option value="unassigned">Unassigned</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">Lecturer ID</th>
                    <th className="px-3 py-2.5">Name & Contact</th>
                    <th className="px-3 py-2.5">Assigned Modules & Classes</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredLecturers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-8 text-center text-xs text-muted-foreground"
                      >
                        No lecturers match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredLecturers.map((l) => (
                      <tr key={l.id} className="hover:bg-muted/20">
                        <td className="px-3 py-2.5 font-mono text-xs font-semibold">
                          {l.username}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-foreground">{l.full_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {[l.contact_email, l.phone, l.specialization]
                              .filter(Boolean)
                              .join(" • ") || "No contact info"}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                          {l.assignments.length === 0 ? (
                            <span className="text-muted-foreground">Unassigned</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {l.assignments.slice(0, 3).map((a) => (
                                <Badge key={a.id} variant="secondary">
                                  {a.subject_code} ({a.class_name})
                                </Badge>
                              ))}
                              {l.assignments.length > 3 && (
                                <Badge variant="default">
                                  +{l.assignments.length - 3} more
                                </Badge>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            <Badge variant={l.is_active ? "success" : "secondary"}>
                              {l.is_active ? "Active" : "Inactive"}
                            </Badge>
                            {l.must_change_password && (
                              <Badge variant="warning">Temp Password</Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingLecturer(l)}
                              title="View profile & assignments"
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setAssigningLecturer(l)}
                              title="Assign subject & class"
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <Link2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingLecturer(l)}
                              title="Edit lecturer"
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setResetLecturer(l)}
                              title="Reset password"
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <KeyRound className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={busyId === l.id}
                              onClick={async () => {
                                const msg = l.is_active
                                  ? `Deactivate lecturer ${l.full_name}? They will no longer be able to log in.`
                                  : `Reactivate lecturer ${l.full_name}?`;
                                if (!window.confirm(msg)) return;
                                setBusyId(l.id);
                                const res = await toggleLecturerActiveAction(
                                  l.id,
                                  !l.is_active
                                );
                                setFeedback(res);
                                setBusyId(null);
                              }}
                              title={l.is_active ? "Deactivate" : "Activate"}
                              className={`rounded-md p-1.5 hover:bg-muted ${
                                l.is_active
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
      )}

      {/* REGISTER TAB */}
      {activeTab === "register" && (
        <Card>
          <CardHeader>
            <CardTitle>Register New Lecturer</CardTitle>
            <CardDescription>
              Create a secure lecturer account and optionally assign an initial module and class
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormFeedback state={registerState} />

            <form action={registerAction} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium">
                      Lecturer ID / Username *
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoGenerateId}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <Sparkles className="h-3 w-3" /> Auto-generate
                    </button>
                  </div>
                  <input
                    name="lecturerId"
                    required
                    value={genLecturerId}
                    onChange={(e) => setGenLecturerId(e.target.value)}
                    placeholder="LEC-2026-001"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Full Name *
                  </label>
                  <input
                    name="fullName"
                    required
                    placeholder="Eng. Dawit Tesfaye"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium">
                      Initial Temporary Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => setGenPassword(generateTempPassword())}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <Sparkles className="h-3 w-3" /> Generate
                    </button>
                  </div>
                  <input
                    name="password"
                    required
                    minLength={8}
                    value={genPassword}
                    onChange={(e) => setGenPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Email Address (Optional)
                  </label>
                  <input
                    name="contactEmail"
                    type="email"
                    placeholder="dawit@tvet.edu"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Phone Number (Optional)
                  </label>
                  <input
                    name="phone"
                    placeholder="+251..."
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Specialization (Optional)
                  </label>
                  <input
                    name="specialization"
                    placeholder="Networking & Cisco Routing"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Qualification (Optional)
                  </label>
                  <input
                    name="qualification"
                    placeholder="BSc / MSc / TVET Level A"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Office / Room (Optional)
                  </label>
                  <input
                    name="officeRoom"
                    placeholder="MEG-PG / Lab-02"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Employment Type (Optional)
                  </label>
                  <select
                    name="employmentType"
                    defaultValue=""
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select type...</option>
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Extension">Extension</option>
                    <option value="Contract">Contract</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Address (Optional)
                  </label>
                  <input
                    name="address"
                    placeholder="Sub-city, Woreda, Addis Ababa"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-md border border-border bg-muted/20 p-3">
                <p className="mb-2 text-xs font-semibold text-foreground">
                  Optional Initial Subject & Class Assignment
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    name="subjectId"
                    className="rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                  >
                    <option value="">No subject selected</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    name="classId"
                    className="rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                  >
                    <option value="">No class selected</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.academic_year_name})
                      </option>
                    ))}
                  </select>
                  <select
                    name="semesterId"
                    defaultValue={defaultSem}
                    className="rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                  >
                    <option value="">Select semester...</option>
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.academic_year_name} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Notes (Optional)
                </label>
                <input
                  name="notes"
                  placeholder="Optional staff notes"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end">
                <SubmitBtn label="Register Lecturer" />
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* MODAL: VIEW LECTURER PROFILE & ASSIGNMENTS */}
      {viewingLecturer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg border border-border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">Lecturer Profile</h3>
              <button
                type="button"
                onClick={() => setViewingLecturer(null)}
                className="rounded-md p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-md bg-muted/30 p-3">
                <div>
                  <p className="text-xs text-muted-foreground">Lecturer ID</p>
                  <p className="font-mono font-semibold">{viewingLecturer.username}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <Badge variant={viewingLecturer.is_active ? "success" : "secondary"}>
                    {viewingLecturer.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Full Name</p>
                  <p className="font-medium">{viewingLecturer.full_name}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Specialization</p>
                  <p>{viewingLecturer.specialization || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p>{viewingLecturer.contact_email || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Phone</p>
                  <p>{viewingLecturer.phone || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Qualification</p>
                  <p>{viewingLecturer.qualification || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Office / Room</p>
                  <p>{viewingLecturer.office_room || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Employment Type</p>
                  <p>{viewingLecturer.employment_type || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Address</p>
                  <p>{viewingLecturer.address || "—"}</p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase text-muted-foreground">
                  Assigned Subjects & Classes ({viewingLecturer.assignments.length})
                </p>
                {viewingLecturer.assignments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No subjects or classes assigned yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-md border border-border">
                    {viewingLecturer.assignments.map((a) => (
                      <li
                        key={a.id}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <span>
                          <span className="font-semibold">{a.subject_code}</span> —{" "}
                          {a.subject_name} ({a.class_name} • {a.semester_name})
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm("Remove this assignment?")) return;
                            const res = await removeLecturerAssignmentAction(a.id);
                            setFeedback(res);
                            if (res?.success) setViewingLecturer(null);
                          }}
                          className="rounded p-1 text-destructive hover:bg-destructive/10"
                          title="Remove assignment"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT LECTURER */}
      {editingLecturer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            action={async (fd) => {
              const res = await updateLecturerAction(editingLecturer.id, fd);
              setFeedback(res);
              if (res?.success) setEditingLecturer(null);
            }}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Edit Lecturer ({editingLecturer.username})
              </h3>
              <button
                type="button"
                onClick={() => setEditingLecturer(null)}
                className="rounded-md p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name *</label>
              <input
                name="fullName"
                required
                defaultValue={editingLecturer.full_name}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <input
                name="contactEmail"
                type="email"
                defaultValue={editingLecturer.contact_email ?? ""}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone</label>
              <input
                name="phone"
                defaultValue={editingLecturer.phone ?? ""}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Specialization</label>
              <input
                name="specialization"
                defaultValue={editingLecturer.specialization ?? ""}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Qualification</label>
                <input name="qualification" defaultValue={editingLecturer.qualification ?? ""} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Office / Room</label>
                <input name="officeRoom" defaultValue={editingLecturer.office_room ?? ""} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Employment Type</label>
                <select name="employmentType" defaultValue={editingLecturer.employment_type ?? ""} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="">Select type...</option>
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Extension">Extension</option>
                  <option value="Contract">Contract</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Address</label>
                <input name="address" defaultValue={editingLecturer.address ?? ""} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Notes</label>
              <input
                name="notes"
                defaultValue={editingLecturer.notes ?? ""}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingLecturer(null)}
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

      {/* MODAL: ASSIGN LECTURER TO SUBJECT & CLASS */}
      {assigningLecturer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            action={async (fd) => {
              const res = await assignLecturerSubjectClassAction(fd);
              setFeedback(res);
              if (res?.success) setAssigningLecturer(null);
            }}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <input type="hidden" name="lecturerId" value={assigningLecturer.id} />
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Assign {assigningLecturer.full_name}
              </h3>
              <button
                type="button"
                onClick={() => setAssigningLecturer(null)}
                className="rounded-md p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Subject / Module *</label>
              <select
                name="subjectId"
                required
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Select subject...</option>
                {subjects.map((s) => (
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
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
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
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.academic_year_name} — {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssigningLecturer(null)}
                className="rounded-md border border-border px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground"
              >
                Assign Lecturer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: RESET PASSWORD */}
      {resetLecturer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            action={async (fd) => {
              const res = await resetLecturerPasswordAction(fd);
              setFeedback(res);
              if (res?.success) setResetLecturer(null);
            }}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <input type="hidden" name="lecturerId" value={resetLecturer.id} />
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Reset Password — {resetLecturer.username}
              </h3>
              <button
                type="button"
                onClick={() => setResetLecturer(null)}
                className="rounded-md p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                New Temporary Password (min 8 chars)
              </label>
              <input
                name="newPassword"
                required
                minLength={8}
                defaultValue={generateTempPassword()}
                className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetLecturer(null)}
                className="rounded-md border border-border px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground"
              >
                Reset Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
