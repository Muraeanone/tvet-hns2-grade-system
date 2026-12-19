export type UserRole = "student" | "lecturer" | "admin";

export type AssessmentType =
  | "class_test"
  | "assignment"
  | "quiz"
  | "midterm"
  | "practical"
  | "final"
  | "other";

export type ResultStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "published"
  | "rejected";

export interface Profile {
  id: string;
  username: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  must_change_password: boolean;
  phone?: string | null;
  notes?: string | null;
  contact_email?: string | null;
  specialization?: string | null;
  address?: string | null;
  qualification?: string | null;
  office_room?: string | null;
  employment_type?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AcademicYear {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Semester {
  id: string;
  academic_year_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  is_active: boolean;
  results_visible_to_students: boolean;
  created_at: string;
}

export interface Level {
  id: string;
  code: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface ClassItem {
  id: string;
  name: string;
  level_id: string;
  academic_year_id: string;
  description: string | null;
  capacity: number | null;
  is_active: boolean;
  created_at: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  level_id: string;
  semester_id?: string | null;
  credit_hours: number;
  is_active: boolean;
  created_at: string;
}

export interface LecturerAssignment {
  id: string;
  lecturer_id: string;
  subject_id: string;
  class_id: string;
  semester_id: string;
  created_at: string;
}

export interface GradingConfig {
  id: string;
  name: string;
  semester_id: string;
  level_id: string;
  pass_mark_total: number;
  is_active: boolean;
  created_at: string;
}

export interface AssessmentConfig {
  id: string;
  grading_config_id: string;
  assessment_type: AssessmentType;
  title: string;
  max_marks: number;
  weight_percentage: number;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface GradeScale {
  id: string;
  grading_config_id: string;
  letter_grade: string;
  min_percentage: number;
  max_percentage: number;
  status_label: string;
  description?: string | null;
  created_at: string;
}

export interface ResultRecord {
  id: string;
  student_id: string;
  subject_id: string;
  class_id: string;
  semester_id: string;
  assessment_config_id: string;
  marks_obtained: number;
  status: ResultStatus;
  remarks: string | null;
  review_notes?: string | null;
  reviewed_at?: string | null;
  uploaded_by: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  target_table: string;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}
