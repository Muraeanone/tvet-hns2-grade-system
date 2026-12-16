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
  canAdminTransitionResult,
  canAdminUnpublishResult,
  validateRejectionReason,
} = loadTsModule("src/lib/results/admin-workflow.ts");

const { canRoleAccessPath } = loadTsModule("src/lib/auth/rbac.ts");

test("canAdminTransitionResult enforces approval workflow and blocks duplicates", () => {
  // Submitted or rejected can be approved
  assert.equal(canAdminTransitionResult("submitted", "approved").allowed, true);
  assert.equal(canAdminTransitionResult("rejected", "approved").allowed, true);

  // Duplicate approval, draft approval, and published re-approval are blocked
  assert.equal(canAdminTransitionResult("approved", "approved").allowed, false);
  assert.equal(canAdminTransitionResult("draft", "approved").allowed, false);
  assert.equal(canAdminTransitionResult("published", "approved").allowed, false);
});

test("canAdminTransitionResult enforces rejection and correction workflow", () => {
  // Submitted or approved can be rejected back to lecturer
  assert.equal(canAdminTransitionResult("submitted", "rejected").allowed, true);
  assert.equal(canAdminTransitionResult("approved", "rejected").allowed, true);

  // Draft and published cannot be directly rejected
  assert.equal(canAdminTransitionResult("draft", "rejected").allowed, false);
  assert.equal(canAdminTransitionResult("published", "rejected").allowed, false);
});

test("validateRejectionReason requires a clear explanation (>= 5 chars)", () => {
  assert.equal(validateRejectionReason("").valid, false);
  assert.equal(validateRejectionReason("  no  ").valid, false);
  assert.equal(validateRejectionReason("Marks exceed max").valid, true);
});

test("publishing and unpublishing permissions strictly enforce approved -> published lifecycle", () => {
  assert.equal(canAdminTransitionResult("approved", "published").allowed, true);
  assert.equal(canAdminTransitionResult("draft", "published").allowed, false);
  assert.equal(canAdminTransitionResult("submitted", "published").allowed, false);
  assert.equal(canAdminTransitionResult("rejected", "published").allowed, false);
  assert.equal(canAdminTransitionResult("published", "published").allowed, false);

  assert.equal(canAdminUnpublishResult("published").allowed, true);
  assert.equal(canAdminUnpublishResult("approved").allowed, false);
  assert.equal(canAdminUnpublishResult("submitted").allowed, false);
});

test("canRoleAccessPath blocks non-admin roles from /admin/results", () => {
  assert.equal(canRoleAccessPath("admin", "/admin/results"), true);
  assert.equal(canRoleAccessPath("lecturer", "/admin/results"), false);
  assert.equal(canRoleAccessPath("student", "/admin/results"), false);
});

test("RLS and server actions enforce student visibility, admin role guard, and audit logging", () => {
  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/001_initial_schema.sql"),
    "utf8"
  );
  assert.match(schemaSql, /status = 'published'/);
  assert.match(schemaSql, /is_results_globally_visible\(\)/);
  assert.match(schemaSql, /results_visible_to_students = true/);

  const actionsTs = fs.readFileSync(
    path.join(process.cwd(), "src/app/admin/results/actions.ts"),
    "utf8"
  );
  assert.match(actionsTs, /requireRole\(\["admin"\]\)/);
  assert.match(actionsTs, /RESULTS_APPROVED/);
  assert.match(actionsTs, /RESULTS_REJECTED/);
  assert.match(actionsTs, /RESULTS_PUBLISHED/);
  assert.match(actionsTs, /RESULTS_UNPUBLISHED/);
  assert.equal(actionsTs.includes("SUPABASE_SERVICE_ROLE_KEY"), false);
});

test("visibility controls and lecturer self-approval restrictions are enforced", () => {
  const actionsTs = fs.readFileSync(
    path.join(process.cwd(), "src/app/admin/results/actions.ts"),
    "utf8"
  );
  assert.match(actionsTs, /toggleGlobalVisibilityAction/);
  assert.match(actionsTs, /toggleSemesterVisibilityAction/);
  assert.match(actionsTs, /GLOBAL_VISIBILITY_UPDATED/);
  assert.match(actionsTs, /SEMESTER_VISIBILITY_UPDATED/);

  const lecturerPage = fs.readFileSync(
    path.join(process.cwd(), "src/app/lecturer/upload/page.tsx"),
    "utf8"
  );
  assert.match(lecturerPage, /review_notes/);

  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/001_initial_schema.sql"),
    "utf8"
  );
  assert.match(schemaSql, /Lecturers update unpublished or rejected results in their scope/);
  assert.match(schemaSql, /status IN \('draft', 'submitted', 'rejected'\)/);
});
