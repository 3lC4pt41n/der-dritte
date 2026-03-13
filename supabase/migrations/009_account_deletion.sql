-- ============================================================
-- DER DRITTE – Migration 009: Account Deletion Support
-- 1. Add ON DELETE SET NULL to messages.sender_user_id
-- 2. Add ON DELETE CASCADE to room_participants.user_id
-- 3. Add ON DELETE SET NULL to essences.user_id
-- 4. Add ON DELETE SET NULL to rooms.created_by
-- 5. Add ON DELETE CASCADE to token_transactions.user_id
-- 6. Add ON DELETE SET NULL to safety_incidents.user_id
--
-- This ensures that deleting auth.users cascades cleanly:
--   auth.users → profiles (cascade) → all dependent tables
--   Messages are preserved (sender_user_id set to NULL)
--   Rooms are preserved (created_by set to NULL)
--   Participations are removed (cascade)
--   Token data is removed (cascade)
-- ============================================================

-- 1. messages.sender_user_id → SET NULL on profile deletion
alter table public.messages
  drop constraint if exists messages_sender_user_id_fkey;

alter table public.messages
  add constraint messages_sender_user_id_fkey
  foreign key (sender_user_id)
  references public.profiles(id)
  on delete set null;

-- 2. room_participants.user_id → CASCADE on profile deletion
alter table public.room_participants
  drop constraint if exists room_participants_user_id_fkey;

alter table public.room_participants
  add constraint room_participants_user_id_fkey
  foreign key (user_id)
  references public.profiles(id)
  on delete cascade;

-- 3. essences.user_id → SET NULL on profile deletion
alter table public.essences
  drop constraint if exists essences_user_id_fkey;

alter table public.essences
  add constraint essences_user_id_fkey
  foreign key (user_id)
  references public.profiles(id)
  on delete set null;

-- 4. rooms.created_by → SET NULL on profile deletion
alter table public.rooms
  alter column created_by drop not null;

alter table public.rooms
  drop constraint if exists rooms_created_by_fkey;

alter table public.rooms
  add constraint rooms_created_by_fkey
  foreign key (created_by)
  references public.profiles(id)
  on delete set null;

-- 5. token_transactions.user_id → CASCADE on profile deletion
alter table public.token_transactions
  drop constraint if exists token_transactions_user_id_fkey;

alter table public.token_transactions
  add constraint token_transactions_user_id_fkey
  foreign key (user_id)
  references public.profiles(id)
  on delete cascade;

-- 6. safety_incidents.user_id → SET NULL (if column exists)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'safety_incidents'
      and column_name = 'user_id'
  ) then
    execute 'alter table public.safety_incidents drop constraint if exists safety_incidents_user_id_fkey';
    execute 'alter table public.safety_incidents add constraint safety_incidents_user_id_fkey foreign key (user_id) references public.profiles(id) on delete set null';
  end if;
end $$;
