"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent } from "@/lib/auth/server";

export async function signOutAction() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    await logAuditEvent({
      actorId: user.id,
      action: "LOGOUT",
      targetTable: "profiles",
      targetId: user.id,
    });
  }

  await supabase.auth.signOut();
  redirect("/login");
}
