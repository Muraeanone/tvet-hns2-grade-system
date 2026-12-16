import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase client with Service Role privileges.
 * Strictly guarded with `server-only` so it can NEVER be bundled into client code.
 * Use ONLY in trusted admin server actions (e.g., creating auth users, resetting passwords).
 */
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables."
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
