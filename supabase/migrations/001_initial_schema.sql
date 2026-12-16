-- ============================================================================
-- TVET Hardware and Networking (HNS2) Grade Management System
-- Migration 001: Initial Schema, Helper Functions, Triggers & RLS Policies
-- ============================================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Custom Enums
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('student', 'lecturer', 'admin');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.assessment_type AS ENUM (
    'class_test',
    'assignment',
    'quiz',
    'midterm',
    'practical',
    'final',
    'other'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.result_status AS ENUM (
    'draft',
    'submitted',
    'approved',
    'published',
    'rejected'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. Core Tables

-- Profiles (linked 1:1 with Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role public.user_role NOT NULL DEFAULT 'student',
  is_active BOOLEAN NOT NULL DEFAULT true,
  must_change_password BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Academic Years
CREATE TABLE IF NOT EXISTS public.academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  start_date DATE,
  end_date DATE,
  is_current BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Semesters
CREATE TABLE IF NOT EXISTS public.semesters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT false,
  results_visible_to_students BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (academic_year_id, name)
);

-- Academic Levels (e.g., HNS1, HNS2, HNS3)
CREATE TABLE IF NOT EXISTS public.levels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Classes (e.g., HNS2-A, HNS2-B)
CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  level_id UUID NOT NULL REFERENCES public.levels(id) ON DELETE RESTRICT,
  academic_year_id UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (name, academic_year_id)
);

-- Student Enrollments
CREATE TABLE IF NOT EXISTS public.student_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, semester_id)
);

-- Subjects / Modules
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  level_id UUID NOT NULL REFERENCES public.levels(id) ON DELETE RESTRICT,
  credit_hours INTEGER NOT NULL DEFAULT 3 CHECK (credit_hours > 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Lecturer Assignments (scopes which lecturer manages which subject & class in a semester)
CREATE TABLE IF NOT EXISTS public.lecturer_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lecturer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lecturer_id, subject_id, class_id, semester_id)
);

-- Grading Configurations (no hardcoded grading rules)
CREATE TABLE IF NOT EXISTS public.grading_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  level_id UUID NOT NULL REFERENCES public.levels(id) ON DELETE CASCADE,
  pass_mark_total NUMERIC(5,2) NOT NULL DEFAULT 50.00 CHECK (pass_mark_total >= 0 AND pass_mark_total <= 100),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (semester_id, level_id, name)
);

-- Assessment Configurations (weights and max marks per assessment type)
CREATE TABLE IF NOT EXISTS public.assessment_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grading_config_id UUID NOT NULL REFERENCES public.grading_configs(id) ON DELETE CASCADE,
  assessment_type public.assessment_type NOT NULL,
  title TEXT NOT NULL,
  max_marks NUMERIC(6,2) NOT NULL CHECK (max_marks > 0),
  weight_percentage NUMERIC(5,2) NOT NULL CHECK (weight_percentage >= 0 AND weight_percentage <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Letter Grade Scales
CREATE TABLE IF NOT EXISTS public.grade_scales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grading_config_id UUID NOT NULL REFERENCES public.grading_configs(id) ON DELETE CASCADE,
  letter_grade TEXT NOT NULL,
  min_percentage NUMERIC(5,2) NOT NULL CHECK (min_percentage >= 0 AND min_percentage <= 100),
  max_percentage NUMERIC(5,2) NOT NULL CHECK (max_percentage >= 0 AND max_percentage <= 100),
  status_label TEXT NOT NULL DEFAULT 'Pass',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (min_percentage <= max_percentage)
);

-- Student Results / Marks
CREATE TABLE IF NOT EXISTS public.results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
  assessment_config_id UUID NOT NULL REFERENCES public.assessment_configs(id) ON DELETE CASCADE,
  marks_obtained NUMERIC(6,2) NOT NULL CHECK (marks_obtained >= 0),
  status public.result_status NOT NULL DEFAULT 'draft',
  remarks TEXT,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, subject_id, semester_id, assessment_config_id)
);

-- Audit Logs (append-only for security & compliance)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- System Settings
CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Indexes for Performance
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON public.student_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_class_sem ON public.student_enrollments(class_id, semester_id);
CREATE INDEX IF NOT EXISTS idx_lecturer_assign_lecturer ON public.lecturer_assignments(lecturer_id);
CREATE INDEX IF NOT EXISTS idx_results_student_sem ON public.results(student_id, semester_id);
CREATE INDEX IF NOT EXISTS idx_results_class_subj_sem ON public.results(class_id, subject_id, semester_id);
CREATE INDEX IF NOT EXISTS idx_results_status ON public.results(status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- 4. Updated_at & Security Triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_results_updated_at ON public.results;
CREATE TRIGGER trg_results_updated_at
  BEFORE UPDATE ON public.results
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent non-admins from escalating their role, changing username, or reactivating themselves
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role public.user_role;
BEGIN
  -- Allow service-role / postgres migrations (auth.uid() is NULL)
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO caller_role FROM public.profiles WHERE id = auth.uid();

  IF caller_role IS DISTINCT FROM 'admin' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.username IS DISTINCT FROM OLD.username THEN
      RAISE EXCEPTION 'Only administrators may modify role, username, or active status.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_sensitive_columns();

-- 5. RLS Helper Functions (SECURITY DEFINER avoids infinite recursion)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_lecturer_assigned(
  p_subject_id UUID,
  p_class_id UUID,
  p_semester_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.lecturer_assignments la
    JOIN public.profiles p ON p.id = la.lecturer_id
    WHERE la.lecturer_id = auth.uid()
      AND p.role = 'lecturer'
      AND p.is_active = true
      AND la.subject_id = p_subject_id
      AND la.class_id = p_class_id
      AND la.semester_id = p_semester_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_results_globally_visible()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT (value->>'enabled')::boolean
     FROM public.system_settings
     WHERE key = 'results_visible_to_students'),
    true
  );
$$;

CREATE OR REPLACE FUNCTION public.can_lecturer_publish_directly()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT (value->>'enabled')::boolean
     FROM public.system_settings
     WHERE key = 'lecturer_direct_publish'),
    false
  );
$$;

-- 6. Enable Row-Level Security (RLS) on ALL Tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecturer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grading_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grade_scales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- 7. RLS Policies

-- PROFILES
CREATE POLICY "Admins have full access to profiles"
  ON public.profiles FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Users can update their own non-privileged profile fields"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() AND public.is_active_user())
  WITH CHECK (id = auth.uid());

CREATE POLICY "Lecturers can view profiles of students in their assigned classes"
  ON public.profiles FOR SELECT
  USING (
    public.current_user_role() = 'lecturer'
    AND role = 'student'
    AND EXISTS (
      SELECT 1
      FROM public.student_enrollments se
      JOIN public.lecturer_assignments la
        ON la.class_id = se.class_id AND la.semester_id = se.semester_id
      WHERE se.student_id = profiles.id
        AND la.lecturer_id = auth.uid()
    )
  );

-- ACADEMIC YEARS, SEMESTERS, LEVELS, CLASSES, SUBJECTS, GRADING CONFIGS
CREATE POLICY "Admins manage academic_years" ON public.academic_years FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Active users read academic_years" ON public.academic_years FOR SELECT
  USING (public.is_active_user());

CREATE POLICY "Admins manage semesters" ON public.semesters FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Active users read semesters" ON public.semesters FOR SELECT
  USING (public.is_active_user());

CREATE POLICY "Admins manage levels" ON public.levels FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Active users read levels" ON public.levels FOR SELECT
  USING (public.is_active_user());

CREATE POLICY "Admins manage classes" ON public.classes FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Active users read classes" ON public.classes FOR SELECT
  USING (public.is_active_user());

CREATE POLICY "Admins manage subjects" ON public.subjects FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Active users read subjects" ON public.subjects FOR SELECT
  USING (public.is_active_user());

CREATE POLICY "Admins manage grading_configs" ON public.grading_configs FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Active users read grading_configs" ON public.grading_configs FOR SELECT
  USING (public.is_active_user());

CREATE POLICY "Admins manage assessment_configs" ON public.assessment_configs FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Active users read assessment_configs" ON public.assessment_configs FOR SELECT
  USING (public.is_active_user());

CREATE POLICY "Admins manage grade_scales" ON public.grade_scales FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Active users read grade_scales" ON public.grade_scales FOR SELECT
  USING (public.is_active_user());

-- STUDENT ENROLLMENTS
CREATE POLICY "Admins manage student_enrollments" ON public.student_enrollments FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Students view own enrollments" ON public.student_enrollments FOR SELECT
  USING (student_id = auth.uid() AND public.is_active_user());

CREATE POLICY "Lecturers view enrollments for assigned classes" ON public.student_enrollments FOR SELECT
  USING (
    public.current_user_role() = 'lecturer'
    AND EXISTS (
      SELECT 1 FROM public.lecturer_assignments la
      WHERE la.lecturer_id = auth.uid()
        AND la.class_id = student_enrollments.class_id
        AND la.semester_id = student_enrollments.semester_id
    )
  );

-- LECTURER ASSIGNMENTS
CREATE POLICY "Admins manage lecturer_assignments" ON public.lecturer_assignments FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Lecturers view own assignments" ON public.lecturer_assignments FOR SELECT
  USING (lecturer_id = auth.uid() AND public.is_active_user());

-- RESULTS (Strict isolation for Students, Scoped management for Lecturers, Full control for Admins)
CREATE POLICY "Admins manage all results" ON public.results FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Students view only their own published results" ON public.results FOR SELECT
  USING (
    public.current_user_role() = 'student'
    AND student_id = auth.uid()
    AND status = 'published'
    AND public.is_results_globally_visible()
    AND EXISTS (
      SELECT 1 FROM public.semesters s
      WHERE s.id = results.semester_id AND s.results_visible_to_students = true
    )
  );

CREATE POLICY "Lecturers view results for assigned subjects and classes" ON public.results FOR SELECT
  USING (
    public.is_lecturer_assigned(subject_id, class_id, semester_id)
  );

CREATE POLICY "Lecturers insert results for assigned subjects and classes" ON public.results FOR INSERT
  WITH CHECK (
    public.is_lecturer_assigned(subject_id, class_id, semester_id)
    AND uploaded_by = auth.uid()
    AND (
      status IN ('draft', 'submitted')
      OR (status = 'published' AND public.can_lecturer_publish_directly())
    )
  );

CREATE POLICY "Lecturers update unpublished or rejected results in their scope" ON public.results FOR UPDATE
  USING (
    public.is_lecturer_assigned(subject_id, class_id, semester_id)
    AND status IN ('draft', 'submitted', 'rejected')
  )
  WITH CHECK (
    public.is_lecturer_assigned(subject_id, class_id, semester_id)
    AND (
      status IN ('draft', 'submitted')
      OR (status = 'published' AND public.can_lecturer_publish_directly())
    )
  );

CREATE POLICY "Lecturers delete draft results in their scope" ON public.results FOR DELETE
  USING (
    public.is_lecturer_assigned(subject_id, class_id, semester_id)
    AND status = 'draft'
  );

-- AUDIT LOGS (Append-only, Admin-readable)
CREATE POLICY "Admins view audit_logs" ON public.audit_logs FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Active users insert own audit_logs" ON public.audit_logs FOR INSERT
  WITH CHECK (public.is_active_user() AND actor_id = auth.uid());

-- SYSTEM SETTINGS
CREATE POLICY "Admins manage system_settings" ON public.system_settings FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Active users read system_settings" ON public.system_settings FOR SELECT
  USING (public.is_active_user());
