import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

function loadTsModule(relPath) {
  const fullPath = path.join(process.cwd(), relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const mod = { exports: {} };
  const fn = new vm.Script(outputText, { filename: fullPath });
  fn.runInNewContext({ module: mod, exports: mod.exports, process });
  return mod.exports;
}

const {
  validateMarkEntry,
  canLecturerTransitionStatus,
  findDuplicateStudentIds,
} = loadTsModule("src/lib/results/validation.ts");

const { canRoleAccessPath } = loadTsModule("src/lib/auth/rbac.ts");

test("validateMarkEntry enforces 0 <= marks <= maxMarks", () => {
  assert.equal(validateMarkEntry(0, 50).valid, true);
  assert.equal(validateMarkEntry(50, 50).valid, true);
  assert.equal(validateMarkEntry(23.5, 50).valid, true);
  assert.equal(validateMarkEntry(-1, 50).valid, false);
  assert.equal(validateMarkEntry(51, 50).valid, false);
  assert.equal(validateMarkEntry(Number.NaN, 50).valid, false);
});

test("canLecturerTransitionStatus enforces draft/submitted/approved/published workflow", () => {
  // Draft -> Submitted allowed
  assert.equal(
    canLecturerTransitionStatus("draft", "submitted", false).allowed,
    true
  );

  // Draft -> Published blocked when lecturerDirectPublish is false
  assert.equal(
    canLecturerTransitionStatus("draft", "published", false).allowed,
    false
  );

  // Draft -> Published allowed when lecturerDirectPublish is true
  assert.equal(
    canLecturerTransitionStatus("draft", "published", true).allowed,
    true
  );

  // Lecturer cannot self-approve
  assert.equal(
    canLecturerTransitionStatus("submitted", "approved", true).allowed,
    false
  );

  // Approved or published results are locked for lecturers
  assert.equal(
    canLecturerTransitionStatus("approved", "draft", true).allowed,
    false
  );
  assert.equal(
    canLecturerTransitionStatus("published", "submitted", true).allowed,
    false
  );
});

test("findDuplicateStudentIds detects case-insensitive duplicate IDs", () => {
  const dups = findDuplicateStudentIds([
    "HNS2-2026-001",
    "hns2-2026-002",
    "hns2-2026-001",
  ]);
  assert.equal(dups.has("HNS2-2026-001"), true);
  assert.equal(dups.has("HNS2-2026-002"), false);
});

test("canRoleAccessPath restricts lecturer routes strictly to lecturers", () => {
  assert.equal(canRoleAccessPath("lecturer", "/lecturer"), true);
  assert.equal(canRoleAccessPath("lecturer", "/lecturer/upload"), true);
  assert.equal(canRoleAccessPath("student", "/lecturer/upload"), false);
  assert.equal(canRoleAccessPath("admin", "/lecturer/upload"), false);
  assert.equal(canRoleAccessPath("lecturer", "/admin"), false);
});
