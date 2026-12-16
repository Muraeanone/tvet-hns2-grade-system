-- ============================================================================
-- Migration 003: Optional Contact & Notes Fields on Profiles
-- Safe, idempotent addition for Student & User Profile details
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT;
