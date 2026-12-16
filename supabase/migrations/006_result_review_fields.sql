-- ============================================================================
-- Migration 006: Result Review Notes & Review Timestamp
-- Safe, idempotent addition for Admin Approval / Rejection tracking
-- ============================================================================

ALTER TABLE public.results
  ADD COLUMN IF NOT EXISTS review_notes TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
