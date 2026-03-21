-- ============================================================
-- Migration 20260321173000: Add intensity_trail to rooms
-- ============================================================
-- Persists the rolling intensity history that powers the
-- diagnostic outcome and transition heuristics.
-- ============================================================

ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS intensity_trail JSONB DEFAULT NULL;
