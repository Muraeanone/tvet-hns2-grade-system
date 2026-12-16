import Link from "next/link";
import {
  BookOpen,
  FileCheck2,
  TrendingUp,
  Award,
  ArrowRight,
  Clock,
  GraduationCap,
  EyeOff,
  UserCheck,
} from "lucide-react";
import { loadStudentPortalData } from "@/lib/student/portal-data";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function StudentDashboardPage() {
  const data = await loadStudentPortalData();
  const {
    profile,
    globalResultsVisible,
    currentAcademicYear,
    currentSemester,
    currentEnrollment,
    summaries,
    overall,
    recentActivities,
  } = data;

  return (
    <div className="space-y-6">
      {/* Personalized Welcome Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Welcome, {profile.full_name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Student ID:{" "}
            <span className="font-mono font-semibold text-foreground">
              {profile.username}
            </span>{" "}
            • {data.institution.department} ({data.institution.program})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">
            {currentAcademicYear?.name ?? "No Active Year"} •{" "}
            {currentSemester?.name ?? "No Active Semester"}
          </Badge>
          <Badge variant="secondary">
            {currentEnrollment
              ? `${currentEnrollment.levelCode} • ${currentEnrollment.className}`
              : "Unassigned Class"}
          </Badge>
        </div>
      </div>

      {!globalResultsVisible && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              Result publishing is currently paused by the administration
            </p>
            <p className="text-xs text-amber-800">
              Published grades will appear here automatically once visibility is enabled.
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Enrolled Subjects
            </CardTitle>
            <BookOpen className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{overall.enrolledSubjectsCount}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {currentEnrollment
                ? `${currentEnrollment.levelName}`
                : "Pending class enrollment"}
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
            <div className="text-3xl font-bold text-emerald-700">
              {overall.publishedAssessmentsCount}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Approved &amp; released results only
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Overall Performance
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {overall.overallAverage !== null ? `${overall.overallAverage}%` : "—"}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {overall.completedSubjectsCount > 0
                ? `Average across ${overall.completedSubjectsCount} completed subject(s)`
                : "Awaiting full assessment completion"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Subject Outcomes
            </CardTitle>
            <Award className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2 text-2xl font-bold">
              <span className="text-emerald-700">{overall.passedCount} Pass</span>
              <span className="text-sm font-normal text-muted-foreground">/</span>
              <span className="text-destructive">{overall.failedCount} Fail</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {overall.incompleteCount} subject(s) in progress
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content: Subject Progress + Recent Activities */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Subject Performance Overview</CardTitle>
              <CardDescription>
                Weighted progress based strictly on published assessments
              </CardDescription>
            </div>
            <Link
              href="/student/results"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View Full Results
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {summaries.length === 0 ? (
              <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                No enrolled subjects or published results found for your account yet.
              </div>
            ) : (
              <div className="space-y-4">
                {summaries.map((sub) => {
                  const pct = Math.min(100, Math.max(0, sub.grade.totalWeightedScore));
                  const barColor =
                    sub.grade.status === "Pass"
                      ? "bg-emerald-600"
                      : sub.grade.status === "Fail"
                      ? "bg-destructive"
                      : "bg-primary";

                  return (
                    <div key={`${sub.subjectId}-${sub.semesterId}`} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-semibold text-foreground">
                            {sub.subjectCode}
                          </span>{" "}
                          <span className="text-muted-foreground">
                            — {sub.subjectName}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">
                            {sub.grade.totalWeightedScore}%
                          </span>
                          <Badge
                            variant={
                              sub.grade.status === "Pass"
                                ? "success"
                                : sub.grade.status === "Fail"
                                ? "destructive"
                                : "secondary"
                            }
                          >
                            {sub.grade.isComplete
                              ? `${sub.grade.letterGrade} • ${sub.grade.status}`
                              : `In Progress (${sub.publishedAssessmentsCount}/${sub.totalConfiguredAssessments})`}
                          </Badge>
                        </div>
                      </div>
                      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-primary" />
                Recent Academic Activities
              </CardTitle>
              <CardDescription>
                Latest published assessment marks
              </CardDescription>
            </CardHeader>
            <CardContent>
              {recentActivities.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No published assessments yet.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {recentActivities.map((act) => (
                    <li key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          {act.subjectCode} • {act.assessmentTitle}
                        </span>
                        <Badge variant="success">
                          {act.marksObtained} / {act.maxMarks}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {act.semesterName} • Published{" "}
                        {new Date(act.updatedAt).toLocaleDateString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <GraduationCap className="h-4 w-4 text-primary" />
                Quick Links
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              <Link
                href="/student/results"
                className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary"
              >
                <span>View Academic Results &amp; Printable Report</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/student/profile"
                className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary"
              >
                <span className="flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-primary" />
                  View My Student Profile
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
