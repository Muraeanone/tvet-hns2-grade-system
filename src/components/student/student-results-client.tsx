"use client";

import { useMemo, useState } from "react";
import {
  Printer,
  BarChart3,
  Award,
  FileCheck2,
  TrendingUp,
  EyeOff,
  FileText,
  Cpu,
} from "lucide-react";
import type { StudentSubjectSummary } from "@/lib/student/summary";
import type { InstitutionInfo } from "@/lib/student/portal-data";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Props {
  studentName: string;
  studentUsername: string;
  className: string;
  levelLabel: string;
  institution: InstitutionInfo;
  globalResultsVisible: boolean;
  showAssessmentBreakdown: boolean;
  summaries: StudentSubjectSummary[];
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

export function StudentResultsClient({
  studentName,
  studentUsername,
  className,
  levelLabel,
  institution,
  globalResultsVisible,
  showAssessmentBreakdown,
  summaries,
}: Props) {
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [semesterFilter, setSemesterFilter] = useState<string>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [reportPreview, setReportPreview] = useState(false);

  const yearOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of summaries) {
      if (s.academicYearId) map.set(s.academicYearId, s.academicYearName);
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [summaries]);

  const semesterOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of summaries) {
      if (yearFilter !== "all" && s.academicYearId !== yearFilter) continue;
      map.set(s.semesterId, `${s.academicYearName} • ${s.semesterName}`);
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [summaries, yearFilter]);

  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of summaries) {
      map.set(s.subjectId, `${s.subjectCode} — ${s.subjectName}`);
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [summaries]);

  const filteredSummaries = useMemo(() => {
    return summaries.filter((s) => {
      if (yearFilter !== "all" && s.academicYearId !== yearFilter) return false;
      if (semesterFilter !== "all" && s.semesterId !== semesterFilter) return false;
      if (subjectFilter !== "all" && s.subjectId !== subjectFilter) return false;
      return true;
    });
  }, [summaries, yearFilter, semesterFilter, subjectFilter]);

  const filteredPerformance = useMemo(() => {
    const completed = filteredSummaries.filter((s) => s.grade.isComplete);
    const passed = completed.filter((s) => s.grade.status === "Pass").length;
    const failed = completed.filter((s) => s.grade.status === "Fail").length;
    const incomplete = filteredSummaries.length - completed.length;
    const publishedCount = filteredSummaries.reduce(
      (acc, s) => acc + s.publishedAssessmentsCount,
      0
    );
    const average =
      completed.length > 0
        ? Number(
            (
              completed.reduce((sum, s) => sum + s.grade.totalWeightedScore, 0) /
              completed.length
            ).toFixed(2)
          )
        : null;

    return {
      totalSubjects: filteredSummaries.length,
      completedCount: completed.length,
      passed,
      failed,
      incomplete,
      publishedCount,
      average,
    };
  }, [filteredSummaries]);

  const activeTermLabel = useMemo(() => {
    if (semesterFilter !== "all") {
      return (
        semesterOptions.find((s) => s.id === semesterFilter)?.label ??
        "Selected Semester"
      );
    }
    if (yearFilter !== "all") {
      return (
        yearOptions.find((y) => y.id === yearFilter)?.label ?? "Selected Year"
      );
    }
    return "All Enrolled Terms";
  }, [semesterFilter, yearFilter, semesterOptions, yearOptions]);

  function handlePrint() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  return (
    <div className="space-y-6">
      {/* Screen Header & Print Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Academic Results
          </h1>
          <p className="text-sm text-muted-foreground">
            Published assessment marks, weighted grades, and official academic report
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setReportPreview((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary"
          >
            <FileText className="h-3.5 w-3.5" />
            {reportPreview ? "Standard View" : "Official Report Preview"}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF Report
          </button>
        </div>
      </div>

      {!globalResultsVisible && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 print:hidden">
          <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              Student result visibility is currently disabled
            </p>
            <p className="text-xs text-amber-800">
              Published results are temporarily hidden by the administration.
            </p>
          </div>
        </div>
      )}

      {/* Official Printable Academic Report Header (Visible on Print or Report Preview) */}
      <div
        className={`${
          reportPreview ? "block" : "hidden print:block"
        } rounded-lg border border-border bg-white p-6 text-slate-900 print:border-0 print:p-0`}
      >
        <div className="flex flex-col gap-4 border-b-2 border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {institution.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={institution.logoUrl}
                alt={institution.institution}
                className="h-14 w-14 rounded-md object-contain"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-md bg-slate-900 text-white">
                <Cpu className="h-6 w-6" />
              </div>
            )}
            <div>
              <h2 className="text-lg font-bold uppercase tracking-wide">
                {institution.institution}
              </h2>
              <p className="text-xs font-medium text-slate-600">
                Department: {institution.department} • Program: {institution.program}
              </p>
              {(institution.address || institution.contactEmail) && (
                <p className="text-[11px] text-slate-500">
                  {[institution.address, institution.contactEmail, institution.contactPhone]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              )}
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-sm font-bold uppercase tracking-wider text-slate-800">
              Official Academic Result Report
            </p>
            <p className="text-xs text-slate-600">
              Generated: {new Date().toLocaleDateString()}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-slate-500">Student Name:</span>{" "}
            <span className="font-semibold">{studentName}</span>
          </div>
          <div>
            <span className="text-slate-500">Student ID:</span>{" "}
            <span className="font-mono font-semibold">{studentUsername}</span>
          </div>
          <div>
            <span className="text-slate-500">Level &amp; Class:</span>{" "}
            <span className="font-semibold">
              {levelLabel} • {className}
            </span>
          </div>
          <div>
            <span className="text-slate-500">Academic Term:</span>{" "}
            <span className="font-semibold">{activeTermLabel}</span>
          </div>
        </div>
      </div>

      {/* Filters (Hidden in print) */}
      <Card className="print:hidden">
        <CardContent className="pt-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Academic Year
              </label>
              <select
                value={yearFilter}
                onChange={(e) => {
                  setYearFilter(e.target.value);
                  setSemesterFilter("all");
                }}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              >
                <option value="all">All Academic Years</option>
                {yearOptions.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Semester
              </label>
              <select
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              >
                <option value="all">All Semesters</option>
                {semesterOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Subject / Module
              </label>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              >
                <option value="all">All Subjects</option>
                {subjectOptions.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Overall Average
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {filteredPerformance.average !== null
                ? `${filteredPerformance.average}%`
                : "—"}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Across {filteredPerformance.completedCount} completed subject(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Published Assessments
            </CardTitle>
            <FileCheck2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">
              {filteredPerformance.publishedCount}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Approved &amp; verified entries
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Passed Subjects
            </CardTitle>
            <Award className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">
              {filteredPerformance.passed}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Failed: {filteredPerformance.failed}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              In Progress
            </CardTitle>
            <BarChart3 className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-700">
              {filteredPerformance.incomplete}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Awaiting remaining published marks
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Academic Performance Chart */}
      {filteredSummaries.length > 0 && (
        <Card className="print:break-inside-avoid">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-primary" />
              Subject-by-Subject Performance Chart
            </CardTitle>
            <CardDescription>
              Weighted total marks (%) from published assessments compared against the pass mark threshold
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {filteredSummaries.map((sub) => {
                const score = Math.min(100, Math.max(0, sub.grade.totalWeightedScore));
                const passMark = Math.min(100, Math.max(0, sub.passMarkTotal));
                const barClass =
                  sub.grade.status === "Pass"
                    ? "bg-emerald-600"
                    : sub.grade.status === "Fail"
                    ? "bg-destructive"
                    : "bg-primary";

                return (
                  <div
                    key={`chart-${sub.subjectId}-${sub.semesterId}`}
                    className="grid items-center gap-2 sm:grid-cols-12"
                  >
                    <div className="text-xs font-medium text-foreground sm:col-span-4">
                      <span className="font-semibold">{sub.subjectCode}</span> —{" "}
                      {sub.subjectName}
                    </div>
                    <div className="sm:col-span-6">
                      <div className="relative h-5 w-full overflow-hidden rounded bg-secondary">
                        <div
                          className={`h-full rounded transition-all ${barClass}`}
                          style={{ width: `${score}%` }}
                        />
                        <div
                          title={`Pass Mark: ${passMark}%`}
                          className="absolute inset-y-0 w-0.5 bg-slate-800/70"
                          style={{ left: `${passMark}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs sm:col-span-2 sm:justify-end">
                      <span className="font-semibold">{sub.grade.totalWeightedScore}%</span>
                      <Badge
                        variant={
                          sub.grade.status === "Pass"
                            ? "success"
                            : sub.grade.status === "Fail"
                            ? "destructive"
                            : "secondary"
                        }
                      >
                        {sub.grade.isComplete ? sub.grade.letterGrade : "In Progress"}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Subject-by-Subject Tables */}
      {filteredSummaries.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No subjects or published results match your selected filters.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {filteredSummaries.map((sub) => (
            <Card
              key={`${sub.subjectId}-${sub.semesterId}`}
              className="print:break-inside-avoid"
            >
              <CardHeader className="border-b border-border pb-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-base">
                      {sub.subjectCode} — {sub.subjectName}
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {sub.academicYearName} • {sub.semesterName} • Class:{" "}
                      {sub.className} • Pass Mark: {sub.passMarkTotal}%
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="rounded-md border border-border bg-secondary/40 px-3 py-1.5 text-xs">
                      <span className="text-muted-foreground">Total: </span>
                      <span className="font-bold text-foreground">
                        {sub.grade.totalWeightedScore}%
                      </span>
                    </div>
                    <div className="rounded-md border border-border bg-secondary/40 px-3 py-1.5 text-xs">
                      <span className="text-muted-foreground">Grade: </span>
                      <span className="font-bold text-foreground">
                        {sub.grade.isComplete ? sub.grade.letterGrade : "N/A"}
                      </span>
                    </div>
                    <Badge
                      variant={
                        sub.grade.status === "Pass"
                          ? "success"
                          : sub.grade.status === "Fail"
                          ? "destructive"
                          : "warning"
                      }
                    >
                      {sub.grade.status}
                    </Badge>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-4">
                {!showAssessmentBreakdown ? (
                  <p className="text-xs text-muted-foreground">
                    Detailed assessment breakdown is hidden by institution settings.
                  </p>
                ) : sub.grade.breakdown.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No assessment categories configured for this subject&apos;s term yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-md border border-border">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2.5 font-medium">Assessment</th>
                          <th className="px-3 py-2.5 font-medium">Category</th>
                          <th className="px-3 py-2.5 font-medium">Marks</th>
                          <th className="px-3 py-2.5 font-medium">Score %</th>
                          <th className="px-3 py-2.5 font-medium">Weight</th>
                          <th className="px-3 py-2.5 font-medium">Weighted</th>
                          <th className="px-3 py-2.5 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {sub.grade.breakdown.map((item) => {
                          const rawPct =
                            item.marksObtained !== null && item.maxMarks > 0
                              ? ((item.marksObtained / item.maxMarks) * 100).toFixed(1)
                              : null;

                          return (
                            <tr key={item.assessmentId}>
                              <td className="px-3 py-2.5 font-medium text-foreground">
                                {item.title}
                              </td>
                              <td className="px-3 py-2.5 text-muted-foreground">
                                {ASSESSMENT_TYPE_LABELS[item.assessmentType] ??
                                  item.assessmentType}
                              </td>
                              <td className="px-3 py-2.5 font-semibold">
                                {item.marksObtained !== null
                                  ? `${item.marksObtained} / ${item.maxMarks}`
                                  : `— / ${item.maxMarks}`}
                              </td>
                              <td className="px-3 py-2.5 text-muted-foreground">
                                {rawPct !== null ? `${rawPct}%` : "—"}
                              </td>
                              <td className="px-3 py-2.5 text-muted-foreground">
                                {item.weightPercentage}%
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-foreground">
                                {item.marksObtained !== null
                                  ? `${item.weightedScore}%`
                                  : "—"}
                              </td>
                              <td className="px-3 py-2.5">
                                {item.isPublished ? (
                                  <Badge variant="success">Published</Badge>
                                ) : (
                                  <Badge variant="secondary">Pending</Badge>
                                )}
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
          ))}
        </div>
      )}

      {/* Printable Report Footer */}
      <div
        className={`${
          reportPreview ? "block" : "hidden print:block"
        } border-t border-slate-300 pt-4 text-xs text-slate-600`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-xl">{institution.reportFooterNote}</p>
          <div className="text-right">
            <div className="mb-1 h-8 w-44 border-b border-slate-400" />
            <p className="text-[11px] font-medium">Registrar / Academic Office</p>
          </div>
        </div>
      </div>
    </div>
  );
}
