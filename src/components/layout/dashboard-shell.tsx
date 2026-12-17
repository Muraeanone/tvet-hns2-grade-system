"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Cpu,
  LayoutDashboard,
  FileSpreadsheet,
  Upload,
  Users,
  BookOpen,
  Calendar,
  Sliders,
  Settings,
  UserCog,
  KeyRound,
  LogOut,
  Menu,
  X,
  CheckSquare,
  UserCheck,
} from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import type { Profile, UserRole } from "@/types/database";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  student: [
    { label: "Dashboard", href: "/student", icon: LayoutDashboard },
    { label: "My Results", href: "/student/results", icon: FileSpreadsheet },
    { label: "My Profile", href: "/student/profile", icon: UserCheck },
    { label: "Change Password", href: "/change-password", icon: KeyRound },
  ],
  lecturer: [
    { label: "Dashboard", href: "/lecturer", icon: LayoutDashboard },
    { label: "Upload Results", href: "/lecturer/upload", icon: Upload },
    { label: "Change Password", href: "/change-password", icon: KeyRound },
  ],
  admin: [
    { label: "Admin Dashboard", href: "/admin", icon: LayoutDashboard },
    { label: "Result Approvals", href: "/admin/results", icon: CheckSquare },
    { label: "Classes & Students", href: "/admin/students", icon: Users },
    { label: "Subjects & Assignments", href: "/admin/subjects", icon: BookOpen },
    { label: "Academic Terms", href: "/admin/academic", icon: Calendar },
    { label: "Lecturer Management", href: "/admin/users", icon: UserCog },
    { label: "Grading Config", href: "/admin/grading", icon: Sliders },
    { label: "System Settings", href: "/admin/settings", icon: Settings },
  ],
};

const ROLE_BADGE: Record<UserRole, string> = {
  student: "Student",
  lecturer: "Lecturer",
  admin: "Administrator",
};

export function DashboardShell({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navItems = NAV_BY_ROLE[profile.role];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-card px-4 py-5">
      <div>
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <img
            src="/logo.webp"
            alt="Admas University"
            className="h-9 w-9 rounded-full object-contain"
          />
          <div>
            <p className="text-sm font-bold leading-tight text-foreground">
              Admas University
            </p>
            <p className="text-xs text-muted-foreground">TVET HNS Portal</p>
          </div>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border pt-4">
        <div className="mb-3 px-2">
          <p className="truncate text-sm font-semibold text-foreground">
            {profile.full_name}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {profile.username} • {ROLE_BADGE[profile.role]}
          </p>
        </div>
        <form action={signOutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-destructive transition hover:bg-destructive/10"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-border md:block">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-border bg-card">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 rounded-md p-1 text-muted-foreground hover:bg-muted"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        <header className="no-print flex h-14 items-center justify-between border-b border-border bg-card px-4 md:hidden">
          <div className="flex items-center gap-2">
            <img
              src="/logo.webp"
              alt="Admas University"
              className="h-7 w-7 rounded-full object-contain"
            />
            <span className="text-sm font-bold">Admas University</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="rounded-md p-1.5 text-foreground hover:bg-muted"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
