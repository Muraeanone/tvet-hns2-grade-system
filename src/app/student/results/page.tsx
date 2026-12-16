import { loadStudentPortalData } from "@/lib/student/portal-data";
import { StudentResultsClient } from "@/components/student/student-results-client";

export default async function StudentResultsPage() {
  const data = await loadStudentPortalData();

  return (
    <StudentResultsClient
      studentName={data.profile.full_name}
      studentUsername={data.profile.username}
      className={data.currentEnrollment?.className ?? "Unassigned"}
      levelLabel={
        data.currentEnrollment
          ? `${data.currentEnrollment.levelCode} (${data.currentEnrollment.levelName})`
          : data.institution.program
      }
      institution={data.institution}
      globalResultsVisible={data.globalResultsVisible}
      showAssessmentBreakdown={data.showAssessmentBreakdown}
      summaries={data.summaries}
    />
  );
}
