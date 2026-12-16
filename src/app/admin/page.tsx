import Link from "next/link";
import {
  Users,
  GraduationCap,
  BookOpen,
  School,
  Calendar,
  Sliders,
  UserCog,
  Settings,
  ArrowRight,
  Activity,
  Eye,
  EyeOff,
  CheckSquare,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const QUICK_LINKS = [
  {
    title: "Result Approvals",
    description: "Review, approve, reject, and publish submitted marks",
    href: "/admin/results",
    icon: CheckSquare,
  },
  {
    title: "Classes & Students",
    description: "Manage student enrollments, IDs, and bulk imports",
    href: "/admin/students",
    icon: Users,
  },
  {
    title: "Subjects & Assignments",
    description: "Manage HNS2 modules and assign lecturers",
    href: "/admin/subjects",
    icon: BookOpen,
  },
  {
    title: "Academic Terms",
    description: "Configure academic years, semesters, and levels",
    href: "/admin/academic",
    icon: Calendar,
  },
  {
    title: "Lecturer Management",
    description: "Manage lecturer accounts, assignments, and resets",
    href: "/admin/users",
    icon: UserCog,
  },
  {
    title: "Grading Config",
    description: "Set assessment weights, pass marks, and scales",
    href: "/admin/grading",
    icon: Sliders,
  },
  {
    title: "System Settings",
    description: "Control result visibility and view audit logs",
    href: "/admin/settings",
    icon: Settings,
  },
];

export default async function AdminDashboardPage() {
  const profile = await requireRole(["admin"]);
  const supabase = createClient();

  const [
    { count: totalStudents },
    { count: activeStudents },
    { count: totalLecturers },
    { count: activeLecturers },
    { count: totalSubjects },
    { count: activeSubjects },
    { count: totalClasses },
    { count: pendingApprovals },
    { data: currentSemester },
    { data: activeGrading },
    { data: visibilitySetting },
    { data: recentLogs },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "student"),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "student")
      .eq("is_active", true),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "lecturer"),
    supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "lecturer")
      .eq("is_active", true),
    supabase.from("subjects").select("*", { count: "exact", head: true }),
    supabase
      .from("subjects")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true),
    supabase.from("classes").select("*", { count: "exact", head: true }),
    supabase
      .from("results")
      .select("*", { count: "exact", head: true })
      .eq("status", "submitted"),
    supabase
      .from("semesters")
      .select("name, academic_years(name)")
      .eq("is_current", true)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("grading_configs")
      .select("name, pass_mark_total")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("system_settings")
      .select("value")
      .eq("key", "results_visible_to_students")
      .maybeSingle(),
    supabase
      .from("audit_logs")
      .select("id, action, target_table, created_at, profiles(full_name, username)")
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const academicYearObj = currentSemester?.academic_years as
    | { name?: string }
    | { name?: string }[]
    | null
    | undefined;
  const academicYearName = Array.isArray(academicYearObj)
    ? academicYearObj[0]?.name
    : academicYearObj?.name;

  const resultsVisible =
    (visibilitySetting?.value as { enabled?: boolean } | null)?.enabled !== false;

  const stats = [
    {
      label: "Students",
      value: totalStudents ?? 0,
      subtext: `${activeStudents ?? 0} active accounts`,
      icon: GraduationCap,
    },
    {
      label: "Lecturers",
      value: totalLecturers ?? 0,
      subtext: `${activeLecturers ?? 0} active accounts`,
      icon: Users,
    },
    {
      label: "Subjects / Modules",
      value: totalSubjects ?? 0,
      subtext: `${activeSubjects ?? 0} active modules`,
      icon: BookOpen,
    },
    {
      label: "Classes",
      value: totalClasses ?? 0,
      subtext: "Configured HNS2 classes",
      icon: School,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Administrator Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Welcome back, {profile.full_name} ({profile.username})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/results">
            <Badge variant={(pendingApprovals ?? 0) > 0 ? "warning" : "secondary"}>
              {pendingApprovals ?? 0} Pending Result(s)
            </Badge>
          </Link>
          <Badge variant="default">
            {currentSemester
              ? `${academicYearName ?? "Current Year"} • ${currentSemester.name}`
              : "No Active Semester"}
          </Badge>
          <Badge variant={resultsVisible ? "success" : "warning"} className="gap-1">
            {resultsVisible ? (
              <>
                <Eye className="h-3 w-3" /> Results Visible
              </>
            ) : (
              <>
                <EyeOff className="h-3 w-3" /> Results Hidden
              </>
            )}
          </Badge>
          {activeGrading && (
            <Badge variant="secondary">
              Pass Mark: {activeGrading.pass_mark_total}%
            </Badge>
          )}
        </div>
      </div>

      {/* Overview Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">
                  {stat.value}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stat.subtext}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Management Sections & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-base font-semibold text-foreground">
            Administration Sections
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} className="group">
                  <Card className="h-full transition hover:border-primary/40 hover:shadow-md">
                    <CardHeader className="flex flex-row items-start justify-between space-y-0">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <CardTitle className="text-sm font-semibold group-hover:text-primary">
                            {item.title}
                          </CardTitle>
                          <CardDescription className="mt-1">
                            {item.description}
                          </CardDescription>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
                    </CardHeader>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">
            Recent Activity
          </h2>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Activity className="h-4 w-4 text-primary" />
                Latest Audit Events
              </CardTitle>
              <CardDescription>
                Recorded system actions and logins
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!recentLogs || recentLogs.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No activity recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {recentLogs.map((log) => {
                    const actorObj = log.profiles as
                      | { full_name?: string; username?: string }
                      | { full_name?: string; username?: string }[]
                      | null
                      | undefined;
                    const actor = Array.isArray(actorObj)
                      ? actorObj[0]
                      : actorObj;

                    return (
                      <li key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">
                            {log.action}
                          </span>
                          <Badge variant="secondary">{log.target_table}</Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {actor?.full_name ?? "System"} •{" "}
                          {new Date(log.created_at).toLocaleString()}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
