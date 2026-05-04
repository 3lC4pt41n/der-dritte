-- ============================================================
-- Migration 20260503233000: Add cofounder relationship type
-- ============================================================
-- Allows rooms.relationship_type to store cofounder alongside the
-- existing relationship presets.
-- Note: this additive migration extends the relationship_type constraint
-- without modifying earlier applied migrations.
-- ============================================================

ALTER TABLE rooms
  DROP CONSTRAINT IF EXISTS rooms_relationship_type_check;

ALTER TABLE rooms
  ADD CONSTRAINT rooms_relationship_type_check
  CHECK (relationship_type IN ('cofounder', 'work', 'friends', 'partner', 'family'));
