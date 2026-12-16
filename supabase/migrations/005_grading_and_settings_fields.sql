-- ============================================================================
-- Migration 005: Grading Category Activation, Ordering & Scale Descriptions
-- Safe, idempotent additions
-- ============================================================================

ALTER TABLE public.assessment_configs
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.grade_scales
  ADD COLUMN IF NOT EXISTS description TEXT;
