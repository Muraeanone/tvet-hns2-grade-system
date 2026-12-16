import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const moduleCache = new Map();

function loadTsModule(relPath) {
  if (moduleCache.has(relPath)) return moduleCache.get(relPath);
  const fullPath = path.join(process.cwd(), relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const mod = { exports: {} };
  moduleCache.set(relPath, mod.exports);

  function customRequire(specifier) {
    if (specifier.startsWith("@/")) {
      const target = `src/${specifier.slice(2)}.ts`;
      return loadTsModule(target);
    }
    throw new Error(`Unexpected require in test: ${specifier}`);
  }

  const fn = new vm.Script(outputText, { filename: fullPath });
  fn.runInNewContext({
    module: mod,
    exports: mod.exports,
    require: customRequire,
    process,
  });
  return mod.exports;
}

const { canRoleAccessPath } = loadTsModule("src/lib/auth/rbac.ts");
const { computeStudentSubjectSummaries } = loadTsModule("src/lib/student/summary.ts");

test("canRoleAccessPath enforces student route permissions and blocks non-students", () => {
  assert.equal(canRoleAccessPath("student", "/student"), true);
  assert.equal(canRoleAccessPath("student", "/student/results"), true);
  assert.equal(canRoleAccessPath("student", "/student/profile"), true);

  assert.equal(canRoleAccessPath("student", "/admin"), false);
  assert.equal(canRoleAccessPath("student", "/lecturer"), false);
  assert.equal(canRoleAccessPath("lecturer", "/student/results"), false);
  assert.equal(canRoleAccessPath("admin", "/student/results"), false);
});

test("computeStudentSubjectSummaries excludes draft/submitted/approved/rejected results and respects visibility flags", () => {
  const baseParams = {
    subjects: [
      {
        id: "sub-1",
        code: "HNS201",
        name: "Routing & Switching",
        level_id: "lvl-1",
        semester_id: "sem-1",
        credit_hours: 4,
        is_active: true,
        created_at: "",
      },
    ],
    semesters: [
      {
        id: "sem-1",
        name: "Semester 1",
        academic_year_id: "yr-1",
        results_visible_to_students: true,
      },
    ],
    academicYears: [{ id: "yr-1", name: "2026/2027" }],
    classes: [{ id: "cls-1", name: "HNS2-A", level_id: "lvl-1" }],
    enrollments: [{ class_id: "cls-1", semester_id: "sem-1" }],
    gradingConfigs: [
      {
        id: "gc-1",
        name: "Default",
        semester_id: "sem-1",
        level_id: "lvl-1",
        pass_mark_total: 50,
        is_active: true,
        created_at: "",
      },
    ],
    assessmentConfigs: [
      {
        id: "ac-1",
        grading_config_id: "gc-1",
        assessment_type: "midterm",
        title: "Midterm",
        max_marks: 40,
        weight_percentage: 40,
        sort_order: 1,
        is_active: true,
        created_at: "",
      },
      {
        id: "ac-2",
        grading_config_id: "gc-1",
        assessment_type: "final",
        title: "Final Exam",
        max_marks: 60,
        weight_percentage: 60,
        sort_order: 2,
        is_active: true,
        created_at: "",
      },
    ],
    gradeScales: [
      {
        id: "gs-1",
        grading_config_id: "gc-1",
        letter_grade: "A",
        min_percentage: 85,
        max_percentage: 100,
        status_label: "Pass",
        created_at: "",
      },
      {
        id: "gs-2",
        grading_config_id: "gc-1",
        letter_grade: "B",
        min_percentage: 70,
        max_percentage: 84.99,
        status_label: "Pass",
        created_at: "",
      },
      {
        id: "gs-3",
        grading_config_id: "gc-1",
        letter_grade: "F",
        min_percentage: 0,
        max_percentage: 49.99,
        status_label: "Fail",
        created_at: "",
      },
    ],
  };

  // 1. Draft/submitted/approved/rejected results must never appear
  const withUnpublished = computeStudentSubjectSummaries({
    ...baseParams,
    globalResultsVisible: true,
    publishedResults: [
      {
        id: "r-1",
        student_id: "stu-1",
        subject_id: "sub-1",
        class_id: "cls-1",
        semester_id: "sem-1",
        assessment_config_id: "ac-1",
        marks_obtained: 36,
        status: "approved",
        remarks: null,
        uploaded_by: null,
        approved_by: null,
        created_at: "",
        updated_at: "",
      },
    ],
  });

  assert.equal(withUnpublished.overall.publishedAssessmentsCount, 0);
  assert.equal(withUnpublished.summaries[0].grade.status, "Incomplete");
  assert.equal(withUnpublished.summaries[0].grade.letterGrade, "N/A");

  // 2. When global visibility is false, even published results are hidden
  const withGlobalHidden = computeStudentSubjectSummaries({
    ...baseParams,
    globalResultsVisible: false,
    publishedResults: [
      {
        id: "r-2",
        student_id: "stu-1",
        subject_id: "sub-1",
        class_id: "cls-1",
        semester_id: "sem-1",
        assessment_config_id: "ac-1",
        marks_obtained: 36,
        status: "published",
        remarks: null,
        uploaded_by: null,
        approved_by: null,
        created_at: "",
        updated_at: "",
      },
    ],
  });

  assert.equal(withGlobalHidden.overall.publishedAssessmentsCount, 0);
});

test("computeStudentSubjectSummaries accurately calculates weighted grades and overall academic report metrics", () => {
  const result = computeStudentSubjectSummaries({
    globalResultsVisible: true,
    subjects: [
      {
        id: "sub-1",
        code: "HNS201",
        name: "Routing & Switching",
        level_id: "lvl-1",
        semester_id: "sem-1",
        credit_hours: 4,
        is_active: true,
        created_at: "",
      },
    ],
    semesters: [
      {
        id: "sem-1",
        name: "Semester 1",
        academic_year_id: "yr-1",
        results_visible_to_students: true,
      },
    ],
    academicYears: [{ id: "yr-1", name: "2026/2027" }],
    classes: [{ id: "cls-1", name: "HNS2-A", level_id: "lvl-1" }],
    enrollments: [{ class_id: "cls-1", semester_id: "sem-1" }],
    gradingConfigs: [
      {
        id: "gc-1",
        name: "Default",
        semester_id: "sem-1",
        level_id: "lvl-1",
        pass_mark_total: 50,
        is_active: true,
        created_at: "",
      },
    ],
    assessmentConfigs: [
      {
        id: "ac-1",
        grading_config_id: "gc-1",
        assessment_type: "midterm",
        title: "Midterm",
        max_marks: 40,
        weight_percentage: 40,
        sort_order: 1,
        is_active: true,
        created_at: "",
      },
      {
        id: "ac-2",
        grading_config_id: "gc-1",
        assessment_type: "final",
        title: "Final Exam",
        max_marks: 60,
        weight_percentage: 60,
        sort_order: 2,
        is_active: true,
        created_at: "",
      },
    ],
    gradeScales: [
      {
        id: "gs-1",
        grading_config_id: "gc-1",
        letter_grade: "A",
        min_percentage: 85,
        max_percentage: 100,
        status_label: "Pass",
        created_at: "",
      },
    ],
    publishedResults: [
      {
        id: "r-1",
        student_id: "stu-1",
        subject_id: "sub-1",
        class_id: "cls-1",
        semester_id: "sem-1",
        assessment_config_id: "ac-1",
        marks_obtained: 36,
        status: "published",
        remarks: null,
        uploaded_by: null,
        approved_by: null,
        created_at: "",
        updated_at: "",
      },
      {
        id: "r-2",
        student_id: "stu-1",
        subject_id: "sub-1",
        class_id: "cls-1",
        semester_id: "sem-1",
        assessment_config_id: "ac-2",
        marks_obtained: 54,
        status: "published",
        remarks: null,
        uploaded_by: null,
        approved_by: null,
        created_at: "",
        updated_at: "",
      },
    ],
  });

  assert.equal(result.summaries.length, 1);
  assert.equal(result.summaries[0].grade.totalWeightedScore, 90);
  assert.equal(result.summaries[0].grade.letterGrade, "A");
  assert.equal(result.summaries[0].grade.status, "Pass");
  assert.equal(result.overall.overallAverage, 90);
  assert.equal(result.overall.passedCount, 1);
  assert.equal(result.overall.failedCount, 0);
});

test("student portal data loader enforces student isolation and never uses service role key", () => {
  const portalDataTs = fs.readFileSync(
    path.join(process.cwd(), "src/lib/student/portal-data.ts"),
    "utf8"
  );
  assert.match(portalDataTs, /requireRole\(\["student"\]\)/);
  assert.match(portalDataTs, /\.eq\("student_id", profile\.id\)/);
  assert.match(portalDataTs, /\.eq\("status", "published"\)/);
  assert.equal(portalDataTs.includes("SUPABASE_SERVICE_ROLE_KEY"), false);
  assert.equal(portalDataTs.includes("@/lib/supabase/admin"), false);
});
