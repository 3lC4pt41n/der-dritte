-- ============================================================
-- DR S7: Mediator-View im Shared Room
-- ============================================================
-- In the shared thread, each participant should only see:
--   1. Their OWN messages (sender_user_id = auth.uid())
--   2. Mediator messages (sender_type = 'mediator')
--      - Untargeted mediator messages (target_user_id IS NULL)
--      - Mediator messages targeted at them (target_user_id = auth.uid())
--
-- Previously, the RLS policy allowed participants to see ALL messages
-- in the shared thread, including the other person's raw messages.
-- The frontend filtered these out in SharedRoomScreen.tsx, but the
-- raw data was still accessible to the client (security gap).
--
-- This migration hardens the RLS policy to enforce filtering at the
-- database level, making the frontend filter redundant (defense in depth).
-- ============================================================

-- Drop and recreate the messages SELECT policy with shared-scope sender filtering
DROP POLICY IF EXISTS "Nachrichten lesen" ON public.messages;

CREATE POLICY "Nachrichten lesen"
  ON public.messages FOR SELECT
  USING (
    -- Step 1: target_user_id filter
    -- NULL = visible to all, otherwise only for the target user
    (target_user_id IS NULL OR target_user_id = auth.uid())
    -- Step 2: Thread-Scope filter with DR S7 shared room hardening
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
            -- DR S7: In shared scope, only show own user messages + mediator messages
            -- Other participant's raw user messages are NOT visible
            AND (
              messages.sender_type = 'mediator'
              OR messages.sender_user_id = auth.uid()
            )
          ELSE false
        END
      )
    )
  );

COMMENT ON POLICY "Nachrichten lesen" ON public.messages IS
  'DR S7: Shared room messages filtered at DB level — users see only own messages + mediator messages. Other participant raw messages are hidden.';
