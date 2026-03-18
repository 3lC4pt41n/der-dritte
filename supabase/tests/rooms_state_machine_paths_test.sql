begin;

create extension if not exists pgtap;

select plan(19);

select public.has_function('public'::name, 'set_ready_for_shared_room'::name, array['uuid', 'boolean']::name[], 'set_ready_for_shared_room(uuid, boolean) exists'::text);
select public.has_function('public'::name, 'activate_shared_room'::name, array['uuid']::name[], 'activate_shared_room(uuid) exists'::text);
select public.has_function('public'::name, 'pause_room'::name, array['uuid']::name[], 'pause_room(uuid) exists'::text);
select public.has_function('public'::name, 'resume_room'::name, array['uuid']::name[], 'resume_room(uuid) exists'::text);

-- Use pg_temp search_path so temp tables shadow the real ones for RPC testing.
-- pgTAP assertions must be schema-qualified because pg_temp takes priority.
set local search_path = pg_temp, public;

create temporary table rooms (
  id uuid primary key,
  status room_status not null,
  status_before_pause room_status,
  updated_at timestamptz not null default now()
);

create temporary table room_participants (
  id uuid primary key,
  room_id uuid not null,
  user_id uuid not null,
  ready_for_shared_room boolean not null default false
);

drop trigger if exists on_readiness_change_test on room_participants;
create trigger on_readiness_change_test
  after update of ready_for_shared_room on room_participants
  for each row
  execute function public.check_shared_room_readiness();

insert into rooms (id, status, updated_at)
values ('00000000-0000-0000-0000-000000000101', 'private_phase', now() - interval '5 minutes');

insert into room_participants (id, room_id, user_id, ready_for_shared_room)
values
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', false),
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000b2', false);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);
select public.is((select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid), 'private_phase'::text, 'A ready alone keeps room in private_phase'::text);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);
select public.is((select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid), 'ready_phase'::text, 'A ready + B ready transitions to ready_phase'::text);

select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, false);
select public.is((select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid), 'private_phase'::text, 'B unready retracts room back to private_phase'::text);

select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);
select public.is((select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid), 'ready_phase'::text, 'B ready again transitions room back to ready_phase'::text);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000ff', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select public.throws_ok(
  $$select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);$$,
  'Not a participant'::text,
  'Non-participant cannot toggle readiness'::text
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);
select public.cmp_ok((select updated_at from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid), '>'::text, now() - interval '1 minute', 'Readiness RPC touches rooms.updated_at'::text);

select public.is(
  (set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true)->>'ready')::text,
  'true'::text,
  'set_ready_for_shared_room returns ready=true payload'::text
);

select public.is(
  (activate_shared_room('00000000-0000-0000-0000-000000000101'::uuid)->>'status')::text,
  'shared_active'::text,
  'activate_shared_room returns shared_active'::text
);
select public.is((select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid), 'shared_active'::text, 'Room status is shared_active after activation'::text);

select pause_room('00000000-0000-0000-0000-000000000101'::uuid);
select public.is((select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid), 'paused'::text, 'pause_room sets status paused'::text);
select public.is((select status_before_pause::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid), 'shared_active'::text, 'pause_room stores previous status'::text);

select resume_room('00000000-0000-0000-0000-000000000101'::uuid);
select public.is((select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid), 'shared_active'::text, 'resume_room restores previous status'::text);
select public.is_null((select status_before_pause from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid), 'resume_room clears status_before_pause'::text);

select public.throws_ok(
  $$select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);$$,
  'Cannot change readiness in current room state'::text,
  'Readiness change is blocked outside private/ready phases'::text
);

update rooms
set status = 'private_phase', status_before_pause = null
where id = '00000000-0000-0000-0000-000000000101'::uuid;

select public.throws_ok(
  $$select activate_shared_room('00000000-0000-0000-0000-000000000101'::uuid);$$,
  'Room is not ready for shared phase'::text,
  'Shared activation requires ready_phase'::text
);

select * from public.finish();

rollback;
