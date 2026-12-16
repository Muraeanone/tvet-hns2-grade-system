import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ROLE_HOME_PATH } from "@/lib/auth/rbac";
import type { Profile, UserRole } from "@/types/database";

export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || !profile.is_active) {
    return null;
  }

  return profile as Profile;
}

export async function requireRole(allowedRoles: UserRole[]): Promise<Profile> {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/login");
  }

  if (profile.must_change_password) {
    redirect("/change-password");
  }

  if (!allowedRoles.includes(profile.role)) {
    redirect(ROLE_HOME_PATH[profile.role]);
  }

  return profile;
}

export async function logAuditEvent(params: {
  actorId: string;
  action: string;
  targetTable: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
}) {
  const supabase = createClient();
  const { error } = await supabase.from("audit_logs").insert({
    actor_id: params.actorId,
    action: params.action,
    target_table: params.targetTable,
    target_id: params.targetId ?? null,
    details: params.details ?? {},
  });

  if (error) {
    console.error("Failed to write audit log:", error.message);
  }
}
