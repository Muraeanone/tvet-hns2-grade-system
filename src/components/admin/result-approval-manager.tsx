"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  Globe,
  EyeOff,
  Clock,
  FileCheck2,
  Search,
  Eye,
  AlertTriangle,
  History,
  X,
} from "lucide-react";
import {
  approveSubmissionAction,
  rejectSubmissionAction,
  publishSubmissionAction,
  unpublishSubmissionAction,
  toggleGlobalVisibilityAction,
  toggleSemesterVisibilityAction,
} from "@/app/admin/results/actions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FormFeedback, type ActionResult } from "@/components/ui/form-feedback";
import type { ResultStatus } from "@/types/database";

export interface StudentMarkDetail {
  id: string;
  studentId: string;
  studentUsername: string;
  studentName: string;
  marksObtained: number;
  status: ResultStatus;
  remarks: string | null;
  reviewNotes: string | null;
  reviewedAt: string | null;
  updatedAt: string;
}

export interface SubmissionBatch {
  key: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  classId: string;
  className: string;
  semesterId: string;
  semesterName: string;
  semesterVisibleToStudents: boolean;
  academicYearId: string;
  academicYearName: string;
  assessmentConfigId: string;
  assessmentTitle: string;
  assessmentType: string;
  maxMarks: number;
  weightPercentage: number;
  lecturerId: string;
  lecturerName: string;
  lecturerUsername: string;
  submittedAt: string;
  studentCount: number;
  status: ResultStatus;
  reviewerName: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  students: StudentMarkDetail[];
}

export interface ApprovalAuditItem {
  id: string;
  action: string;
  actorName: string;
  actorUsername: string;
  createdAt: string;
  details: Record<string, unknown>;
}

interface FilterOption {
  id: string;
  label: string;
}

interface Props {
  batches: SubmissionBatch[];
  filterOptions: {
    lecturers: FilterOption[];
    classes: FilterOption[];
    subjects: FilterOption[];
    academicYears: FilterOption[];
    semesters: FilterOption[];
  };
  recentAuditLogs: ApprovalAuditItem[];
  globalResultsVisible: boolean;
  semesterControls: { id: string; label: string; visible: boolean }[];
}

const STATUS_BADGE: Record<
  ResultStatus,
  { label: string; variant: "default" | "secondary" | "success" | "warning" | "destructive" }
> = {
  draft: { label: "Draft", variant: "secondary" },
  submitted: { label: "Pending Approval", variant: "warning" },
  approved: { label: "Approved", variant: "default" },
  published: { label: "Published", variant: "success" },
  rejected: { label: "Rejected", variant: "destructive" },
};

const ASSESSMENT_TYPE_LABELS: Record<string, string> = {
  class_test: "Class Test",
  assignment: "Assignment",
  quiz: "Quiz",
  midterm: "Midterm Exam",
  practical: "Practical Exam",
  final: "Final Exam",
  other: "Other",
};

export function ResultApprovalManager({
  batches,
  filterOptions,
  recentAuditLogs,
  globalResultsVisible,
  semesterControls,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<ActionResult | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [semesterFilter, setSemesterFilter] = useState<string>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [lecturerFilter, setLecturerFilter] = useState<string>("all");

  // Active review modal
  const [selectedBatchKey, setSelectedBatchKey] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [unpublishReason, setUnpublishReason] = useState("");
  const [modalFeedback, setModalFeedback] = useState<ActionResult | null>(null);

  const selectedBatch = useMemo(
    () => batches.find((b) => b.key === selectedBatchKey) ?? null,
    [batches, selectedBatchKey]
  );

  // Overview stats
  const stats = useMemo(() => {
    const totalBatches = batches.length;
    const totalMarks = batches.reduce((acc, b) => acc + b.studentCount, 0);
    const pending = batches.filter((b) => b.status === "submitted");
    const approved = batches.filter((b) => b.status === "approved");
    const published = batches.filter((b) => b.status === "published");
    const rejected = batches.filter((b) => b.status === "rejected");

    return {
      totalBatches,
      totalMarks,
      pendingBatches: pending.length,
      pendingMarks: pending.reduce((acc, b) => acc + b.studentCount, 0),
      approvedBatches: approved.length,
      approvedMarks: approved.reduce((acc, b) => acc + b.studentCount, 0),
      publishedBatches: published.length,
      publishedMarks: published.reduce((acc, b) => acc + b.studentCount, 0),
      rejectedBatches: rejected.length,
      rejectedMarks: rejected.reduce((acc, b) => acc + b.studentCount, 0),
    };
  }, [batches]);

  // Filtered batches
  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return batches.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (yearFilter !== "all" && b.academicYearId !== yearFilter) return false;
      if (semesterFilter !== "all" && b.semesterId !== semesterFilter) return false;
      if (classFilter !== "all" && b.classId !== classFilter) return false;
      if (subjectFilter !== "all" && b.subjectId !== subjectFilter) return false;
      if (lecturerFilter !== "all" && b.lecturerId !== lecturerFilter) return false;
      if (q) {
        const hay = `${b.lecturerName} ${b.lecturerUsername} ${b.className} ${b.subjectCode} ${b.subjectName} ${b.assessmentTitle} ${b.semesterName} ${b.academicYearName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    batches,
    searchQuery,
    statusFilter,
    yearFilter,
    semesterFilter,
    classFilter,
    subjectFilter,
    lecturerFilter,
  ]);

  function openReview(batch: SubmissionBatch) {
    setSelectedBatchKey(batch.key);
    setRejectReason("");
    setUnpublishReason("");
    setModalFeedback(null);
  }

  function closeReview() {
    setSelectedBatchKey(null);
    setRejectReason("");
    setUnpublishReason("");
    setModalFeedback(null);
  }

  function resetFilters() {
    setSearchQuery("");
    setStatusFilter("all");
    setYearFilter("all");
    setSemesterFilter("all");
    setClassFilter("all");
    setSubjectFilter("all");
    setLecturerFilter("all");
  }

  function handleApprove(batch: SubmissionBatch) {
    setModalFeedback(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await approveSubmissionAction({
        subjectId: batch.subjectId,
        classId: batch.classId,
        semesterId: batch.semesterId,
        assessmentConfigId: batch.assessmentConfigId,
      });
      setModalFeedback(res);
      setFeedback(res);
      if (res?.success) {
        router.refresh();
      }
    });
  }

  function handleReject(batch: SubmissionBatch) {
    setModalFeedback(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await rejectSubmissionAction({
        subjectId: batch.subjectId,
        classId: batch.classId,
        semesterId: batch.semesterId,
        assessmentConfigId: batch.assessmentConfigId,
        reason: rejectReason,
      });
      setModalFeedback(res);
      setFeedback(res);
      if (res?.success) {
        setRejectReason("");
        router.refresh();
      }
    });
  }

  function handlePublish(batch: SubmissionBatch) {
    setModalFeedback(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await publishSubmissionAction({
        subjectId: batch.subjectId,
        classId: batch.classId,
        semesterId: batch.semesterId,
        assessmentConfigId: batch.assessmentConfigId,
      });
      setModalFeedback(res);
      setFeedback(res);
      if (res?.success) {
        router.refresh();
      }
    });
  }

  function handleToggleGlobalVisibility(nextVisible: boolean) {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleGlobalVisibilityAction(nextVisible);
      setFeedback(res);
      if (res?.success) router.refresh();
    });
  }

  function handleToggleSemesterVisibility(semesterId: string, nextVisible: boolean) {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleSemesterVisibilityAction({
        semesterId,
        visible: nextVisible,
      });
      setFeedback(res);
      if (res?.success) router.refresh();
    });
  }

  function handleUnpublish(batch: SubmissionBatch) {
    setModalFeedback(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await unpublishSubmissionAction({
        subjectId: batch.subjectId,
        classId: batch.classId,
        semesterId: batch.semesterId,
        assessmentConfigId: batch.assessmentConfigId,
        reason: unpublishReason,
      });
      setModalFeedback(res);
      setFeedback(res);
      if (res?.success) {
        setUnpublishReason("");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Visibility Notice */}
      {!globalResultsVisible && (
        <div className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                Global Student Result Visibility is currently disabled
              </p>
              <p className="text-xs text-amber-800">
                Students cannot see published results until global visibility is enabled in System Settings.
              </p>
            </div>
          </div>
          <Link
            href="/admin/settings"
            className="inline-flex shrink-0 items-center justify-center rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
          >
            Open System Settings
          </Link>
        </div>
      )}

      {/* Overview Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Submitted
            </CardTitle>
            <FileCheck2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalBatches}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.totalMarks} student mark(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Pending Approval
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-700">
              {stats.pendingBatches}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.pendingMarks} mark(s) awaiting review
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Approved
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              {stats.approvedBatches}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.approvedMarks} mark(s) ready to publish
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Published
            </CardTitle>
            <Globe className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">
              {stats.publishedBatches}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.publishedMarks} mark(s) live for students
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Rejected
            </CardTitle>
            <XCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {stats.rejectedBatches}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.rejectedMarks} mark(s) returned
            </p>
          </CardContent>
        </Card>
      </div>

      <FormFeedback state={feedback} />

      {/* Filters & Queue */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Results Approval & Publishing Queue</CardTitle>
              <CardDescription>
                Inspect submitted marks, approve or return to lecturers, and control student visibility.
              </CardDescription>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="self-start rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
            >
              Reset Filters
            </button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search and Filter Controls */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lecturer, class, subject, or assessment..."
                className="w-full rounded-md border border-border bg-background py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Pending Approval</option>
              <option value="approved">Approved</option>
              <option value="published">Published</option>
              <option value="rejected">Rejected</option>
            </select>

            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              aria-label="Filter by academic year"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            >
              <option value="all">All Academic Years</option>
              {filterOptions.academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label}
                </option>
              ))}
            </select>

            <select
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              aria-label="Filter by semester"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            >
              <option value="all">All Semesters</option>
              {filterOptions.semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="Filter by class"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            >
              <option value="all">All Classes</option>
              {filterOptions.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            >
              <option value="all">All Subjects</option>
              {filterOptions.subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.label}
                </option>
              ))}
            </select>

            <select
              value={lecturerFilter}
              onChange={(e) => setLecturerFilter(e.target.value)}
              aria-label="Filter by lecturer"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            >
              <option value="all">All Lecturers</option>
              {filterOptions.lecturers.map((lec) => (
                <option key={lec.id} value={lec.id}>
                  {lec.label}
                </option>
              ))}
            </select>
          </div>

          {/* Queue Table */}
          {filteredBatches.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No result submissions match your current filters.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Subject & Assessment</th>
                    <th className="px-4 py-3 font-medium">Lecturer</th>
                    <th className="px-4 py-3 font-medium">Class & Term</th>
                    <th className="px-4 py-3 font-medium">Students</th>
                    <th className="px-4 py-3 font-medium">Submitted</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredBatches.map((batch) => {
                    const badge = STATUS_BADGE[batch.status];
                    const typeLabel =
                      ASSESSMENT_TYPE_LABELS[batch.assessmentType] ??
                      batch.assessmentType;

                    return (
                      <tr key={batch.key} className="hover:bg-secondary/20">
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground">
                            {batch.subjectCode} — {batch.subjectName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {batch.assessmentTitle} ({typeLabel}) • Max {batch.maxMarks} ({batch.weightPercentage}%)
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground">
                            {batch.lecturerName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {batch.lecturerUsername}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground">
                            {batch.className}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {batch.academicYearName} • {batch.semesterName}
                            {!batch.semesterVisibleToStudents && (
                              <span className="ml-1 text-amber-700">(Hidden)</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {batch.studentCount}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {new Date(batch.submittedAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                          {batch.reviewerName && (
                            <div className="mt-1 text-[11px] text-muted-foreground">
                              By {batch.reviewerName}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openReview(batch)}
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Review
                            </button>
                            {batch.status === "submitted" && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleApprove(batch)}
                                className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve
                              </button>
                            )}
                            {batch.status === "approved" && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handlePublish(batch)}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                <Globe className="h-3.5 w-3.5" />
                                Publish
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Student Result Visibility Controls */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                {globalResultsVisible ? (
                  <Eye className="h-4 w-4 text-emerald-600" />
                ) : (
                  <EyeOff className="h-4 w-4 text-amber-600" />
                )}
                Student Result Visibility Controls
              </CardTitle>
              <CardDescription>
                Students can only view published results when both global visibility and the semester&apos;s visibility are enabled.
              </CardDescription>
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleToggleGlobalVisibility(!globalResultsVisible)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${
                globalResultsVisible
                  ? "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  : "bg-emerald-600 text-white hover:bg-emerald-700"
              }`}
            >
              {globalResultsVisible ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Disable Global Visibility
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" /> Enable Global Visibility
                </>
              )}
            </button>
          </div>
        </CardHeader>
        <CardContent>
          {semesterControls.length === 0 ? (
            <p className="text-xs text-muted-foreground">No semesters configured yet.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {semesterControls.map((sem) => (
                <div
                  key={sem.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-xs"
                >
                  <span className="font-medium text-foreground">{sem.label}</span>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      handleToggleSemesterVisibility(sem.id, !sem.visible)
                    }
                    className={`rounded-md px-2.5 py-1 font-medium disabled:opacity-50 ${
                      sem.visible
                        ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        : "bg-secondary text-muted-foreground hover:bg-secondary/80"
                    }`}
                  >
                    {sem.visible ? "Visible" : "Hidden"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Approval & Publishing Audit Feed */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-primary" />
            Recent Approval & Publishing Audit Log
          </CardTitle>
          <CardDescription>
            Every approval, rejection, publish, and unpublish decision is recorded with actor and timestamp.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recentAuditLogs.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No result approval or publishing actions recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {recentAuditLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <span className="font-semibold text-foreground">
                      {log.action}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      by {log.actorName} ({log.actorUsername})
                    </span>
                    {typeof log.details?.count === "number" && (
                      <span className="ml-2 text-muted-foreground">
                        • {log.details.count} student(s)
                      </span>
                    )}
                    {typeof log.details?.reason === "string" &&
                      log.details.reason && (
                        <p className="mt-0.5 text-muted-foreground">
                          Reason: {log.details.reason}
                        </p>
                      )}
                  </div>
                  <span className="shrink-0 text-muted-foreground">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Review Modal */}
      {selectedBatch && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-border bg-card shadow-xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-border px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-foreground">
                    {selectedBatch.subjectCode} — {selectedBatch.subjectName}
                  </h2>
                  <Badge variant={STATUS_BADGE[selectedBatch.status].variant}>
                    {STATUS_BADGE[selectedBatch.status].label}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedBatch.assessmentTitle} (
                  {ASSESSMENT_TYPE_LABELS[selectedBatch.assessmentType] ??
                    selectedBatch.assessmentType}
                  ) • Max Marks: {selectedBatch.maxMarks} • Weight:{" "}
                  {selectedBatch.weightPercentage}%
                </p>
              </div>
              <button
                type="button"
                onClick={closeReview}
                aria-label="Close review modal"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
              <FormFeedback state={modalFeedback} />

              {/* Submission Metadata */}
              <div className="grid gap-3 rounded-md border border-border bg-secondary/30 p-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">Lecturer:</span>{" "}
                  <span className="font-medium text-foreground">
                    {selectedBatch.lecturerName} ({selectedBatch.lecturerUsername})
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Class:</span>{" "}
                  <span className="font-medium text-foreground">
                    {selectedBatch.className}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Term:</span>{" "}
                  <span className="font-medium text-foreground">
                    {selectedBatch.academicYearName} • {selectedBatch.semesterName}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Submitted:</span>{" "}
                  <span className="font-medium text-foreground">
                    {new Date(selectedBatch.submittedAt).toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Students:</span>{" "}
                  <span className="font-medium text-foreground">
                    {selectedBatch.studentCount}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Semester Visibility:</span>{" "}
                  <span className="font-medium text-foreground">
                    {selectedBatch.semesterVisibleToStudents
                      ? "Visible when published"
                      : "Hidden at semester level"}
                  </span>
                </div>
              </div>

              {/* Previous Review Decision */}
              {(selectedBatch.reviewerName || selectedBatch.reviewNotes) && (
                <div className="rounded-md border border-border bg-secondary/20 p-3 text-xs">
                  <p className="font-semibold text-foreground">
                    Previous Review Decision
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Reviewed by{" "}
                    <span className="font-medium text-foreground">
                      {selectedBatch.reviewerName ?? "Administrator"}
                    </span>
                    {selectedBatch.reviewedAt &&
                      ` on ${new Date(selectedBatch.reviewedAt).toLocaleString()}`}
                  </p>
                  {selectedBatch.reviewNotes && (
                    <p className="mt-1 text-foreground">
                      Notes: {selectedBatch.reviewNotes}
                    </p>
                  )}
                </div>
              )}

              {/* Student Marks Table */}
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Student ID</th>
                      <th className="px-3 py-2.5 font-medium">Student Name</th>
                      <th className="px-3 py-2.5 font-medium">Marks</th>
                      <th className="px-3 py-2.5 font-medium">%</th>
                      <th className="px-3 py-2.5 font-medium">Lecturer Remarks</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {selectedBatch.students.map((st) => {
                      const pct =
                        selectedBatch.maxMarks > 0
                          ? ((st.marksObtained / selectedBatch.maxMarks) * 100).toFixed(1)
                          : "0.0";
                      const stBadge = STATUS_BADGE[st.status];
                      return (
                        <tr key={st.id}>
                          <td className="px-3 py-2 font-mono text-xs">
                            {st.studentUsername}
                          </td>
                          <td className="px-3 py-2 font-medium">
                            {st.studentName}
                          </td>
                          <td className="px-3 py-2 font-semibold">
                            {st.marksObtained} / {selectedBatch.maxMarks}
                          </td>
                          <td className="px-3 py-2 text-xs text-muted-foreground">
                            {pct}%
                          </td>
                          <td className="px-3 py-2 text-xs text-muted-foreground">
                            {st.remarks || "—"}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={stBadge.variant}>
                              {stBadge.label}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Decision Controls */}
              <div className="space-y-4 rounded-md border border-border p-4">
                <h3 className="text-sm font-semibold text-foreground">
                  Administrator Decision
                </h3>

                <div className="flex flex-wrap gap-2">
                  {(selectedBatch.status === "submitted" ||
                    selectedBatch.status === "rejected") && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleApprove(selectedBatch)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve Results
                    </button>
                  )}

                  {selectedBatch.status === "approved" && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handlePublish(selectedBatch)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Globe className="h-4 w-4" />
                      Publish to Students
                    </button>
                  )}
                </div>

                {/* Unpublish section when published */}
                {selectedBatch.status === "published" && (
                  <div className="space-y-2 border-t border-border pt-3">
                    <label className="block text-xs font-medium text-foreground">
                      Unpublish Reason (optional, recorded in audit log)
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={unpublishReason}
                        onChange={(e) => setUnpublishReason(e.target.value)}
                        placeholder="e.g., Rechecking practical marks before final release"
                        className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleUnpublish(selectedBatch)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                      >
                        <EyeOff className="h-4 w-4" />
                        Unpublish Results
                      </button>
                    </div>
                  </div>
                )}

                {/* Rejection section when submitted or approved */}
                {(selectedBatch.status === "submitted" ||
                  selectedBatch.status === "approved") && (
                  <div className="space-y-2 border-t border-border pt-3">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Reject & Return to Lecturer (explanation required, min 5 characters)
                    </label>
                    <textarea
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Explain what needs correction so the lecturer can update and resubmit..."
                      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-destructive focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isPending || rejectReason.trim().length < 5}
                      onClick={() => handleReject(selectedBatch)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject & Return for Correction
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end border-t border-border px-6 py-3">
              <button
                type="button"
                onClick={closeReview}
                className="rounded-md border border-border px-4 py-1.5 text-sm font-medium text-foreground hover:bg-secondary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
