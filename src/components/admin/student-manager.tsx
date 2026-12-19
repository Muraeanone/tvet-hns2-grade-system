"use client";

import { useMemo, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import * as XLSX from "xlsx";
import {
  ArrowRightLeft,
  Download,
  Eye,
  FileSpreadsheet,
  KeyRound,
  Pencil,
  Power,
  Search,
  Sparkles,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  bulkImportStudentsAction,
  registerStudentAction,
  resetStudentPasswordAction,
  toggleStudentActiveAction,
  transferStudentClassAction,
  updateStudentAction,
  type BulkImportSummary,
} from "@/app/admin/students/actions";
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

export interface StudentEnrollmentInfo {
  id: string;
  semester_id: string;
  semester_name: string;
  academic_year_id: string;
  academic_year_name: string;
  class_id: string;
  class_name: string;
  level_id: string;
  level_code: string;
}

export interface StudentRow {
  id: string;
  username: string;
  full_name: string;
  is_active: boolean;
  must_change_password: boolean;
  phone: string | null;
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  notes: string | null;
  created_at: string;
  enrollments: StudentEnrollmentInfo[];
}

export interface ClassOption {
  id: string;
  name: string;
  level_id: string;
  level_code: string;
  academic_year_id: string;
  academic_year_name: string;
}

export interface SemesterOption {
  id: string;
  name: string;
  academic_year_id: string;
  academic_year_name: string;
  is_current: boolean;
}

interface ParsedBulkRow {
  rowNumber: number;
  studentId: string;
  fullName: string;
  className: string;
  classId: string;
  password: string;
  phone: string;
  error: string | null;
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
  let out = "Hns2!";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function StudentManager({
  students,
  classes,
  semesters,
  academicYears,
  levels,
}: {
  students: StudentRow[];
  classes: ClassOption[];
  semesters: SemesterOption[];
  academicYears: AcademicYear[];
  levels: Level[];
}) {
  const [activeTab, setActiveTab] = useState<"directory" | "register" | "import">(
    "directory"
  );
  const [feedback, setFeedback] = useState<ActionResult | null>(null);
  const [registerState, registerAction] = useFormState(registerStudentAction, null);

  // Filters
  const [search, setSearch] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [filterLevel, setFilterLevel] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "inactive">("all");

  // Registration helpers
  const [genStudentId, setGenStudentId] = useState("");
  const [genPassword, setGenPassword] = useState("");

  // Modals
  const [viewingStudent, setViewingStudent] = useState<StudentRow | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentRow | null>(null);
  const [transferStudent, setTransferStudent] = useState<StudentRow | null>(null);
  const [resetStudent, setResetStudent] = useState<StudentRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Bulk import state
  const defaultSem = semesters.find((s) => s.is_current)?.id ?? semesters[0]?.id ?? "";
  const [importSemesterId, setImportSemesterId] = useState(defaultSem);
  const [importDefaultClassId, setImportDefaultClassId] = useState(classes[0]?.id ?? "");
  const [parsedRows, setParsedRows] = useState<ParsedBulkRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<BulkImportSummary | null>(null);

  const existingIdsSet = useMemo(
    () => new Set(students.map((s) => s.username.toUpperCase())),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (
        q &&
        !s.full_name.toLowerCase().includes(q) &&
        !s.username.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (filterStatus === "active" && !s.is_active) return false;
      if (filterStatus === "inactive" && s.is_active) return false;

      if (filterYear || filterLevel || filterClass) {
        const matchesEnrollment = s.enrollments.some((e) => {
          if (filterYear && e.academic_year_id !== filterYear) return false;
          if (filterLevel && e.level_id !== filterLevel) return false;
          if (filterClass && e.class_id !== filterClass) return false;
          return true;
        });
        if (!matchesEnrollment) return false;
      }
      return true;
    });
  }, [students, search, filterYear, filterLevel, filterClass, filterStatus]);

  function handleAutoGenerateId() {
    const year = new Date().getFullYear();
    let seq = students.length + 1;
    let candidate = `HNS2-${year}-${String(seq).padStart(3, "0")}`;
    while (existingIdsSet.has(candidate)) {
      seq += 1;
      candidate = `HNS2-${year}-${String(seq).padStart(3, "0")}`;
    }
    setGenStudentId(candidate);
  }

  function downloadSampleTemplate() {
    const sampleClass = classes[0]?.name ?? "HNS2-A";
    const csv = [
      "student_id,full_name,class_name,password,phone",
      `HNS2-2026-001,Abebe Bikila,${sampleClass},TempPass123!,+251911000001`,
      `HNS2-2026-002,Sara Tadesse,${sampleClass},TempPass123!,+251911000002`,
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hns2_students_template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportSummary(null);

    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
      defval: "",
    });

    const classByName = new Map(
      classes.map((c) => [c.name.trim().toLowerCase(), c])
    );
    const seenInFile = new Set<string>();

    const validated: ParsedBulkRow[] = rawJson.map((raw, idx) => {
      const rowNumber = idx + 2;
      const studentId = String(
        raw.student_id ?? raw.studentId ?? raw.username ?? raw["Student ID"] ?? ""
      )
        .trim()
        .toUpperCase();
      const fullName = String(
        raw.full_name ?? raw.fullName ?? raw["Full Name"] ?? ""
      ).trim();
      const className = String(
        raw.class_name ?? raw.className ?? raw.class ?? raw["Class"] ?? ""
      ).trim();
      const password = String(
        raw.password ?? raw.Password ?? generateTempPassword()
      ).trim();
      const phone = String(raw.phone ?? raw.Phone ?? "").trim();

      let matchedClass = classByName.get(className.toLowerCase());
      if (!matchedClass && !className && importDefaultClassId) {
        matchedClass = classes.find((c) => c.id === importDefaultClassId);
      }

      let error: string | null = null;
      if (!studentId || studentId.length < 3) {
        error = "Missing or invalid student_id.";
      } else if (!fullName || fullName.length < 2) {
        error = "Missing full_name.";
      } else if (!password || password.length < 8) {
        error = "Password must be at least 8 characters.";
      } else if (!matchedClass) {
        error = `Class "${className}" not found.`;
      } else if (existingIdsSet.has(studentId)) {
        error = "Duplicate: Student ID already registered.";
      } else if (seenInFile.has(studentId)) {
        error = "Duplicate Student ID inside file.";
      }

      if (studentId) seenInFile.add(studentId);

      return {
        rowNumber,
        studentId,
        fullName,
        className: matchedClass?.name ?? className,
        classId: matchedClass?.id ?? "",
        password,
        phone,
        error,
      };
    });

    setParsedRows(validated);
  }

  async function executeBulkImport() {
    if (!importSemesterId) {
      setFeedback({ success: false, message: "Select a target semester first." });
      return;
    }
    const validRows = parsedRows.filter((r) => !r.error);
    if (validRows.length === 0) {
      setFeedback({ success: false, message: "No valid rows to import." });
      return;
    }

    setImporting(true);
    const summary = await bulkImportStudentsAction(
      validRows.map((r) => ({
        rowNumber: r.rowNumber,
        studentId: r.studentId,
        fullName: r.fullName,
        password: r.password,
        classId: r.classId,
        semesterId: importSemesterId,
        phone: r.phone || undefined,
      }))
    );
    setImportSummary(summary);
    setImporting(false);
    if (summary.created > 0) {
      setParsedRows([]);
    }
  }

  return (
    <div className="space-y-6">
      <FormFeedback state={feedback} />

      {/* Mode Switch Tabs */}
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
          Student Directory ({students.length})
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
          Register Student
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("import")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "import"
              ? "bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          Bulk Import (Excel / CSV)
        </button>
      </div>

      {/* TAB 1: STUDENT DIRECTORY */}
      {activeTab === "directory" && (
        <Card>
          <CardHeader>
            <CardTitle>Registered Students</CardTitle>
            <CardDescription>
              Search, filter, view profiles, transfer classes, or manage student accounts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Search & Filters */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by student name or ID..."
                  className="w-full rounded-md border border-input bg-background py-1.5 pl-8 pr-3 text-sm"
                />
              </div>

              <select
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
              >
                <option value="">All Academic Years</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </select>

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

              <div className="flex gap-2">
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
                >
                  <option value="">All Classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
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
                  <option value="all">All</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            {/* Students Table */}
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">Student ID</th>
                    <th className="px-3 py-2.5">Full Name</th>
                    <th className="px-3 py-2.5">Class & Level</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-8 text-center text-xs text-muted-foreground"
                      >
                        No students match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const latestEnroll = s.enrollments[0];
                      return (
                        <tr key={s.id} className="hover:bg-muted/20">
                          <td className="px-3 py-2.5 font-mono text-xs font-semibold">
                            {s.username}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-foreground">
                              {s.full_name}
                            </p>
                            {s.phone && (
                              <p className="text-xs text-muted-foreground">
                                {s.phone}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-xs">
                            {latestEnroll ? (
                              <span>
                                {latestEnroll.class_name} ({latestEnroll.level_code}) •{" "}
                                <span className="text-muted-foreground">
                                  {latestEnroll.academic_year_name}
                                </span>
                              </span>
                            ) : (
                              <span className="text-muted-foreground">Unassigned</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              <Badge variant={s.is_active ? "success" : "secondary"}>
                                {s.is_active ? "Active" : "Inactive"}
                              </Badge>
                              {s.must_change_password && (
                                <Badge variant="warning">Temp Password</Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setViewingStudent(s)}
                                title="View profile"
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingStudent(s)}
                                title="Edit student"
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setTransferStudent(s)}
                                title="Transfer class"
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <ArrowRightLeft className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setResetStudent(s)}
                                title="Reset password"
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <KeyRound className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={busyId === s.id}
                                onClick={async () => {
                                  setBusyId(s.id);
                                  const res = await toggleStudentActiveAction(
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
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: REGISTER INDIVIDUAL STUDENT */}
      {activeTab === "register" && (
        <Card>
          <CardHeader>
            <CardTitle>Register New Student</CardTitle>
            <CardDescription>
              Create an individual student login account and assign them to an HNS2 class
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormFeedback state={registerState} />

            <form action={registerAction} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium">
                      Student ID / Username *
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
                    name="studentId"
                    required
                    value={genStudentId}
                    onChange={(e) => setGenStudentId(e.target.value)}
                    placeholder="HNS2-2026-001"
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
                    placeholder="Abebe Bikila"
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
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono"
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
                    Address (Optional)
                  </label>
                  <input
                    name="address"
                    placeholder="Sub-city, Woreda, Addis Ababa"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Emergency Contact Name (Optional)
                  </label>
                  <input
                    name="emergencyContactName"
                    placeholder="Parent / Guardian full name"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Emergency Contact Phone (Optional)
                  </label>
                  <input
                    name="emergencyContactPhone"
                    placeholder="+251..."
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Assigned Class *
                  </label>
                  <select
                    name="classId"
                    required
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">Select class...</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.level_code} • {c.academic_year_name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Enrollment Semester *
                  </label>
                  <select
                    name="semesterId"
                    required
                    defaultValue={defaultSem}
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
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Notes (Optional)
                </label>
                <input
                  name="notes"
                  placeholder="Optional enrollment remarks"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end">
                <SubmitBtn label="Register Student" />
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: BULK EXCEL / CSV IMPORT */}
      {activeTab === "import" && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Bulk Student Import (Excel / CSV)</CardTitle>
                <CardDescription>
                  Upload .xlsx or .csv files, preview validation, and register students in batch
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={downloadSampleTemplate}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                <Download className="h-3.5 w-3.5" />
                Download Sample Template
              </button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Target Semester *
                </label>
                <select
                  value={importSemesterId}
                  onChange={(e) => setImportSemesterId(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                >
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.academic_year_name} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Fallback Class (if omitted in file)
                </label>
                <select
                  value={importDefaultClassId}
                  onChange={(e) => setImportDefaultClassId(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                >
                  <option value="">None (require class_name column)</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.academic_year_name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Upload File (.xlsx, .csv)
                </label>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileUpload}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            {importSummary && (
              <div className="rounded-md border border-border bg-muted/30 p-4 text-sm">
                <p className="font-semibold text-foreground">
                  Import Complete: {importSummary.created} created,{" "}
                  {importSummary.failed.length} failed.
                </p>
                {importSummary.failed.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-destructive">
                    {importSummary.failed.map((f, i) => (
                      <li key={i}>
                        Row {f.rowNumber} ({f.studentId}): {f.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {parsedRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    Previewing {parsedRows.length} rows:{" "}
                    <span className="font-semibold text-emerald-700">
                      {parsedRows.filter((r) => !r.error).length} valid
                    </span>
                    ,{" "}
                    <span className="font-semibold text-destructive">
                      {parsedRows.filter((r) => r.error).length} invalid
                    </span>
                  </p>
                  <button
                    type="button"
                    disabled={
                      importing || parsedRows.filter((r) => !r.error).length === 0
                    }
                    onClick={executeBulkImport}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {importing
                      ? "Importing..."
                      : `Import ${parsedRows.filter((r) => !r.error).length} Valid Students`}
                  </button>
                </div>

                <div className="max-h-80 overflow-auto rounded-md border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted/40 uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Row</th>
                        <th className="px-3 py-2">Student ID</th>
                        <th className="px-3 py-2">Full Name</th>
                        <th className="px-3 py-2">Class</th>
                        <th className="px-3 py-2">Validation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {parsedRows.map((r) => (
                        <tr key={r.rowNumber}>
                          <td className="px-3 py-2">{r.rowNumber}</td>
                          <td className="px-3 py-2 font-mono">{r.studentId || "—"}</td>
                          <td className="px-3 py-2">{r.fullName || "—"}</td>
                          <td className="px-3 py-2">{r.className || "—"}</td>
                          <td className="px-3 py-2">
                            {r.error ? (
                              <span className="text-destructive">{r.error}</span>
                            ) : (
                              <Badge variant="success">Ready</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* MODAL: VIEW STUDENT PROFILE */}
      {viewingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-lg border border-border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">Student Profile</h3>
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                className="rounded-md p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2 rounded-md bg-muted/30 p-3">
                <div>
                  <p className="text-xs text-muted-foreground">Student ID</p>
                  <p className="font-mono font-semibold">{viewingStudent.username}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Account Status</p>
                  <Badge variant={viewingStudent.is_active ? "success" : "secondary"}>
                    {viewingStudent.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Full Name</p>
                  <p className="font-medium">{viewingStudent.full_name}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Phone</p>
                  <p>{viewingStudent.phone || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Address</p>
                  <p>{viewingStudent.address || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Emergency Contact</p>
                  <p>{viewingStudent.emergency_contact_name || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Emergency Phone</p>
                  <p>{viewingStudent.emergency_contact_phone || "—"}</p>
                </div>
              </div>
              {viewingStudent.notes && (
                <div>
                  <p className="text-xs text-muted-foreground">Notes</p>
                  <p className="text-sm">{viewingStudent.notes}</p>
                </div>
              )}
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase text-muted-foreground">
                  Enrollment History
                </p>
                {viewingStudent.enrollments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No enrollments yet.</p>
                ) : (
                  <ul className="divide-y divide-border rounded-md border border-border">
                    {viewingStudent.enrollments.map((e) => (
                      <li key={e.id} className="px-3 py-2 text-xs">
                        <span className="font-semibold">{e.class_name}</span> ({e.level_code}) •{" "}
                        {e.academic_year_name} — {e.semester_name}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT STUDENT */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            action={async (fd) => {
              const res = await updateStudentAction(editingStudent.id, fd);
              setFeedback(res);
              if (res?.success) setEditingStudent(null);
            }}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Edit Student ({editingStudent.username})</h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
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
                defaultValue={editingStudent.full_name}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone</label>
              <input
                name="phone"
                defaultValue={editingStudent.phone ?? ""}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Address</label>
              <input name="address" defaultValue={editingStudent.address ?? ""} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Emergency Contact Name</label>
                <input name="emergencyContactName" defaultValue={editingStudent.emergency_contact_name ?? ""} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Emergency Contact Phone</label>
                <input name="emergencyContactPhone" defaultValue={editingStudent.emergency_contact_phone ?? ""} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Notes</label>
              <input
                name="notes"
                defaultValue={editingStudent.notes ?? ""}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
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

      {/* MODAL: TRANSFER CLASS */}
      {transferStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            action={async (fd) => {
              const res = await transferStudentClassAction(fd);
              setFeedback(res);
              if (res?.success) setTransferStudent(null);
            }}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <input type="hidden" name="studentId" value={transferStudent.id} />
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Transfer Class — {transferStudent.full_name}
              </h3>
              <button
                type="button"
                onClick={() => setTransferStudent(null)}
                className="rounded-md p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Semester</label>
              <select
                name="semesterId"
                required
                defaultValue={transferStudent.enrollments[0]?.semester_id ?? defaultSem}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.academic_year_name} — {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">New Class</label>
              <select
                name="classId"
                required
                defaultValue={transferStudent.enrollments[0]?.class_id ?? ""}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.level_code} • {c.academic_year_name})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferStudent(null)}
                className="rounded-md border border-border px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground"
              >
                Transfer Student
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: RESET TEMPORARY PASSWORD */}
      {resetStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            action={async (fd) => {
              const res = await resetStudentPasswordAction(fd);
              setFeedback(res);
              if (res?.success) setResetStudent(null);
            }}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-card p-6 shadow-lg"
          >
            <input type="hidden" name="studentId" value={resetStudent.id} />
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                Reset Password — {resetStudent.username}
              </h3>
              <button
                type="button"
                onClick={() => setResetStudent(null)}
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
                onClick={() => setResetStudent(null)}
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
