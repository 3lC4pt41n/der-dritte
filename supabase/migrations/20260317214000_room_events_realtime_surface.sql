-- ============================================================
-- Migration 20260317214000: room_events realtime surface
-- ============================================================
-- Goal:
-- - Provide a stable room-scoped event stream for clients.
-- - Decouple UI realtime updates from direct base-table subscriptions.
-- ============================================================

CREATE TABLE IF NOT EXISTS room_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_room_events_room_created ON room_events(room_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_room_events_type ON room_events(event_type, created_at DESC);

ALTER TABLE room_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view room events" ON room_events;
CREATE POLICY "Participants can view room events"
  ON room_events
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM room_participants
      WHERE room_participants.room_id = room_events.room_id
        AND room_participants.user_id = auth.uid()
    )
  );

GRANT SELECT ON room_events TO authenticated;

-- Realtime publication (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'room_events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE room_events;
  END IF;
END $$;
