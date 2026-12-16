"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Pencil,
  Save,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import {
  deleteDraftResultAction,
  saveResultsBatchAction,
} from "@/app/lecturer/upload/actions";
import {
  findDuplicateStudentIds,
  validateMarkEntry,
} from "@/lib/results/validation";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormFeedback, type ActionResult } from "@/components/ui/form-feedback";
import type { AssessmentConfig, ResultStatus } from "@/types/database";

export interface ScopedAssignment {
  id: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  class_id: string;
  class_name: string;
  level_id: string;
  semester_id: string;
  semester_name: string;
  academic_year_id: string;
  academic_year_name: string;
}

export interface ScopedStudent {
  student_id: string;
  username: string;
  full_name: string;
  class_id: string;
  semester_id: string;
}

export interface ScopedAssessment extends AssessmentConfig {
  semester_id: string;
  level_id: string;
}

export interface ExistingResultRow {
  id: string;
  student_id: string;
  student_username: string;
  student_name: string;
  subject_id: string;
  subject_code: string;
  class_id: string;
  class_name: string;
  semester_id: string;
  semester_label: string;
  assessment_config_id: string;
  assessment_title: string;
  assessment_type: string;
  max_marks: number;
  marks_obtained: number;
  status: ResultStatus;
  remarks: string | null;
  review_notes?: string | null;
  updated_at: string;
}

interface ParsedUploadRow {
  rowNumber: number;
  studentId: string;
  matchedStudentUuid: string | null;
  studentName: string;
  marksObtained: number;
  remarks: string;
  error: string | null;
}

const STATUS_BADGE: Record<
  ResultStatus,
  "secondary" | "warning" | "default" | "success" | "destructive"
> = {
  draft: "secondary",
  submitted: "warning",
  approved: "default",
  published: "success",
  rejected: "destructive",
};

export function ResultUploadManager({
  assignments,
  students,
  assessments,
  results,
  lecturerDirectPublish,
  initialSelection,
}: {
  assignments: ScopedAssignment[];
  students: ScopedStudent[];
  assessments: ScopedAssessment[];
  results: ExistingResultRow[];
  lecturerDirectPublish: boolean;
  initialSelection?: {
    subjectId?: string;
    classId?: string;
    semesterId?: string;
  };
}) {
  const [activeTab, setActiveTab] = useState<"manual" | "import" | "history">(
    "manual"
  );
  const [feedback, setFeedback] = useState<ActionResult | null>(null);
  const [saving, setSaving] = useState(false);

  const initialAssign =
    assignments.find(
      (a) =>
        (!initialSelection?.subjectId ||
          a.subject_id === initialSelection.subjectId) &&
        (!initialSelection?.classId || a.class_id === initialSelection.classId) &&
        (!initialSelection?.semesterId ||
          a.semester_id === initialSelection.semesterId)
    ) ?? assignments[0];

  const [selectedAssignmentId, setSelectedAssignmentId] = useState(
    initialAssign?.id ?? ""
  );

  const selectedAssignment =
    assignments.find((a) => a.id === selectedAssignmentId) ?? null;

  const availableAssessments = useMemo(() => {
    if (!selectedAssignment) return [];
    return assessments
      .filter(
        (a) =>
          a.semester_id === selectedAssignment.semester_id &&
          a.level_id === selectedAssignment.level_id &&
          a.is_active !== false
      )
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }, [assessments, selectedAssignment]);

  const [selectedAssessmentId, setSelectedAssessmentId] = useState(
    availableAssessments[0]?.id ?? ""
  );

  useEffect(() => {
    if (
      availableAssessments.length > 0 &&
      !availableAssessments.some((a) => a.id === selectedAssessmentId)
    ) {
      setSelectedAssessmentId(availableAssessments[0].id);
    }
  }, [availableAssessments, selectedAssessmentId]);

  const selectedAssessment =
    availableAssessments.find((a) => a.id === selectedAssessmentId) ?? null;

  const classStudents = useMemo(() => {
    if (!selectedAssignment) return [];
    return students
      .filter(
        (s) =>
          s.class_id === selectedAssignment.class_id &&
          s.semester_id === selectedAssignment.semester_id
      )
      .sort((a, b) => a.username.localeCompare(b.username));
  }, [students, selectedAssignment]);

  // Existing results keyed by student_id for current selection
  const existingMap = useMemo(() => {
    const map = new Map<string, ExistingResultRow>();
    if (!selectedAssignment || !selectedAssessment) return map;
    for (const r of results) {
      if (
        r.subject_id === selectedAssignment.subject_id &&
        r.class_id === selectedAssignment.class_id &&
        r.semester_id === selectedAssignment.semester_id &&
        r.assessment_config_id === selectedAssessment.id
      ) {
        map.set(r.student_id, r);
      }
    }
    return map;
  }, [results, selectedAssignment, selectedAssessment]);

  const [marksDraft, setMarksDraft] = useState<Record<string, string>>({});
  const [remarksDraft, setRemarksDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    const nextMarks: Record<string, string> = {};
    const nextRemarks: Record<string, string> = {};
    for (const stu of classStudents) {
      const existing = existingMap.get(stu.student_id);
      if (existing) {
        nextMarks[stu.student_id] = String(existing.marks_obtained);
        nextRemarks[stu.student_id] = existing.remarks ?? "";
      }
    }
    setMarksDraft(nextMarks);
    setRemarksDraft(nextRemarks);
  }, [classStudents, existingMap]);

  // Bulk Upload State
  const [parsedUpload, setParsedUpload] = useState<ParsedUploadRow[]>([]);

  // History Filters
  const [histSubject, setHistSubject] = useState("");
  const [histClass, setHistClass] = useState("");
  const [histStatus, setHistStatus] = useState("");

  const filteredHistory = useMemo(() => {
    return results.filter((r) => {
      if (histSubject && r.subject_id !== histSubject) return false;
      if (histClass && r.class_id !== histClass) return false;
      if (histStatus && r.status !== histStatus) return false;
      return true;
    });
  }, [results, histSubject, histClass, histStatus]);

  async function handleSaveManual(targetStatus: "draft" | "submitted" | "published") {
    if (!selectedAssignment || !selectedAssessment) return;

    const entries: { studentId: string; marksObtained: number; remarks?: string }[] = [];
    for (const stu of classStudents) {
      const existing = existingMap.get(stu.student_id);
      if (existing && (existing.status === "approved" || existing.status === "published")) {
        continue;
      }
      const raw = marksDraft[stu.student_id];
      if (raw === undefined || raw.trim() === "") continue;
      const num = Number(raw);
      const check = validateMarkEntry(num, Number(selectedAssessment.max_marks));
      if (!check.valid) {
        setFeedback({
          success: false,
          message: `${stu.username} (${stu.full_name}): ${check.error}`,
        });
        return;
      }
      entries.push({
        studentId: stu.student_id,
        marksObtained: num,
        remarks: remarksDraft[stu.student_id] ?? "",
      });
    }

    if (entries.length === 0) {
      setFeedback({
        success: false,
        message: "Enter at least one editable student mark to save.",
      });
      return;
    }

    if (
      targetStatus === "submitted" &&
      !window.confirm(
        `Submit ${entries.length} student result(s) for administrator approval?`
      )
    ) {
      return;
    }

    setSaving(true);
    const res = await saveResultsBatchAction({
      subjectId: selectedAssignment.subject_id,
      classId: selectedAssignment.class_id,
      semesterId: selectedAssignment.semester_id,
      assessmentConfigId: selectedAssessment.id,
      targetStatus,
      entries,
    });
    setFeedback(res);
    setSaving(false);
  }

  function downloadTemplate() {
    if (!selectedAssignment || !selectedAssessment) return;
    const header = "student_id,full_name,marks_obtained,remarks";
    const lines = classStudents.map(
      (s) => `${s.username},"${s.full_name.replace(/"/g, '""')}",,`
    );
    const csv = [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedAssignment.subject_code}_${selectedAssignment.class_name}_marks.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !selectedAssessment) return;

    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
      defval: "",
    });

    const studentByCode = new Map(
      classStudents.map((s) => [s.username.trim().toUpperCase(), s])
    );

    const idsInFile = rawRows.map((r) =>
      String(r.student_id ?? r.studentId ?? r["Student ID"] ?? "")
    );
    const duplicates = findDuplicateStudentIds(idsInFile);
    const maxMarks = Number(selectedAssessment.max_marks);

    const parsed: ParsedUploadRow[] = rawRows.map((raw, idx) => {
      const rowNumber = idx + 2;
      const studentId = String(
        raw.student_id ?? raw.studentId ?? raw["Student ID"] ?? ""
      )
        .trim()
        .toUpperCase();
      const marksRaw = raw.marks_obtained ?? raw.marks ?? raw["Marks"] ?? "";
      const marksNum = Number(marksRaw);
      const remarks = String(raw.remarks ?? raw["Remarks"] ?? "").trim();

      const stu = studentByCode.get(studentId);
      let error: string | null = null;

      if (!studentId) {
        error = "Missing student_id.";
      } else if (duplicates.has(studentId)) {
        error = "Duplicate student_id in uploaded file.";
      } else if (!stu) {
        error = "Student is not enrolled in this class and semester.";
      } else if (String(marksRaw).trim() === "") {
        error = "Missing marks_obtained.";
      } else {
        const markCheck = validateMarkEntry(marksNum, maxMarks);
        if (!markCheck.valid) {
          error = markCheck.error;
        }
      }

      return {
        rowNumber,
        studentId,
        matchedStudentUuid: stu?.student_id ?? null,
        studentName: stu?.full_name ?? String(raw.full_name ?? "—"),
        marksObtained: Number.isFinite(marksNum) ? marksNum : 0,
        remarks,
        error,
      };
    });

    setParsedUpload(parsed);
  }

  async function confirmBulkUpload(targetStatus: "draft" | "submitted") {
    if (!selectedAssignment || !selectedAssessment) return;
    const validRows = parsedUpload.filter(
      (r) => !r.error && r.matchedStudentUuid
    );
    if (validRows.length === 0) {
      setFeedback({ success: false, message: "No valid rows to import." });
      return;
    }

    setSaving(true);
    const res = await saveResultsBatchAction({
      subjectId: selectedAssignment.subject_id,
      classId: selectedAssignment.class_id,
      semesterId: selectedAssignment.semester_id,
      assessmentConfigId: selectedAssessment.id,
      targetStatus,
      entries: validRows.map((r) => ({
        studentId: r.matchedStudentUuid!,
        marksObtained: r.marksObtained,
        remarks: r.remarks,
      })),
    });
    setFeedback(res);
    setSaving(false);
    if (res.success) {
      setParsedUpload([]);
    }
  }

  function exportHistoryCsv() {
    const header =
      "student_id,student_name,subject_code,class,semester,assessment,marks_obtained,max_marks,status";
    const lines = filteredHistory.map(
      (r) =>
        `${r.student_username},"${r.student_name.replace(/"/g, '""')}",${r.subject_code},${r.class_name},"${r.semester_label}","${r.assessment_title}",${r.marks_obtained},${r.max_marks},${r.status}`
    );
    const csv = [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hns2_lecturer_results_export.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <FormFeedback state={feedback} />

      {(() => {
        const rejectedNote = Array.from(existingMap.values()).find(
          (r) => r.status === "rejected" && r.review_notes
        )?.review_notes;
        if (!rejectedNote) return null;
        return (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <p className="font-semibold">Returned by Administrator for Correction</p>
            <p className="mt-0.5 text-xs">{rejectedNote}</p>
          </div>
        );
      })()}

      {/* Scope Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select Class, Subject & Assessment</CardTitle>
          <CardDescription>
            Only classes, subjects, and semesters assigned to you are available
          </CardDescription>
        </CardHeader>
        <CardContent>
          {assignments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              You have no assigned subjects or classes yet. Contact the administrator.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Assigned Subject, Class & Term *
                </label>
                <select
                  value={selectedAssignmentId}
                  onChange={(e) => setSelectedAssignmentId(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {assignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.subject_code} — {a.subject_name} | {a.class_name} (
                      {a.academic_year_name} {a.semester_name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Assessment Category (from Admin Grading Config) *
                </label>
                <select
                  value={selectedAssessmentId}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {availableAssessments.length === 0 ? (
                    <option value="">
                      No active assessment categories configured for this term/level
                    </option>
                  ) : (
                    availableAssessments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title} (Max: {a.max_marks} • Weight: {a.weight_percentage}%)
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("manual")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "manual"
              ? "bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Save className="h-4 w-4" />
          Enter Marks Individually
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
          Excel / CSV Upload
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === "history"
              ? "bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <History className="h-4 w-4" />
          Result History ({results.length})
        </button>
      </div>

      {/* TAB 1: MANUAL MARK ENTRY */}
      {activeTab === "manual" && selectedAssignment && selectedAssessment && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>
                  {selectedAssignment.subject_code} • {selectedAssignment.class_name} —{" "}
                  {selectedAssessment.title}
                </CardTitle>
                <CardDescription>
                  Maximum allowed score: {selectedAssessment.max_marks} • Weight:{" "}
                  {selectedAssessment.weight_percentage}%
                </CardDescription>
              </div>
              <Badge variant="default">
                {classStudents.length} Students Enrolled
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">Student ID</th>
                    <th className="px-3 py-2.5">Student Name</th>
                    <th className="px-3 py-2.5">
                      Marks (0 – {selectedAssessment.max_marks})
                    </th>
                    <th className="px-3 py-2.5">Remarks</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {classStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-8 text-center text-xs text-muted-foreground"
                      >
                        No students enrolled in this class and semester.
                      </td>
                    </tr>
                  ) : (
                    classStudents.map((stu) => {
                      const existing = existingMap.get(stu.student_id);
                      const locked =
                        existing?.status === "approved" ||
                        existing?.status === "published";
                      return (
                        <tr key={stu.student_id}>
                          <td className="px-3 py-2 font-mono text-xs font-semibold">
                            {stu.username}
                          </td>
                          <td className="px-3 py-2">{stu.full_name}</td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              max={selectedAssessment.max_marks}
                              step="0.5"
                              disabled={locked}
                              value={marksDraft[stu.student_id] ?? ""}
                              onChange={(e) =>
                                setMarksDraft((prev) => ({
                                  ...prev,
                                  [stu.student_id]: e.target.value,
                                }))
                              }
                              placeholder={`0 - ${selectedAssessment.max_marks}`}
                              className="w-28 rounded-md border border-input bg-background px-2.5 py-1 text-sm disabled:opacity-60"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              disabled={locked}
                              value={remarksDraft[stu.student_id] ?? ""}
                              onChange={(e) =>
                                setRemarksDraft((prev) => ({
                                  ...prev,
                                  [stu.student_id]: e.target.value,
                                }))
                              }
                              placeholder="Optional remark"
                              className="w-full min-w-[140px] rounded-md border border-input bg-background px-2.5 py-1 text-xs disabled:opacity-60"
                            />
                          </td>
                          <td className="px-3 py-2">
                            {existing ? (
                              <Badge variant={STATUS_BADGE[existing.status]}>
                                {existing.status}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                Not recorded
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {classStudents.length > 0 && (
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveManual("draft")}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-4 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveManual("submitted")}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  Submit for Approval
                </button>
                {lecturerDirectPublish && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveManual("published")}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Publish Directly
                  </button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 2: EXCEL / CSV UPLOAD */}
      {activeTab === "import" && selectedAssignment && selectedAssessment && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Bulk Upload Marks (Excel / CSV)</CardTitle>
                <CardDescription>
                  Upload marks for {selectedAssignment.subject_code} (
                  {selectedAssignment.class_name}) — {selectedAssessment.title} (Max:{" "}
                  {selectedAssessment.max_marks})
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={downloadTemplate}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                <Download className="h-3.5 w-3.5" />
                Download Class Template
              </button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileUpload}
              className="w-full max-w-md rounded-md border border-input bg-background px-3 py-2 text-xs"
            />

            {parsedUpload.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    Previewing {parsedUpload.length} rows:{" "}
                    <span className="font-semibold text-emerald-700">
                      {parsedUpload.filter((r) => !r.error).length} valid
                    </span>
                    ,{" "}
                    <span className="font-semibold text-destructive">
                      {parsedUpload.filter((r) => r.error).length} invalid
                    </span>
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={
                        saving || parsedUpload.filter((r) => !r.error).length === 0
                      }
                      onClick={() => confirmBulkUpload("draft")}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-3.5 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-60"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Import as Draft
                    </button>
                    <button
                      type="button"
                      disabled={
                        saving || parsedUpload.filter((r) => !r.error).length === 0
                      }
                      onClick={() => confirmBulkUpload("submitted")}
                      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Import & Submit
                    </button>
                  </div>
                </div>

                <div className="max-h-80 overflow-auto rounded-md border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted/40 uppercase text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Row</th>
                        <th className="px-3 py-2">Student ID</th>
                        <th className="px-3 py-2">Name</th>
                        <th className="px-3 py-2">Marks</th>
                        <th className="px-3 py-2">Validation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {parsedUpload.map((r) => (
                        <tr key={r.rowNumber}>
                          <td className="px-3 py-2">{r.rowNumber}</td>
                          <td className="px-3 py-2 font-mono">{r.studentId || "—"}</td>
                          <td className="px-3 py-2">{r.studentName}</td>
                          <td className="px-3 py-2">{r.marksObtained}</td>
                          <td className="px-3 py-2">
                            {r.error ? (
                              <span className="text-destructive">{r.error}</span>
                            ) : (
                              <Badge variant="success">Valid</Badge>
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

      {/* TAB 3: RESULT HISTORY */}
      {activeTab === "history" && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Uploaded Result History</CardTitle>
                <CardDescription>
                  Track drafts, submitted marks, approved records, and published grades
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={exportHistoryCsv}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={histSubject}
                onChange={(e) => setHistSubject(e.target.value)}
                className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
              >
                <option value="">All Subjects</option>
                {Array.from(
                  new Map(
                    assignments.map((a) => [
                      a.subject_id,
                      `${a.subject_code} — ${a.subject_name}`,
                    ])
                  ).entries()
                ).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={histClass}
                onChange={(e) => setHistClass(e.target.value)}
                className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
              >
                <option value="">All Classes</option>
                {Array.from(
                  new Map(
                    assignments.map((a) => [a.class_id, a.class_name])
                  ).entries()
                ).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={histStatus}
                onChange={(e) => setHistStatus(e.target.value)}
                className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
              >
                <option value="">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="submitted">Submitted</option>
                <option value="approved">Approved</option>
                <option value="published">Published</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Student</th>
                    <th className="px-3 py-2">Subject & Class</th>
                    <th className="px-3 py-2">Assessment</th>
                    <th className="px-3 py-2">Marks</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-3 py-8 text-center text-muted-foreground"
                      >
                        No uploaded results match your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.map((r) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2">
                          <p className="font-medium">{r.student_name}</p>
                          <p className="font-mono text-muted-foreground">
                            {r.student_username}
                          </p>
                        </td>
                        <td className="px-3 py-2">
                          <p className="font-semibold">{r.subject_code}</p>
                          <p className="text-muted-foreground">
                            {r.class_name} • {r.semester_label}
                          </p>
                        </td>
                        <td className="px-3 py-2">{r.assessment_title}</td>
                        <td className="px-3 py-2 font-semibold">
                          {r.marks_obtained} / {r.max_marks}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant={STATUS_BADGE[r.status]}>{r.status}</Badge>
                          {r.status === "rejected" && r.review_notes && (
                            <p className="mt-1 max-w-[220px] text-[11px] text-destructive">
                              Admin note: {r.review_notes}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="flex justify-end gap-1">
                            {(r.status === "draft" ||
                              r.status === "rejected" ||
                              r.status === "submitted") && (
                              <button
                                type="button"
                                onClick={() => {
                                  const match = assignments.find(
                                    (a) =>
                                      a.subject_id === r.subject_id &&
                                      a.class_id === r.class_id &&
                                      a.semester_id === r.semester_id
                                  );
                                  if (match) {
                                    setSelectedAssignmentId(match.id);
                                    setSelectedAssessmentId(r.assessment_config_id);
                                    setActiveTab("manual");
                                  }
                                }}
                                title="Edit in marks table"
                                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {r.status === "draft" && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm("Delete this draft mark?"))
                                    return;
                                  const res = await deleteDraftResultAction(r.id);
                                  setFeedback(res);
                                }}
                                title="Delete draft"
                                className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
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
      )}
    </div>
  );
}
