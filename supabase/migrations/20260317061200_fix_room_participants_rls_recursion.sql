-- ============================================================
-- FIX: Infinite recursion in room_participants SELECT policy
-- ============================================================
-- The old policy "Teilnahme sichtbar fuer Raumteilnehmer" used
-- EXISTS (SELECT 1 FROM room_participants rp WHERE rp.room_id = ...)
-- which caused infinite recursion when evaluated during INSERT...RETURNING
-- on the rooms table (rooms SELECT policy -> room_participants SELECT policy
-- -> room_participants SELECT policy -> ...).
--
-- Fix: Simply check auth.uid() = user_id instead of a self-referencing subquery.
-- This means each user can see their OWN participation rows, which is sufficient
-- since the rooms SELECT policy already controls room visibility.
-- ============================================================

do $$
begin
  if exists (
    select 1 from pg_policies
    where tablename = 'room_participants'
    and policyname = 'Teilnahme sichtbar fuer Raumteilnehmer'
  ) then
    drop policy "Teilnahme sichtbar fuer Raumteilnehmer" on public.room_participants;
  end if;

  create policy "Teilnahme sichtbar fuer Raumteilnehmer"
    on public.room_participants for select
    using (auth.uid() = user_id);
end
$$;
