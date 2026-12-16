import { requireRole } from "@/lib/auth/server";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole(["admin"]);

  return <DashboardShell profile={profile}>{children}</DashboardShell>;
}
