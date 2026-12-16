"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ROLE_HOME_PATH } from "@/lib/auth/rbac";
import { logAuditEvent } from "@/lib/auth/server";
import type { UserRole } from "@/types/database";

const passwordSchema = z
  .object({
    password: z.string().min(8, "New password must be at least 8 characters."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export interface ChangePasswordState {
  error: string | null;
}

export async function changePasswordAction(
  _prevState: ChangePasswordState,
  formData: FormData
): Promise<ChangePasswordState> {
  const parsed = passwordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid password input.",
    };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { error: updateAuthError } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (updateAuthError) {
    return { error: updateAuthError.message };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", user.id)
    .select("role")
    .single();

  if (profileError || !profile) {
    return { error: "Password updated, but failed to update profile status." };
  }

  await logAuditEvent({
    actorId: user.id,
    action: "PASSWORD_CHANGED",
    targetTable: "profiles",
    targetId: user.id,
  });

  redirect(ROLE_HOME_PATH[profile.role as UserRole]);
}
