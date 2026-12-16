import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/server";
import {
  ResultApprovalManager,
  type ApprovalAuditItem,
  type SubmissionBatch,
} from "@/components/admin/result-approval-manager";
import type { ResultStatus } from "@/types/database";

const STATUS_PRIORITY: Record<ResultStatus, number> = {
  submitted: 0,
  approved: 1,
  rejected: 2,
  published: 3,
  draft: 4,
};

export default async function AdminResultsPage() {
  await requireRole(["admin"]);
  const supabase = createClient();

  const [
    { data: rawResults, error: resultsError },
    { data: profiles },
    { data: subjects },
    { data: classes },
    { data: semesters },
    { data: academicYears },
    { data: assessments },
    { data: visibilitySetting },
    { data: auditRows },
  ] = await Promise.all([
    supabase
      .from("results")
      .select(
        "id, student_id, subject_id, class_id, semester_id, assessment_config_id, marks_obtained, status, remarks, review_notes, reviewed_at, uploaded_by, approved_by, created_at, updated_at"
      )
      .neq("status", "draft")
      .order("updated_at", { ascending: false }),
    supabase.from("profiles").select("id, username, full_name, role"),
    supabase.from("subjects").select("id, code, name"),
    supabase.from("classes").select("id, name"),
    supabase
      .from("semesters")
      .select("id, name, academic_year_id, results_visible_to_students"),
    supabase.from("academic_years").select("id, name"),
    supabase
      .from("assessment_configs")
      .select("id, title, assessment_type, max_marks, weight_percentage"),
    supabase
      .from("system_settings")
      .select("value")
      .eq("key", "results_visible_to_students")
      .maybeSingle(),
    supabase
      .from("audit_logs")
      .select("id, actor_id, action, details, created_at")
      .in("action", [
        "RESULTS_APPROVED",
        "RESULTS_REJECTED",
        "RESULTS_PUBLISHED",
        "RESULTS_UNPUBLISHED",
        "GLOBAL_VISIBILITY_UPDATED",
        "SEMESTER_VISIBILITY_UPDATED",
      ])
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (resultsError) {
    throw new Error(`Failed to load submitted results: ${resultsError.message}`);
  }

  const profileMap = new Map(
    (profiles ?? []).map((p) => [p.id, p])
  );
  const subjectMap = new Map(
    (subjects ?? []).map((s) => [s.id, s])
  );
  const classMap = new Map(
    (classes ?? []).map((c) => [c.id, c])
  );
  const semesterMap = new Map(
    (semesters ?? []).map((s) => [s.id, s])
  );
  const yearMap = new Map(
    (academicYears ?? []).map((y) => [y.id, y])
  );
  const assessmentMap = new Map(
    (assessments ?? []).map((a) => [a.id, a])
  );

  // Group non-draft results into submission batches
  const batchMap = new Map<string, SubmissionBatch>();

  for (const row of rawResults ?? []) {
    const key = `${row.subject_id}::${row.class_id}::${row.semester_id}::${row.assessment_config_id}`;
    const student = profileMap.get(row.student_id);
    const lecturer = row.uploaded_by ? profileMap.get(row.uploaded_by) : undefined;
    const reviewer = row.approved_by ? profileMap.get(row.approved_by) : undefined;
    const subject = subjectMap.get(row.subject_id);
    const cls = classMap.get(row.class_id);
    const semester = semesterMap.get(row.semester_id);
    const year = semester ? yearMap.get(semester.academic_year_id) : undefined;
    const assessment = assessmentMap.get(row.assessment_config_id);

    const existing = batchMap.get(key);
    const studentDetail = {
      id: row.id,
      studentId: row.student_id,
      studentUsername: student?.username ?? "Unknown ID",
      studentName: student?.full_name ?? "Unknown Student",
      marksObtained: Number(row.marks_obtained),
      status: row.status as ResultStatus,
      remarks: row.remarks ?? null,
      reviewNotes: row.review_notes ?? null,
      reviewedAt: row.reviewed_at ?? null,
      updatedAt: row.updated_at,
    };

    if (!existing) {
      batchMap.set(key, {
        key,
        subjectId: row.subject_id,
        subjectCode: subject?.code ?? "SUB",
        subjectName: subject?.name ?? "Unknown Subject",
        classId: row.class_id,
        className: cls?.name ?? "Unknown Class",
        semesterId: row.semester_id,
        semesterName: semester?.name ?? "Unknown Semester",
        semesterVisibleToStudents:
          semester?.results_visible_to_students !== false,
        academicYearId: year?.id ?? "",
        academicYearName: year?.name ?? "Unknown Year",
        assessmentConfigId: row.assessment_config_id,
        assessmentTitle: assessment?.title ?? "Assessment",
        assessmentType: assessment?.assessment_type ?? "other",
        maxMarks: Number(assessment?.max_marks ?? 100),
        weightPercentage: Number(assessment?.weight_percentage ?? 0),
        lecturerId: row.uploaded_by ?? "",
        lecturerName: lecturer?.full_name ?? "Unknown Lecturer",
        lecturerUsername: lecturer?.username ?? "",
        submittedAt: row.updated_at,
        studentCount: 1,
        status: row.status as ResultStatus,
        reviewerName: reviewer?.full_name ?? null,
        reviewedAt: row.reviewed_at ?? null,
        reviewNotes: row.review_notes ?? null,
        students: [studentDetail],
      });
    } else {
      existing.students.push(studentDetail);
      existing.studentCount = existing.students.length;
      if (row.updated_at > existing.submittedAt) {
        existing.submittedAt = row.updated_at;
      }
      if (
        STATUS_PRIORITY[row.status as ResultStatus] <
        STATUS_PRIORITY[existing.status]
      ) {
        existing.status = row.status as ResultStatus;
      }
      if (!existing.reviewerName && reviewer?.full_name) {
        existing.reviewerName = reviewer.full_name;
      }
      if (!existing.reviewedAt && row.reviewed_at) {
        existing.reviewedAt = row.reviewed_at;
      }
      if (!existing.reviewNotes && row.review_notes) {
        existing.reviewNotes = row.review_notes;
      }
    }
  }

  const batches = Array.from(batchMap.values()).map((batch) => ({
    ...batch,
    students: batch.students.sort((a, b) =>
      a.studentUsername.localeCompare(b.studentUsername)
    ),
  }));

  batches.sort((a, b) => {
    const prioDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
    if (prioDiff !== 0) return prioDiff;
    return b.submittedAt.localeCompare(a.submittedAt);
  });

  const filterOptions = {
    lecturers: (profiles ?? [])
      .filter((p) => p.role === "lecturer")
      .map((p) => ({ id: p.id, label: `${p.full_name} (${p.username})` }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    classes: (classes ?? [])
      .map((c) => ({ id: c.id, label: c.name }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    subjects: (subjects ?? [])
      .map((s) => ({ id: s.id, label: `${s.code} — ${s.name}` }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    academicYears: (academicYears ?? [])
      .map((y) => ({ id: y.id, label: y.name }))
      .sort((a, b) => b.label.localeCompare(a.label)),
    semesters: (semesters ?? [])
      .map((s) => {
        const yr = yearMap.get(s.academic_year_id);
        return {
          id: s.id,
          label: yr ? `${yr.name} • ${s.name}` : s.name,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label)),
  };

  const recentAuditLogs: ApprovalAuditItem[] = (auditRows ?? []).map((log) => {
    const actor = log.actor_id ? profileMap.get(log.actor_id) : undefined;
    return {
      id: log.id,
      action: log.action,
      actorName: actor?.full_name ?? "Administrator",
      actorUsername: actor?.username ?? "",
      createdAt: log.created_at,
      details: (log.details as Record<string, unknown>) ?? {},
    };
  });

  const globalResultsVisible =
    (visibilitySetting?.value as { enabled?: boolean } | null)?.enabled !== false;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Result Approval & Publishing Queue
        </h1>
        <p className="text-sm text-muted-foreground">
          Review lecturer submissions, approve or return results for correction, and publish verified marks to students.
        </p>
      </div>

      <ResultApprovalManager
        batches={batches}
        filterOptions={filterOptions}
        recentAuditLogs={recentAuditLogs}
        globalResultsVisible={globalResultsVisible}
        semesterControls={(semesters ?? []).map((s) => {
          const yr = yearMap.get(s.academic_year_id);
          return {
            id: s.id,
            label: yr ? `${yr.name} • ${s.name}` : s.name,
            visible: s.results_visible_to_students !== false,
          };
        })}
      />
    </div>
  );
}
