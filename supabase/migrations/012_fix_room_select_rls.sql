-- ============================================================
-- FIX: Room creator can't read back their own room
-- ============================================================
-- The existing SELECT policy on rooms only allows access if the user
-- is already a room_participant. But createRoom() does
-- .insert().select().single() BEFORE inserting the room_participant row.
-- This causes the SELECT (RETURNING) to return 0 rows → .single() throws.
--
-- Fix: Allow room creators to always see their own rooms.
-- ============================================================

create policy "Raum sichtbar fuer Ersteller"
  on public.rooms for select
  using (auth.uid() = created_by);
