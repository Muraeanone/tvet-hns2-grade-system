-- ============================================================================
-- Migration 002: Extended Academic Management Fields
-- Safe, idempotent additions for Academic Years, Semesters, Levels & Classes
-- ============================================================================

-- 1. Academic Years: support activation/deactivation
ALTER TABLE public.academic_years
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- 2. Semesters: support start/end dates and active/inactive status
ALTER TABLE public.semesters
  ADD COLUMN IF NOT EXISTS start_date DATE,
  ADD COLUMN IF NOT EXISTS end_date DATE,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- 3. Levels: support flexible ordering
ALTER TABLE public.levels
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;

-- 4. Classes: support description, capacity, and active status
ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
