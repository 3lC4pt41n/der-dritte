-- ============================================================
-- DER DRITTE – Datenbankschema
-- Ein gemeinsamer digitaler Freund zur Verstaendigung
-- ============================================================

-- Enable required extensions
create extension if not exists "uuid-ossp";

-- ============================================================
-- 1. PROFILES
-- ============================================================
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  display_name text not null,
  avatar_url text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.profiles enable row level security;

create policy "Eigenes Profil lesen"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Eigenes Profil erstellen"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Eigenes Profil aktualisieren"
  on public.profiles for update
  using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', 'Anonym')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- 2. ROOMS (Mediationsraeume)
-- ============================================================
create type room_status as enum ('waiting', 'active', 'paused', 'closed');

create table public.rooms (
  id uuid default uuid_generate_v4() primary key,
  created_by uuid references public.profiles(id) not null,
  status room_status default 'waiting' not null,
  title text,
  invite_code text unique default encode(gen_random_bytes(6), 'hex'),
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.rooms enable row level security;

-- ============================================================
-- 3. ROOM PARTICIPANTS
-- ============================================================
create type participant_role as enum ('participant_a', 'participant_b');

create table public.room_participants (
  id uuid default uuid_generate_v4() primary key,
  room_id uuid references public.rooms(id) on delete cascade not null,
  user_id uuid references public.profiles(id) not null,
  role participant_role not null,
  joined_at timestamptz default now() not null,
  unique(room_id, user_id),
  unique(room_id, role)
);

alter table public.room_participants enable row level security;

-- Policies: Nur Teilnehmer sehen ihren Raum
create policy "Raum sichtbar fuer Teilnehmer"
  on public.rooms for select
  using (
    exists (
      select 1 from public.room_participants
      where room_participants.room_id = rooms.id
      and room_participants.user_id = auth.uid()
    )
  );

create policy "Raum erstellen"
  on public.rooms for insert
  with check (auth.uid() = created_by);

create policy "Raum aktualisieren fuer Ersteller"
  on public.rooms for update
  using (auth.uid() = created_by);

create policy "Teilnahme sichtbar fuer Raumteilnehmer"
  on public.room_participants for select
  using (
    exists (
      select 1 from public.room_participants as rp
      where rp.room_id = room_participants.room_id
      and rp.user_id = auth.uid()
    )
  );

create policy "Teilnahme erstellen"
  on public.room_participants for insert
  with check (auth.uid() = user_id);

-- ============================================================
-- 4. THREADS (privat_a, privat_b, shared)
-- ============================================================
create type thread_scope as enum ('private_a', 'private_b', 'shared');

create table public.threads (
  id uuid default uuid_generate_v4() primary key,
  room_id uuid references public.rooms(id) on delete cascade not null,
  scope thread_scope not null,
  created_at timestamptz default now() not null,
  unique(room_id, scope)
);

alter table public.threads enable row level security;

-- Private Threads: nur der jeweilige Teilnehmer
-- Shared Thread: beide Teilnehmer
create policy "Thread-Zugriff"
  on public.threads for select
  using (
    case
      when scope = 'private_a' then
        exists (
          select 1 from public.room_participants
          where room_participants.room_id = threads.room_id
          and room_participants.user_id = auth.uid()
          and room_participants.role = 'participant_a'
        )
      when scope = 'private_b' then
        exists (
          select 1 from public.room_participants
          where room_participants.room_id = threads.room_id
          and room_participants.user_id = auth.uid()
          and room_participants.role = 'participant_b'
        )
      when scope = 'shared' then
        exists (
          select 1 from public.room_participants
          where room_participants.room_id = threads.room_id
          and room_participants.user_id = auth.uid()
        )
      else false
    end
  );

-- Auto-create threads when room becomes active
create or replace function public.create_room_threads()
returns trigger as $$
begin
  if new.status = 'active' and old.status = 'waiting' then
    insert into public.threads (room_id, scope)
    values
      (new.id, 'private_a'),
      (new.id, 'private_b'),
      (new.id, 'shared')
    on conflict do nothing;
  end if;
  return new;
end;
$$ language plpgsql security definer;

create trigger on_room_activated
  after update on public.rooms
  for each row execute procedure public.create_room_threads();

-- ============================================================
-- 5. MESSAGES
-- ============================================================
create type sender_type as enum ('user', 'mediator');

create table public.messages (
  id uuid default uuid_generate_v4() primary key,
  thread_id uuid references public.threads(id) on delete cascade not null,
  sender_type sender_type not null,
  sender_user_id uuid references public.profiles(id),
  content text not null,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now() not null
);

alter table public.messages enable row level security;

-- Messages erben die Thread-Sichtbarkeit
create policy "Nachrichten lesen"
  on public.messages for select
  using (
    exists (
      select 1 from public.threads
      where threads.id = messages.thread_id
      -- Thread-Policy greift hier automatisch durch RLS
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

create policy "Nachricht senden"
  on public.messages for insert
  with check (
    sender_type = 'user'
    and sender_user_id = auth.uid()
    and exists (
      select 1 from public.threads
      join public.room_participants on room_participants.room_id = threads.room_id
      where threads.id = messages.thread_id
      and room_participants.user_id = auth.uid()
    )
  );

-- Index fuer schnelle Thread-Abfragen
create index idx_messages_thread_created
  on public.messages (thread_id, created_at desc);

-- ============================================================
-- 6. ESSENCES (Kernaussagen, Beduerfnisse, Zusammenfassungen)
-- ============================================================
create type essence_kind as enum (
  'needs',        -- Erkannte Beduerfnisse
  'summary',      -- Zusammenfassung des Gesagten
  'hot_topics',   -- Aktuelle Streitpunkte
  'agreements',   -- Gefundene Gemeinsamkeiten
  'bridge'        -- Brueckentext fuer den Shared Room
);

create table public.essences (
  id uuid default uuid_generate_v4() primary key,
  room_id uuid references public.rooms(id) on delete cascade not null,
  user_id uuid references public.profiles(id),  -- null = beide / raumbezogen
  kind essence_kind not null,
  content text not null,
  version integer default 1 not null,
  created_at timestamptz default now() not null
);

alter table public.essences enable row level security;

-- Essenzen: eigene privat, raumbezogene fuer beide
create policy "Essenzen lesen"
  on public.essences for select
  using (
    exists (
      select 1 from public.room_participants
      where room_participants.room_id = essences.room_id
      and room_participants.user_id = auth.uid()
    )
    and (
      -- Raumbezogene Essenzen (bridge, agreements) fuer alle
      essences.user_id is null
      -- Eigene Essenzen
      or essences.user_id = auth.uid()
    )
  );

create index idx_essences_room_kind
  on public.essences (room_id, kind, version desc);

-- ============================================================
-- 7. REALTIME aktivieren
-- ============================================================
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.essences;
alter publication supabase_realtime add table public.rooms;

-- ============================================================
-- 8. Updated-at Trigger
-- ============================================================
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

create trigger set_rooms_updated_at
  before update on public.rooms
  for each row execute procedure public.set_updated_at();
