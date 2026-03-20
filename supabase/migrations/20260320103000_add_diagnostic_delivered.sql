-- ============================================================
-- Migration 20260320103000: Add diagnostic_delivered to rooms
-- ============================================================
-- Persists whether the private one-off diagnostic outcome has
-- already been delivered for a room.
-- ============================================================

ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS diagnostic_delivered BOOLEAN DEFAULT false;
