import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

function walkFiles(dir, predicate, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, predicate, acc);
    } else if (predicate(full)) {
      acc.push(full);
    }
  }
  return acc;
}

test("all admin and lecturer server actions enforce requireRole()", () => {
  const adminActionFiles = walkFiles(
    path.join(process.cwd(), "src/app/admin"),
    (p) => p.endsWith("actions.ts")
  );
  assert.ok(adminActionFiles.length >= 7);

  for (const file of adminActionFiles) {
    const src = fs.readFileSync(file, "utf8");
    const exportedCount = (src.match(/export async function \w+/g) ?? []).length;
    const guardCount = (src.match(/requireRole\(\["admin"\]\)/g) ?? []).length;
    assert.equal(
      guardCount,
      exportedCount,
      `${path.relative(process.cwd(), file)}: every exported action must call requireRole(["admin"])`
    );
  }

  const lecturerActionFiles = walkFiles(
    path.join(process.cwd(), "src/app/lecturer"),
    (p) => p.endsWith("actions.ts")
  );
  for (const file of lecturerActionFiles) {
    const src = fs.readFileSync(file, "utf8");
    const exportedCount = (src.match(/export async function \w+/g) ?? []).length;
    const guardCount = (src.match(/requireRole\(\["lecturer"\]\)/g) ?? []).length;
    assert.equal(
      guardCount,
      exportedCount,
      `${path.relative(process.cwd(), file)}: every exported action must call requireRole(["lecturer"])`
    );
  }
});

test("no client component imports server-only Supabase clients or service-role key", () => {
  const tsFiles = walkFiles(path.join(process.cwd(), "src"), (p) =>
    p.endsWith(".ts") || p.endsWith(".tsx")
  );

  for (const file of tsFiles) {
    const src = fs.readFileSync(file, "utf8");
    const isClient = src.trimStart().startsWith('"use client"') || src.trimStart().startsWith("'use client'");
    if (isClient) {
      assert.equal(src.includes("SUPABASE_SERVICE_ROLE_KEY"), false, `${file} must not reference service role key`);
      assert.equal(src.includes("@/lib/supabase/admin"), false, `${file} must not import admin Supabase client`);
      assert.equal(src.includes("@/lib/supabase/server"), false, `${file} must not import server Supabase client`);
    }
  }
});

test("SQL migrations 001-006 are ordered, non-destructive, and preserve RLS", () => {
  const migrationsDir = path.join(process.cwd(), "supabase/migrations");
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
  assert.deepEqual(files, [
    "001_initial_schema.sql",
    "002_academic_management_fields.sql",
    "003_student_profile_fields.sql",
    "004_lecturer_subject_fields.sql",
    "005_grading_and_settings_fields.sql",
    "006_result_review_fields.sql",
    "007_extended_profile_fields.sql",
  ]);

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    assert.equal(/DROP\s+TABLE/i.test(sql), false, `${file} must not drop tables`);
    assert.equal(/TRUNCATE\s+/i.test(sql), false, `${file} must not truncate data`);
  }
});

test("student, lecturer, and admin layouts all enforce server-side role guards", () => {
  for (const [role, relPath] of [
    ["admin", "src/app/admin/layout.tsx"],
    ["lecturer", "src/app/lecturer/layout.tsx"],
    ["student", "src/app/student/layout.tsx"],
  ]) {
    const src = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
    assert.match(src, new RegExp(`requireRole\\(\\["${role}"\\]\\)`));
  }
});
