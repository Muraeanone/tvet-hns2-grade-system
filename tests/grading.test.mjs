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
  fn.runInNewContext({ module: mod, exports: mod.exports });
  return mod.exports;
}

const {
  validateAssessmentWeights,
  validateGradeScales,
  calculateWeightedSubjectResult,
} = loadTsModule("src/lib/grading/calculator.ts");

const SAMPLE_ASSESSMENTS = [
  {
    id: "a1",
    grading_config_id: "g1",
    assessment_type: "class_test",
    title: "Class Tests",
    max_marks: 20,
    weight_percentage: 10,
    sort_order: 1,
    is_active: true,
    created_at: "",
  },
  {
    id: "a2",
    grading_config_id: "g1",
    assessment_type: "midterm",
    title: "Midterm Exam",
    max_marks: 50,
    weight_percentage: 30,
    sort_order: 2,
    is_active: true,
    created_at: "",
  },
  {
    id: "a3",
    grading_config_id: "g1",
    assessment_type: "practical",
    title: "Practical Exam",
    max_marks: 50,
    weight_percentage: 30,
    sort_order: 3,
    is_active: true,
    created_at: "",
  },
  {
    id: "a4",
    grading_config_id: "g1",
    assessment_type: "final",
    title: "Final Exam",
    max_marks: 100,
    weight_percentage: 30,
    sort_order: 4,
    is_active: true,
    created_at: "",
  },
];

const SAMPLE_SCALES = [
  { id: "s1", grading_config_id: "g1", letter_grade: "A", min_percentage: 85, max_percentage: 100, status_label: "Pass", description: "Distinction", created_at: "" },
  { id: "s2", grading_config_id: "g1", letter_grade: "B", min_percentage: 70, max_percentage: 84.99, status_label: "Pass", description: "Very Good", created_at: "" },
  { id: "s3", grading_config_id: "g1", letter_grade: "C", min_percentage: 50, max_percentage: 69.99, status_label: "Pass", description: "Competent", created_at: "" },
  { id: "s4", grading_config_id: "g1", letter_grade: "F", min_percentage: 0, max_percentage: 49.99, status_label: "Fail", description: "Not Yet Competent", created_at: "" },
];

test("validateAssessmentWeights validates 100% sum and ignores inactive categories", () => {
  const ok = validateAssessmentWeights([
    ...SAMPLE_ASSESSMENTS,
    { weight_percentage: 25, is_active: false },
  ]);
  assert.equal(ok.isValid, true);
  assert.equal(ok.totalWeight, 100);

  const bad = validateAssessmentWeights(SAMPLE_ASSESSMENTS.slice(0, 3));
  assert.equal(bad.isValid, false);
  assert.equal(bad.totalWeight, 70);
  assert.equal(bad.difference, 30);
});

test("validateGradeScales detects overlapping and inverted ranges", () => {
  assert.equal(validateGradeScales(SAMPLE_SCALES).isValid, true);

  const overlapping = validateGradeScales([
    { letter_grade: "A", min_percentage: 80, max_percentage: 100 },
    { letter_grade: "B", min_percentage: 70, max_percentage: 80 },
  ]);
  assert.equal(overlapping.isValid, false);
  assert.equal(overlapping.errors.length, 1);

  const inverted = validateGradeScales([
    { letter_grade: "A", min_percentage: 90, max_percentage: 80 },
  ]);
  assert.equal(inverted.isValid, false);
});

test("calculateWeightedSubjectResult computes weighted score, letter grade, and pass boundary", () => {
  // Exact 50% boundary
  const boundaryPass = calculateWeightedSubjectResult({
    assessments: SAMPLE_ASSESSMENTS,
    marksByAssessmentId: {
      a1: { marks_obtained: 10, is_published: true }, // 5.0
      a2: { marks_obtained: 25, is_published: true }, // 15.0
      a3: { marks_obtained: 25, is_published: true }, // 15.0
      a4: { marks_obtained: 50, is_published: true }, // 15.0 => 50.00
    },
    gradeScales: SAMPLE_SCALES,
    passMarkTotal: 50,
    requireAllPublished: true,
  });

  assert.equal(boundaryPass.totalWeightedScore, 50);
  assert.equal(boundaryPass.letterGrade, "C");
  assert.equal(boundaryPass.status, "Pass");
  assert.equal(boundaryPass.isComplete, true);

  // Just below pass mark -> Fail
  const failRes = calculateWeightedSubjectResult({
    assessments: SAMPLE_ASSESSMENTS,
    marksByAssessmentId: {
      a1: { marks_obtained: 8, is_published: true },
      a2: { marks_obtained: 20, is_published: true },
      a3: { marks_obtained: 20, is_published: true },
      a4: { marks_obtained: 40, is_published: true },
    },
    gradeScales: SAMPLE_SCALES,
    passMarkTotal: 50,
    requireAllPublished: true,
  });
  assert.equal(failRes.letterGrade, "F");
  assert.equal(failRes.status, "Fail");
});

test("calculateWeightedSubjectResult prevents premature fail when assessments are missing or unpublished", () => {
  const incomplete = calculateWeightedSubjectResult({
    assessments: SAMPLE_ASSESSMENTS,
    marksByAssessmentId: {
      a1: { marks_obtained: 20, is_published: true },
      a2: { marks_obtained: 50, is_published: true },
      a3: { marks_obtained: 50, is_published: false }, // unpublished!
      // a4 missing
    },
    gradeScales: SAMPLE_SCALES,
    passMarkTotal: 50,
    requireAllPublished: true,
  });

  assert.equal(incomplete.isComplete, false);
  assert.equal(incomplete.missingCount, 2);
  assert.equal(incomplete.status, "Incomplete");
  assert.equal(incomplete.letterGrade, "N/A");
});
