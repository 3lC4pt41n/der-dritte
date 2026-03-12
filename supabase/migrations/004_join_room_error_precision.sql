-- ============================================================
-- DER DRITTE – Migration 004: Precise join_room_by_code errors
-- Fixes ambiguous join errors and corrects rule ordering.
-- ============================================================

create or replace function public.join_room_by_code(
  p_invite_code text
)
returns uuid as $$
declare
  v_room_id uuid;
  v_user_id uuid;
  v_existing uuid;
  v_room_status text;
  v_room_creator uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Find room by invite code first (regardless of status) so we can return
  -- deterministic error reasons instead of a combined fallback.
  select id, status, created_by
  into v_room_id, v_room_status, v_room_creator
  from public.rooms
  where invite_code = lower(trim(p_invite_code))
  limit 1;

  if v_room_id is null then
    raise exception 'Room not found';
  end if;

  if v_room_creator = v_user_id then
    raise exception 'Cannot join your own room';
  end if;

  -- Check if user is already a participant.
  select id into v_existing
  from public.room_participants
  where room_id = v_room_id
    and user_id = v_user_id;

  if v_existing is not null then
    raise exception 'Already joined this room';
  end if;

  if v_room_status <> 'waiting' then
    raise exception 'Room already active';
  end if;

  -- Join as participant_b.
  insert into public.room_participants (room_id, user_id, role)
  values (v_room_id, v_user_id, 'participant_b');

  -- Activate room (triggers thread creation).
  update public.rooms
  set status = 'active'
  where id = v_room_id;

  return v_room_id;
end;
$$ language plpgsql security definer;
