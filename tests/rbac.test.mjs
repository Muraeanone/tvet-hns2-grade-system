import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

test("SQL migration enables RLS on all 14 core tables", () => {
  const sql = fs.readFileSync(
    path.join(root, "supabase/migrations/001_initial_schema.sql"),
    "utf8"
  );
  const tables = [
    "profiles",
    "academic_years",
    "semesters",
    "levels",
    "classes",
    "student_enrollments",
    "subjects",
    "lecturer_assignments",
    "grading_configs",
    "assessment_configs",
    "grade_scales",
    "results",
    "audit_logs",
    "system_settings",
  ];
  for (const table of tables) {
    assert.match(
      sql,
      new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`),
      `Missing RLS enablement for ${table}`
    );
  }
});

test("Admin Supabase client is strictly guarded with server-only", () => {
  const adminTs = fs.readFileSync(
    path.join(root, "src/lib/supabase/admin.ts"),
    "utf8"
  );
  assert.match(adminTs, /import\s+["']server-only["'];/);
  assert.match(adminTs, /SUPABASE_SERVICE_ROLE_KEY/);
});

test("Browser Supabase client never references SUPABASE_SERVICE_ROLE_KEY", () => {
  const clientTs = fs.readFileSync(
    path.join(root, "src/lib/supabase/client.ts"),
    "utf8"
  );
  assert.doesNotMatch(clientTs, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(clientTs, /NEXT_PUBLIC_SUPABASE_ANON_KEY/);
});
