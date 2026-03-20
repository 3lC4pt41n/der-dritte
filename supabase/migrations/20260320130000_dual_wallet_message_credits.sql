-- ============================================================
-- DER DRITTE – Dual Wallet Message Credits
-- Preserve purchased credits across subscription refills and
-- harden server-side consumption semantics.
-- ============================================================

-- 1. Extend user_tokens with separate subscription and purchased balances.
alter table public.user_tokens
  add column if not exists subscription_balance integer not null default 0,
  add column if not exists purchased_balance integer not null default 0,
  add column if not exists lifetime_subscription_received bigint not null default 0,
  add column if not exists has_unlimited_access boolean not null default false;

update public.user_tokens
set
  purchased_balance = balance,
  subscription_balance = 0
where coalesce(purchased_balance, 0) = 0
  and coalesce(subscription_balance, 0) = 0;

alter table public.user_tokens
  drop constraint if exists user_tokens_subscription_balance_check,
  drop constraint if exists user_tokens_purchased_balance_check;

alter table public.user_tokens
  add constraint user_tokens_subscription_balance_check check (subscription_balance >= 0),
  add constraint user_tokens_purchased_balance_check check (purchased_balance >= 0);

alter table public.user_tokens
  drop column if exists balance;

alter table public.user_tokens
  add column balance integer generated always as (subscription_balance + purchased_balance) stored;

-- 2. Purchased credits are minted into purchased_balance and never overwritten by subscription refills.
drop function if exists public.add_tokens_internal(uuid, integer);

create or replace function public.add_tokens_internal(
  p_user_id uuid,
  p_amount integer,
  p_type text default 'purchase',
  p_metadata jsonb default '{}'::jsonb
)
returns boolean as $$
declare
  v_balance integer;
begin
  if coalesce(auth.role(), '') not in ('service_role', 'supabase_admin') then
    raise exception 'Not allowed';
  end if;

  if p_amount <= 0 then
    raise exception 'Amount must be positive';
  end if;

  insert into public.user_tokens (user_id, purchased_balance, lifetime_purchased)
  values (p_user_id, p_amount, p_amount)
  on conflict (user_id)
  do update set
    purchased_balance = public.user_tokens.purchased_balance + p_amount,
    lifetime_purchased = public.user_tokens.lifetime_purchased + p_amount
  returning balance into v_balance;

  insert into public.token_transactions (user_id, type, amount, balance_after, metadata)
  values (
    p_user_id,
    p_type::public.token_transaction_type,
    p_amount,
    v_balance,
    coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object('target', 'purchased_balance')
  );

  return true;
end;
$$ language plpgsql security definer;

create or replace function public.refill_subscription_tokens(
  p_user_id uuid,
  p_amount integer
)
returns boolean as $$
declare
  v_balance integer;
begin
  if coalesce(auth.role(), '') not in ('service_role', 'supabase_admin') then
    raise exception 'Not allowed';
  end if;

  if p_amount < 0 then
    raise exception 'Amount must not be negative';
  end if;

  insert into public.user_tokens (user_id, subscription_balance, lifetime_subscription_received, last_refill_at)
  values (p_user_id, p_amount, p_amount, now())
  on conflict (user_id)
  do update set
    subscription_balance = excluded.subscription_balance,
    lifetime_subscription_received = public.user_tokens.lifetime_subscription_received + p_amount,
    last_refill_at = now()
  returning balance into v_balance;

  insert into public.token_transactions (user_id, type, amount, balance_after, metadata)
  values (
    p_user_id,
    'subscription',
    p_amount,
    v_balance,
    jsonb_build_object('action', 'refill', 'target', 'subscription_balance')
  );

  return true;
end;
$$ language plpgsql security definer;

create or replace function public.consume_message_credit(
  p_user_id uuid
)
returns boolean as $$
declare
  v_sub_bal integer;
  v_pur_bal integer;
  v_balance integer;
  v_source text;
begin
  if coalesce(auth.role(), '') not in ('service_role', 'supabase_admin')
     and auth.uid() != p_user_id then
    return false;
  end if;

  select subscription_balance, purchased_balance
    into v_sub_bal, v_pur_bal
    from public.user_tokens
    where user_id = p_user_id
    for update;

  if not found then
    raise exception 'User % not found in user_tokens', p_user_id;
  end if;

  if v_sub_bal > 0 then
    update public.user_tokens
    set
      subscription_balance = subscription_balance - 1,
      lifetime_consumed = lifetime_consumed + 1
    where user_id = p_user_id
    returning balance into v_balance;
    v_source := 'subscription';
  elsif v_pur_bal > 0 then
    update public.user_tokens
    set
      purchased_balance = purchased_balance - 1,
      lifetime_consumed = lifetime_consumed + 1
    where user_id = p_user_id
    returning balance into v_balance;
    v_source := 'purchased';
  else
    return false;
  end if;

  insert into public.token_transactions (user_id, type, amount, balance_after, metadata)
  values (
    p_user_id,
    'consume',
    -1,
    v_balance,
    jsonb_build_object('source', v_source)
  );

  return true;
end;
$$ language plpgsql security definer;

create or replace function public.consume_token(
  p_user_id uuid
)
returns boolean as $$
begin
  return public.consume_message_credit(p_user_id);
end;
$$ language plpgsql security definer;

-- 3. Increase non-expiring signup bonus from 5 to 15 purchased credits.
create or replace function public.handle_new_user_tokens()
returns trigger as $$
begin
  insert into public.user_tokens (user_id, purchased_balance)
  values (new.id, 15)
  on conflict do nothing;

  insert into public.token_transactions (user_id, type, amount, balance_after, metadata)
  values (new.id, 'bonus', 15, 15, jsonb_build_object('target', 'purchased_balance'));

  return new;
end;
$$ language plpgsql security definer;

-- 4. Permissions: only authenticated users may consume their own credits.
revoke execute on function public.add_tokens_internal(uuid, integer, text, jsonb) from public;
revoke execute on function public.add_tokens_internal(uuid, integer, text, jsonb) from anon;
revoke execute on function public.add_tokens_internal(uuid, integer, text, jsonb) from authenticated;
grant execute on function public.add_tokens_internal(uuid, integer, text, jsonb) to service_role;

revoke execute on function public.refill_subscription_tokens(uuid, integer) from public;
revoke execute on function public.refill_subscription_tokens(uuid, integer) from anon;
revoke execute on function public.refill_subscription_tokens(uuid, integer) from authenticated;
grant execute on function public.refill_subscription_tokens(uuid, integer) to service_role;

revoke execute on function public.consume_message_credit(uuid) from public;
revoke execute on function public.consume_message_credit(uuid) from anon;
grant execute on function public.consume_message_credit(uuid) to authenticated;
grant execute on function public.consume_message_credit(uuid) to service_role;

revoke execute on function public.consume_token(uuid) from public;
revoke execute on function public.consume_token(uuid) from anon;
grant execute on function public.consume_token(uuid) to authenticated;
grant execute on function public.consume_token(uuid) to service_role;
