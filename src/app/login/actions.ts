"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ROLE_HOME_PATH, usernameToInternalEmail } from "@/lib/auth/rbac";
import { logAuditEvent } from "@/lib/auth/server";
import type { UserRole } from "@/types/database";

const loginSchema = z.object({
  username: z.string().trim().min(2, "Username or Student ID is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export interface LoginState {
  error: string | null;
}

export async function loginAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid credentials." };
  }

  let authEmail: string;
  try {
    authEmail = usernameToInternalEmail(parsed.data.username);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Invalid username." };
  }

  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: authEmail,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: "Invalid Username/Student ID or password." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active, must_change_password")
    .eq("id", data.user.id)
    .single();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    return { error: "Account profile not found. Contact the administrator." };
  }

  if (!profile.is_active) {
    await supabase.auth.signOut();
    return {
      error: "Your account has been deactivated. Contact the administrator.",
    };
  }

  await logAuditEvent({
    actorId: data.user.id,
    action: "LOGIN",
    targetTable: "profiles",
    targetId: data.user.id,
    details: { role: profile.role },
  });

  if (profile.must_change_password) {
    redirect("/change-password");
  }

  redirect(ROLE_HOME_PATH[profile.role as UserRole]);
}
