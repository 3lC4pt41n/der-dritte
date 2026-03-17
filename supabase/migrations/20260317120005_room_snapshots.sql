-- ============================================================
-- Migration 20260317120005: Room State Snapshots
-- ============================================================
-- Captures room state at key transitions for async return.
-- Triggered automatically on status changes.
-- ============================================================

-- 1. Create room_snapshots table
CREATE TABLE IF NOT EXISTS room_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  status room_status NOT NULL,
  previous_status room_status,
  snapshot_data JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index for room-based lookups
CREATE INDEX IF NOT EXISTS idx_room_snapshots_room_id ON room_snapshots(room_id, created_at DESC);

-- RLS: participants can read their room's snapshots
ALTER TABLE room_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view room snapshots" ON room_snapshots;
CREATE POLICY "Participants can view room snapshots"
  ON room_snapshots FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM room_participants
      WHERE room_participants.room_id = room_snapshots.room_id
        AND room_participants.user_id = auth.uid()
    )
  );

-- 2. Auto-snapshot trigger on room status change
CREATE OR REPLACE FUNCTION capture_room_snapshot()
RETURNS TRIGGER AS $$
DECLARE
  v_participant_count INT;
  v_ready_count INT;
BEGIN
  -- Only capture on actual status transitions
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  -- Gather snapshot context
  SELECT COUNT(*), COUNT(*) FILTER (WHERE ready_for_shared_room = true)
  INTO v_participant_count, v_ready_count
  FROM room_participants
  WHERE room_id = NEW.id;

  INSERT INTO room_snapshots (room_id, status, previous_status, snapshot_data)
  VALUES (
    NEW.id,
    NEW.status,
    OLD.status,
    jsonb_build_object(
      'participant_count', v_participant_count,
      'ready_count', v_ready_count,
      'transitioned_at', now()
    )
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_room_status_change_snapshot ON rooms;
CREATE TRIGGER on_room_status_change_snapshot
  AFTER UPDATE OF status ON rooms
  FOR EACH ROW
  EXECUTE FUNCTION capture_room_snapshot();

GRANT SELECT ON room_snapshots TO authenticated;
