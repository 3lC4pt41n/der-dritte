-- ============================================================
-- DER DRITTE – Migration 006: Dual-Language Support
--
-- 1. profiles.language – bevorzugte Sprache des Users
-- 2. messages.target_user_id – Mediator-Antwort nur fuer einen User sichtbar
-- 3. RLS-Anpassung fuer target_user_id
-- 4. handle_new_user Trigger Update (Sprache aus Signup-Metadata)
-- ============================================================

-- ============================================================
-- 1. PROFILES: Sprachpraeferenz
-- ============================================================
alter table public.profiles
  add column if not exists language text not null default 'de';

comment on column public.profiles.language is
  'Bevorzugte Sprache (de, en, es, fr, it, ru). Gesetzt beim Onboarding aus Device-Sprache.';

-- ============================================================
-- 2. MESSAGES: Target-User fuer gezielte Mediator-Antworten
-- ============================================================
alter table public.messages
  add column if not exists target_user_id uuid references public.profiles(id);

comment on column public.messages.target_user_id is
  'Wenn gesetzt: Nachricht nur fuer diesen User sichtbar. NULL = fuer alle sichtbar (User-Nachrichten, Single-Language-Mediator-Antworten).';

create index if not exists idx_messages_target_user
  on public.messages (target_user_id)
  where target_user_id is not null;

-- ============================================================
-- 3. RLS: Messages-Policy erweitern um target_user_id
--    Alte Policy droppen, neue erstellen mit zusaetzlichem Filter.
-- ============================================================
drop policy if exists "Nachrichten lesen" on public.messages;

create policy "Nachrichten lesen"
  on public.messages for select
  using (
    -- Schritt 1: target_user_id-Filter
    -- NULL = sichtbar fuer alle, sonst nur fuer den Ziel-User
    (target_user_id is null or target_user_id = auth.uid())
    -- Schritt 2: Thread-Scope-Filter (wie bisher)
    and exists (
      select 1 from public.threads
      where threads.id = messages.thread_id
      and (
        case
          when threads.scope = 'private_a' then
            exists (
              select 1 from public.room_participants
              where room_participants.room_id = threads.room_id
              and room_participants.user_id = auth.uid()
              and room_participants.role = 'participant_a'
            )
          when threads.scope = 'private_b' then
            exists (
              select 1 from public.room_participants
              where room_participants.room_id = threads.room_id
              and room_participants.user_id = auth.uid()
              and room_participants.role = 'participant_b'
            )
          when threads.scope = 'shared' then
            exists (
              select 1 from public.room_participants
              where room_participants.room_id = threads.room_id
              and room_participants.user_id = auth.uid()
            )
          else false
        end
      )
    )
  );

-- ============================================================
-- 4. handle_new_user: Sprache aus raw_user_meta_data uebernehmen
-- ============================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name, language)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', 'Anonym'),
    coalesce(new.raw_user_meta_data->>'language', 'de')
  );
  return new;
end;
$$ language plpgsql security definer;
