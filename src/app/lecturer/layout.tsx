import { requireRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function LecturerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole(["lecturer"]);

  return <DashboardShell profile={profile}>{children}</DashboardShell>;
}
