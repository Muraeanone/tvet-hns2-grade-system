import type { UserRole } from "@/types/database";

export const ROLE_HOME_PATH: Record<UserRole, string> = {
  student: "/student",
  lecturer: "/lecturer",
  admin: "/admin",
};

export function usernameToInternalEmail(
  rawUsername: string,
  domain = process.env.NEXT_PUBLIC_INTERNAL_AUTH_DOMAIN || "hns2.local"
): string {
  const cleaned = rawUsername.trim().toLowerCase();
  if (!cleaned) {
    throw new Error("Username or Student ID cannot be empty.");
  }
  if (cleaned.includes("@")) {
    return cleaned;
  }
  const sanitized = cleaned.replace(/[^a-z0-9._-]/g, "");
  if (!sanitized) {
    throw new Error("Username contains no valid characters.");
  }
  return `${sanitized}@${domain}`;
}

export function canRoleAccessPath(role: UserRole, pathname: string): boolean {
  if (pathname.startsWith("/admin")) {
    return role === "admin";
  }
  if (pathname.startsWith("/lecturer")) {
    return role === "lecturer";
  }
  if (pathname.startsWith("/student")) {
    return role === "student";
  }
  return true;
}
