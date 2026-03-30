-- ============================================================
-- Shared Room v2: Per-Message Gate + Real Sync/Async
-- ============================================================
-- ADR: docs/decisions/adr-shared-room-v2.md
--
-- Changes:
-- 1. messages.visibility: per-message gate result (direct/mediated)
-- 2. rooms.shared_mode: sync vs async (replaces LIVE/ASYNC transition_mode semantics)
-- 3. room_participants.full_mediation: per-participant override for all-mediated mode
-- 4. RLS update: other participant's messages visible when visibility = 'direct'
-- ============================================================

-- 1. messages.visibility column
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS visibility TEXT DEFAULT NULL;

-- Constraint as separate step (idempotent-friendly)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'messages_visibility_check'
  ) THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT messages_visibility_check
      CHECK (visibility IN ('direct', 'mediated') OR visibility IS NULL);
  END IF;
END $$;

COMMENT ON COLUMN public.messages.visibility IS
  'Shared room message gate: direct = raw message visible to other participant, mediated = only mediator summary visible. NULL = legacy/private scope (no filtering).';

-- Index for RLS performance on shared message queries
CREATE INDEX IF NOT EXISTS idx_messages_visibility
  ON public.messages (visibility)
  WHERE visibility IS NOT NULL;

-- 2. rooms.shared_mode column
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS shared_mode TEXT DEFAULT 'sync';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'rooms_shared_mode_check'
  ) THEN
    ALTER TABLE public.rooms
      ADD CONSTRAINT rooms_shared_mode_check
      CHECK (shared_mode IN ('sync', 'async'));
  END IF;
END $$;

COMMENT ON COLUMN public.rooms.shared_mode IS
  'Active shared room mode: sync = barrier gate active, both must write per round. async = mediator responds per message, no barrier.';

-- 3. room_participants.full_mediation column
ALTER TABLE public.room_participants
  ADD COLUMN IF NOT EXISTS full_mediation BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.room_participants.full_mediation IS
  'Per-participant override: when true, ALL messages from the other participant are mediated regardless of gate result.';

-- 4. RLS: Update shared room message visibility
-- Other participant's messages are visible only when visibility = 'direct'
DROP POLICY IF EXISTS "Nachrichten lesen" ON public.messages;

CREATE POLICY "Nachrichten lesen"
  ON public.messages FOR SELECT
  USING (
    -- target_user_id filter (NULL = visible to all, otherwise only for target)
    (target_user_id IS NULL OR target_user_id = auth.uid())
    -- Thread-Scope filter
    AND EXISTS (
      SELECT 1 FROM public.threads
      WHERE threads.id = messages.thread_id
      AND (
        CASE
          WHEN threads.scope = 'private_a' THEN
            EXISTS (
              SELECT 1 FROM public.room_participants
              WHERE room_participants.room_id = threads.room_id
              AND room_participants.user_id = auth.uid()
              AND room_participants.role = 'participant_a'
            )
          WHEN threads.scope = 'private_b' THEN
            EXISTS (
              SELECT 1 FROM public.room_participants
              WHERE room_participants.room_id = threads.room_id
              AND room_participants.user_id = auth.uid()
              AND room_participants.role = 'participant_b'
            )
          WHEN threads.scope = 'shared' THEN
            EXISTS (
              SELECT 1 FROM public.room_participants
              WHERE room_participants.room_id = threads.room_id
              AND room_participants.user_id = auth.uid()
            )
            AND (
              -- Own messages: always visible
              messages.sender_user_id = auth.uid()
              -- Mediator messages: always visible
              OR messages.sender_type = 'mediator'
              -- Other participant's messages: only when gate passed them as direct
              OR (messages.sender_type = 'user'
                  AND messages.sender_user_id != auth.uid()
                  AND messages.visibility = 'direct')
            )
          ELSE false
        END
      )
    )
  );

COMMENT ON POLICY "Nachrichten lesen" ON public.messages IS
  'Shared Room v2: Users see own messages + mediator messages + other participant messages with visibility=direct. Mediated messages are hidden; only the mediator reframe is visible.';
