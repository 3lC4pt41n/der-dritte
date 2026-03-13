-- ============================================================
-- DER DRITTE – Migration 007: Safety incidents
-- Stores high-risk safety detections for operational escalation.
-- ============================================================

create table if not exists public.safety_incidents (
  id uuid default uuid_generate_v4() primary key,
  room_id uuid references public.rooms(id) on delete cascade not null,
  thread_id uuid references public.threads(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete set null,
  scope text not null check (scope in ('private', 'shared')),
  language text not null,
  matched_pattern text not null,
  message_excerpt text not null,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now() not null
);

alter table public.safety_incidents enable row level security;

-- No client policies on purpose: this table is for server-side escalation only.

create index if not exists idx_safety_incidents_room_created
  on public.safety_incidents (room_id, created_at desc);

create index if not exists idx_safety_incidents_user_created
  on public.safety_incidents (user_id, created_at desc);
