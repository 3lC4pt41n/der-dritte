-- ============================================================
-- DER DRITTE – Migration 003: Fixes
-- 1. RPC für Room-Join (umgeht RLS-Problem)
-- 2. Profil-Sichtbarkeit für Raumteilnehmer
-- 3. Token-Minting absichern (add_tokens nicht vom Client aufrufbar)
-- ============================================================

-- ============================================================
-- 1. JOIN ROOM RPC (transaktional, umgeht RLS)
-- ============================================================
create or replace function public.join_room_by_code(
  p_invite_code text
)
returns uuid as $$
declare
  v_room_id uuid;
  v_user_id uuid;
  v_existing uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Find room by invite code (security definer bypasses RLS)
  select id into v_room_id
  from public.rooms
  where invite_code = lower(trim(p_invite_code))
    and status = 'waiting';

  if v_room_id is null then
    raise exception 'Room not found or already active';
  end if;

  -- Check if user is already a participant
  select id into v_existing
  from public.room_participants
  where room_id = v_room_id
    and user_id = v_user_id;

  if v_existing is not null then
    raise exception 'Already joined this room';
  end if;

  -- Check user isn't joining their own room
  if exists (select 1 from public.rooms where id = v_room_id and created_by = v_user_id) then
    raise exception 'Cannot join your own room';
  end if;

  -- Join as participant_b
  insert into public.room_participants (room_id, user_id, role)
  values (v_room_id, v_user_id, 'participant_b');

  -- Activate room (triggers thread creation)
  update public.rooms
  set status = 'active'
  where id = v_room_id;

  return v_room_id;
end;
$$ language plpgsql security definer;

-- ============================================================
-- 2. PROFILE VISIBILITY: Raumteilnehmer können einander sehen
-- ============================================================
create policy "Profil sichtbar fuer Raumteilnehmer"
  on public.profiles for select
  using (
    auth.uid() = id
    or exists (
      select 1
      from public.room_participants rp1
      join public.room_participants rp2 on rp1.room_id = rp2.room_id
      where rp1.user_id = auth.uid()
        and rp2.user_id = profiles.id
    )
  );

-- Drop the old restrictive policy (nur eigenes Profil)
drop policy if exists "Eigenes Profil lesen" on public.profiles;

-- ============================================================
-- 3. TOKEN MINTING ABSICHERN
-- Entferne direkte add_tokens Aufrufbarkeit vom Client.
-- Stattdessen: add_tokens_internal (nur für service_role / webhooks)
-- ============================================================

-- Drop the old insecure function
drop function if exists public.add_tokens(uuid, integer);

-- New: only callable with service_role key (not from client anon key)
create or replace function public.add_tokens_internal(
  p_user_id uuid,
  p_amount integer
)
returns boolean as $$
begin
  -- This function should only be called from server-side (webhooks)
  -- The RLS policy on user_tokens prevents client-side UPDATE

  insert into public.user_tokens (user_id, balance, lifetime_purchased)
  values (p_user_id, p_amount, p_amount)
  on conflict (user_id)
  do update set
    balance = user_tokens.balance + p_amount,
    lifetime_purchased = user_tokens.lifetime_purchased + p_amount;

  insert into public.token_transactions (user_id, type, amount, balance_after)
  values (
    p_user_id,
    'purchase',
    p_amount,
    (select balance from public.user_tokens where user_id = p_user_id)
  );

  return true;
end;
$$ language plpgsql security definer;

-- Revoke execute from anon and authenticated roles
revoke execute on function public.add_tokens_internal(uuid, integer) from anon;
revoke execute on function public.add_tokens_internal(uuid, integer) from authenticated;

-- Similarly secure refill_subscription_tokens
revoke execute on function public.refill_subscription_tokens(uuid, integer) from anon;
revoke execute on function public.refill_subscription_tokens(uuid, integer) from authenticated;

-- consume_token stays callable by authenticated users (they consume their own tokens)
-- But add a check that user can only consume their own tokens
create or replace function public.consume_token(
  p_user_id uuid
)
returns boolean as $$
declare
  v_balance integer;
begin
  -- Ensure user can only consume their own tokens
  if auth.uid() != p_user_id then
    return false;
  end if;

  update public.user_tokens
  set
    balance = balance - 1,
    lifetime_consumed = lifetime_consumed + 1
  where user_id = p_user_id
    and balance > 0
  returning balance into v_balance;

  if not found then
    return false;
  end if;

  insert into public.token_transactions (user_id, type, amount, balance_after)
  values (p_user_id, 'consume', -1, v_balance);

  return true;
end;
$$ language plpgsql security definer;
