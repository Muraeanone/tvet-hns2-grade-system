#!/usr/bin/env node
/**
 * Bootstrap script to create the initial Administrator account securely.
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local or env.
 *
 * Usage:
 *   node scripts/create-admin.mjs <username> "<Full Name>" <password>
 * Example:
 *   node scripts/create-admin.mjs ADMIN-01 "Department Head" "StrongPass123!"
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvLocal();

const [, , rawUsername, fullName, password] = process.argv;

if (!rawUsername || !fullName || !password) {
  console.error(
    'Usage: node scripts/create-admin.mjs <username> "<Full Name>" <password>'
  );
  process.exit(1);
}

if (password.length < 8) {
  console.error("Error: Password must be at least 8 characters.");
  process.exit(1);
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const domain = process.env.NEXT_PUBLIC_INTERNAL_AUTH_DOMAIN || "hns2.local";

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Error: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local."
  );
  process.exit(1);
}

const username = rawUsername.trim().toUpperCase();
const sanitized = username.toLowerCase().replace(/[^a-z0-9._-]/g, "");
const authEmail = username.includes("@")
  ? username.toLowerCase()
  : `${sanitized}@${domain}`;

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const { data: authData, error: authError } =
    await supabase.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
    });

  if (authError || !authData.user) {
    console.error("Failed to create auth user:", authError?.message);
    process.exit(1);
  }

  const { error: profileError } = await supabase.from("profiles").insert({
    id: authData.user.id,
    username,
    full_name: fullName.trim(),
    role: "admin",
    is_active: true,
    must_change_password: false,
  });

  if (profileError) {
    await supabase.auth.admin.deleteUser(authData.user.id);
    console.error("Failed to create admin profile:", profileError.message);
    process.exit(1);
  }

  console.log(`Admin account created successfully.`);
  console.log(`Username: ${username}`);
  console.log(`Role: admin`);
}

main();
