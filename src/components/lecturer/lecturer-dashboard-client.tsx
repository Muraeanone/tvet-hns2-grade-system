"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  School,
  Upload,
  Users,
} from "lucide-react";
import { calculateWeightedSubjectResult } from "@/lib/grading/calculator";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  AssessmentConfig,
  GradeScale,
  ResultStatus,
} from "@/types/database";

export interface LecturerAssignmentView {
  id: string;
  subject_id: string;
  subject_code: string;
  subject_name: string;
  class_id: string;
  class_name: string;
  level_id: string;
  level_code: string;
  semester_id: string;
  semester_name: string;
  academic_year_id: string;
  academic_year_name: string;
}

export interface EnrolledStudentView {
  student_id: string;
  username: string;
  full_name: string;
  is_active: boolean;
  class_id: string;
  semester_id: string;
}

export interface LecturerResultView {
  id: string;
  student_id: string;
  subject_id: string;
  class_id: string;
  semester_id: string;
  assessment_config_id: string;
  marks_obtained: number;
  status: ResultStatus;
  updated_at: string;
}

export interface GradingPolicyBundle {
  semester_id: string;
  level_id: string;
  pass_mark_total: number;
  assessments: AssessmentConfig[];
  scales: GradeScale[];
}

export interface LecturerActivityView {
  id: string;
  action: string;
  target_table: string;
  created_at: string;
}

export function LecturerDashboardClient({
  fullName,
  username,
  assignments,
  enrollments,
  results,
  gradingPolicies,
  activities,
}: {
  fullName: string;
  username: string;
  assignments: LecturerAssignmentView[];
  enrollments: EnrolledStudentView[];
  results: LecturerResultView[];
  gradingPolicies: GradingPolicyBundle[];
  activities: LecturerActivityView[];
}) {
  const uniqueYears = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assignments) {
      map.set(a.academic_year_id, a.academic_year_name);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [assignments]);

  const uniqueSemesters = useMemo(() => {
    const map = new Map<string, { id: string; name: string; yearId: string }>();
    for (const a of assignments) {
      map.set(a.semester_id, {
        id: a.semester_id,
        name: `${a.academic_year_name} — ${a.semester_name}`,
        yearId: a.academic_year_id,
      });
    }
    return Array.from(map.values());
  }, [assignments]);

  const [filterYear, setFilterYear] = useState("");
  const [filterSemester, setFilterSemester] = useState("");
  const [selectedAssignmentId, setSelectedAssignmentId] = useState(
    assignments[0]?.id ?? ""
  );

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      if (filterYear && a.academic_year_id !== filterYear) return false;
      if (filterSemester && a.semester_id !== filterSemester) return false;
      return true;
    });
  }, [assignments, filterYear, filterSemester]);

  const selectedAssignment =
    filteredAssignments.find((a) => a.id === selectedAssignmentId) ??
    filteredAssignments[0] ??
    null;

  // Overview counts
  const uniqueSubjectsCount = new Set(assignments.map((a) => a.subject_id)).size;
  const uniqueClassesCount = new Set(assignments.map((a) => a.class_id)).size;
  const uniqueStudentsCount = new Set(enrollments.map((e) => e.student_id)).size;
  const pendingResultsCount = results.filter((r) =>
    ["draft", "submitted", "rejected"].includes(r.status)
  ).length;
  const publishedResultsCount = results.filter(
    (r) => r.status === "published"
  ).length;

  // Selected assignment student roster & calculated performance
  const classStudents = useMemo(() => {
    if (!selectedAssignment) return [];
    return enrollments
      .filter(
        (e) =>
          e.class_id === selectedAssignment.class_id &&
          e.semester_id === selectedAssignment.semester_id
      )
      .sort((a, b) => a.username.localeCompare(b.username));
  }, [enrollments, selectedAssignment]);

  const policy = useMemo(() => {
    if (!selectedAssignment) return null;
    return (
      gradingPolicies.find(
        (p) =>
          p.semester_id === selectedAssignment.semester_id &&
          p.level_id === selectedAssignment.level_id
      ) ?? null
    );
  }, [gradingPolicies, selectedAssignment]);

  const performanceRows = useMemo(() => {
    if (!selectedAssignment) return [];
    return classStudents.map((stu) => {
      const stuResults = results.filter(
        (r) =>
          r.student_id === stu.student_id &&
          r.subject_id === selectedAssignment.subject_id &&
          r.class_id === selectedAssignment.class_id &&
          r.semester_id === selectedAssignment.semester_id
      );

      if (!policy) {
        return {
          student: stu,
          entriesCount: stuResults.length,
          calculated: null,
        };
      }

      const marksMap: Record<
        string,
        { marks_obtained: number; is_published: boolean }
      > = {};
      for (const r of stuResults) {
        marksMap[r.assessment_config_id] = {
          marks_obtained: Number(r.marks_obtained),
          is_published: r.status === "published",
        };
      }

      const calculated = calculateWeightedSubjectResult({
        assessments: policy.assessments,
        marksByAssessmentId: marksMap,
        gradeScales: policy.scales,
        passMarkTotal: policy.pass_mark_total,
        requireAllPublished: false,
      });

      return {
        student: stu,
        entriesCount: stuResults.length,
        calculated,
      };
    });
  }, [classStudents, results, selectedAssignment, policy]);

  const stats = [
    {
      label: "Assigned Subjects",
      value: uniqueSubjectsCount,
      icon: BookOpen,
    },
    {
      label: "Assigned Classes",
      value: uniqueClassesCount,
      icon: School,
    },
    {
      label: "Total Students",
      value: uniqueStudentsCount,
      icon: GraduationCap,
    },
    {
      label: "Pending Results",
      value: pendingResultsCount,
      icon: Clock,
    },
    {
      label: "Published Results",
      value: publishedResultsCount,
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Lecturer Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Welcome, {fullName} ({username})
          </p>
        </div>
        <Link
          href="/lecturer/upload"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
        >
          <Upload className="h-4 w-4" />
          Upload / Enter Results
        </Link>
      </div>

      {/* Overview Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {s.label}
                </CardTitle>
                <Icon className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{s.value}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Assigned Classes & Subjects + Performance */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    My Assigned Classes & Subjects
                  </CardTitle>
                  <CardDescription>
                    Select an assignment to inspect enrolled students and performance
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={filterYear}
                    onChange={(e) => {
                      setFilterYear(e.target.value);
                      setFilterSemester("");
                    }}
                    className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
                  >
                    <option value="">All Years</option>
                    {uniqueYears.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterSemester}
                    onChange={(e) => setFilterSemester(e.target.value)}
                    className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
                  >
                    <option value="">All Semesters</option>
                    {uniqueSemesters
                      .filter((s) => !filterYear || s.yearId === filterYear)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {filteredAssignments.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No modules or classes are currently assigned to your account.
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {filteredAssignments.map((a) => {
                    const isSelected = selectedAssignment?.id === a.id;
                    return (
                      <div
                        key={a.id}
                        onClick={() => setSelectedAssignmentId(a.id)}
                        className={`cursor-pointer rounded-md border p-3 transition ${
                          isSelected
                            ? "border-primary bg-primary/5"
                            : "border-border hover:bg-muted/30"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-primary">
                            {a.subject_code}
                          </span>
                          <Badge variant="secondary">{a.class_name}</Badge>
                        </div>
                        <p className="mt-1 text-sm font-medium text-foreground">
                          {a.subject_name}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                          <span>
                            {a.academic_year_name} • {a.semester_name}
                          </span>
                          <Link
                            href={`/lecturer/upload?subjectId=${a.subject_id}&classId=${a.class_id}&semesterId=${a.semester_id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-semibold text-primary hover:underline"
                          >
                            Enter Marks
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Roster & Subject Performance for Selected Assignment */}
              {selectedAssignment && (
                <div className="space-y-2 pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      Student Roster & Performance — {selectedAssignment.subject_code} (
                      {selectedAssignment.class_name})
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      {classStudents.length} enrolled students
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-md border border-border">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-border bg-muted/40 uppercase text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2">Student ID</th>
                          <th className="px-3 py-2">Full Name</th>
                          <th className="px-3 py-2">Assessments</th>
                          <th className="px-3 py-2">Weighted Score</th>
                          <th className="px-3 py-2">Projected Grade</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {performanceRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              className="px-3 py-6 text-center text-muted-foreground"
                            >
                              No students enrolled in this class and semester.
                            </td>
                          </tr>
                        ) : (
                          performanceRows.map(({ student, entriesCount, calculated }) => (
                            <tr key={student.student_id}>
                              <td className="px-3 py-2 font-mono font-semibold">
                                {student.username}
                              </td>
                              <td className="px-3 py-2">{student.full_name}</td>
                              <td className="px-3 py-2">{entriesCount} recorded</td>
                              <td className="px-3 py-2 font-semibold">
                                {calculated
                                  ? `${calculated.totalWeightedScore.toFixed(1)}%`
                                  : "No grading config"}
                              </td>
                              <td className="px-3 py-2">
                                {calculated ? (
                                  calculated.isComplete ? (
                                    <Badge
                                      variant={
                                        calculated.status === "Pass"
                                          ? "success"
                                          : "destructive"
                                      }
                                    >
                                      {calculated.letterGrade} ({calculated.status})
                                    </Badge>
                                  ) : (
                                    <Badge variant="warning">
                                      In Progress ({calculated.missingCount} left)
                                    </Badge>
                                  )
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Activities */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Activity className="h-4 w-4 text-primary" />
                Recent Activities
              </CardTitle>
              <CardDescription>
                Your latest result uploads and account events
              </CardDescription>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No recent activity recorded.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {activities.map((act) => (
                    <li key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          {act.action}
                        </span>
                        <Badge variant="secondary">{act.target_table}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {new Date(act.created_at).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
