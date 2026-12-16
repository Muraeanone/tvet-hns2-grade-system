import Link from "next/link";
import {
  User,
  GraduationCap,
  Calendar,
  ShieldCheck,
  KeyRound,
  Mail,
  Phone,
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

export default async function StudentProfilePage() {
  const data = await loadStudentPortalData();
  const {
    profile,
    institution,
    currentAcademicYear,
    currentSemester,
    currentEnrollment,
    enrollments,
  } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Student Profile
          </h1>
          <p className="text-sm text-muted-foreground">
            Personal academic record and enrollment details
          </p>
        </div>
        <Link
          href="/change-password"
          className="inline-flex items-center gap-1.5 self-start rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary"
        >
          <KeyRound className="h-3.5 w-3.5" />
          Change Password
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-primary" />
              Personal Information
            </CardTitle>
            <CardDescription>
              Registered student identity and contact details
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Full Name</span>
              <span className="font-semibold text-foreground">{profile.full_name}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Student ID</span>
              <span className="font-mono font-semibold text-foreground">
                {profile.username}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Account Status</span>
              <Badge variant={profile.is_active ? "success" : "destructive"}>
                {profile.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Mail className="h-3.5 w-3.5" /> Email
              </span>
              <span className="text-foreground">
                {profile.contact_email || "Not provided"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Phone className="h-3.5 w-3.5" /> Phone
              </span>
              <span className="text-foreground">{profile.phone || "Not provided"}</span>
            </div>
          </CardContent>
        </Card>

        {/* Current Academic Placement */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-4 w-4 text-primary" />
              Academic Placement
            </CardTitle>
            <CardDescription>
              {institution.institution} • {institution.department}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Program</span>
              <span className="font-semibold text-foreground">
                {institution.program}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Current Academic Year</span>
              <span className="font-medium text-foreground">
                {currentAcademicYear?.name ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Current Semester</span>
              <span className="font-medium text-foreground">
                {currentSemester?.name ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Assigned Level</span>
              <span className="font-medium text-foreground">
                {currentEnrollment
                  ? `${currentEnrollment.levelCode} — ${currentEnrollment.levelName}`
                  : "Unassigned"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Assigned Class</span>
              <span className="font-semibold text-foreground">
                {currentEnrollment?.className ?? "Unassigned"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Enrollment History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="h-4 w-4 text-primary" />
            Enrollment History
          </CardTitle>
          <CardDescription>
            All class and semester enrollments linked to your student account
          </CardDescription>
        </CardHeader>
        <CardContent>
          {enrollments.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No enrollment records found. Contact your administrator if you have not been assigned to a class yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Academic Year</th>
                    <th className="px-4 py-3 font-medium">Semester</th>
                    <th className="px-4 py-3 font-medium">Level</th>
                    <th className="px-4 py-3 font-medium">Class</th>
                    <th className="px-4 py-3 font-medium">Enrolled Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {enrollments.map((enr) => (
                    <tr key={enr.id}>
                      <td className="px-4 py-3 font-medium">{enr.academicYearName}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span>{enr.semesterName}</span>
                          {enr.isCurrentSemester && (
                            <Badge variant="default">Current</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {enr.levelCode} — {enr.levelName}
                      </td>
                      <td className="px-4 py-3 font-medium">{enr.className}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(enr.enrolledAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 rounded-md border border-border bg-secondary/30 px-4 py-3 text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
        <span>
          Your profile and academic records are strictly isolated to your account ({profile.username}) via Row-Level Security.
        </span>
      </div>
    </div>
  );
}
