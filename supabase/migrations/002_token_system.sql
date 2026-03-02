-- ============================================================
-- DER DRITTE – Token System
-- Tracks message token balances for purchases & subscriptions
-- ============================================================

-- ============================================================
-- 1. USER TOKENS TABLE
-- ============================================================
create table public.user_tokens (
  user_id uuid references public.profiles(id) on delete cascade primary key,
  balance integer default 0 not null check (balance >= 0),
  lifetime_purchased integer default 0 not null,
  lifetime_consumed integer default 0 not null,
  last_refill_at timestamptz,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.user_tokens enable row level security;

-- User can only see/modify their own token balance
create policy "Eigene Tokens lesen"
  on public.user_tokens for select
  using (auth.uid() = user_id);

create policy "Eigene Tokens erstellen"
  on public.user_tokens for insert
  with check (auth.uid() = user_id);

-- Updated-at trigger
create trigger set_user_tokens_updated_at
  before update on public.user_tokens
  for each row execute procedure public.set_updated_at();

-- ============================================================
-- 2. TOKEN TRANSACTIONS LOG
-- ============================================================
create type token_transaction_type as enum (
  'purchase',        -- One-time token package
  'subscription',    -- Monthly subscription refill
  'consume',         -- Message sent
  'refund',          -- Refund
  'bonus'            -- Promotional/bonus tokens
);

create table public.token_transactions (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) not null,
  type token_transaction_type not null,
  amount integer not null, -- positive = credit, negative = debit
  balance_after integer not null,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now() not null
);

alter table public.token_transactions enable row level security;

create policy "Eigene Transaktionen lesen"
  on public.token_transactions for select
  using (auth.uid() = user_id);

create index idx_token_transactions_user_created
  on public.token_transactions (user_id, created_at desc);

-- ============================================================
-- 3. ADD TOKENS FUNCTION (called after purchase)
-- ============================================================
create or replace function public.add_tokens(
  p_user_id uuid,
  p_amount integer
)
returns boolean as $$
begin
  -- Upsert user_tokens
  insert into public.user_tokens (user_id, balance, lifetime_purchased)
  values (p_user_id, p_amount, p_amount)
  on conflict (user_id)
  do update set
    balance = user_tokens.balance + p_amount,
    lifetime_purchased = user_tokens.lifetime_purchased + p_amount;

  -- Log transaction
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

-- ============================================================
-- 4. CONSUME TOKEN FUNCTION (called when sending message)
-- ============================================================
create or replace function public.consume_token(
  p_user_id uuid
)
returns boolean as $$
declare
  v_balance integer;
begin
  -- Check and decrement balance atomically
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

  -- Log transaction
  insert into public.token_transactions (user_id, type, amount, balance_after)
  values (p_user_id, 'consume', -1, v_balance);

  return true;
end;
$$ language plpgsql security definer;

-- ============================================================
-- 5. SUBSCRIPTION REFILL FUNCTION (called by webhook/cron)
-- ============================================================
create or replace function public.refill_subscription_tokens(
  p_user_id uuid,
  p_amount integer
)
returns boolean as $$
begin
  -- Upsert with new balance (replace, not add)
  insert into public.user_tokens (user_id, balance, last_refill_at)
  values (p_user_id, p_amount, now())
  on conflict (user_id)
  do update set
    balance = p_amount,
    last_refill_at = now();

  -- Log transaction
  insert into public.token_transactions (user_id, type, amount, balance_after)
  values (p_user_id, 'subscription', p_amount, p_amount);

  return true;
end;
$$ language plpgsql security definer;

-- ============================================================
-- 6. AUTO-CREATE TOKEN ROW ON USER SIGNUP
-- ============================================================
create or replace function public.handle_new_user_tokens()
returns trigger as $$
begin
  insert into public.user_tokens (user_id, balance)
  values (new.id, 5)  -- 5 free tokens for new users
  on conflict do nothing;

  -- Log bonus
  insert into public.token_transactions (user_id, type, amount, balance_after)
  values (new.id, 'bonus', 5, 5);

  return new;
end;
$$ language plpgsql security definer;

create trigger on_profile_created_tokens
  after insert on public.profiles
  for each row execute procedure public.handle_new_user_tokens();
