import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/server";
import { ROLE_HOME_PATH } from "@/lib/auth/rbac";

export default async function HomePage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }
  redirect(ROLE_HOME_PATH[profile.role]);
}
