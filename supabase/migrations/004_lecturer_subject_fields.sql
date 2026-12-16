-- ============================================================================
-- Migration 004: Lecturer Profile Details & Subject Descriptions/Term Links
-- Safe, idempotent additions
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS contact_email TEXT,
  ADD COLUMN IF NOT EXISTS specialization TEXT;

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS semester_id UUID REFERENCES public.semesters(id) ON DELETE SET NULL;
