begin;

create extension if not exists pgtap;

select plan(19);

select has_function('public', 'set_ready_for_shared_room', array['uuid', 'boolean'], 'set_ready_for_shared_room(uuid, boolean) exists');
select has_function('public', 'activate_shared_room', array['uuid'], 'activate_shared_room(uuid) exists');
select has_function('public', 'pause_room', array['uuid'], 'pause_room(uuid) exists');
select has_function('public', 'resume_room', array['uuid'], 'resume_room(uuid) exists');

-- Use pg_temp search_path so temp tables shadow the real ones for RPC testing.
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

-- ---- Helper: pgTAP's is(anyelement,anyelement,text) cannot resolve ----
-- ---- is(text,text,unknown). We use ok() + equality checks instead.  ----

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);
select ok(
  (select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid) = 'private_phase',
  'A ready alone keeps room in private_phase'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);
select ok(
  (select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid) = 'ready_phase',
  'A ready + B ready transitions to ready_phase'
);

select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, false);
select ok(
  (select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid) = 'private_phase',
  'B unready retracts room back to private_phase'
);

select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);
select ok(
  (select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid) = 'ready_phase',
  'B ready again transitions room back to ready_phase'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000ff', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select throws_ok(
  $$select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);$$,
  'Not a participant',
  'Non-participant cannot toggle readiness'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);
select ok(
  (select updated_at from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid) > now() - interval '1 minute',
  'Readiness RPC touches rooms.updated_at'
);

select ok(
  (set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true)->>'ready') = 'true',
  'set_ready_for_shared_room returns ready=true payload'
);

select ok(
  (activate_shared_room('00000000-0000-0000-0000-000000000101'::uuid)->>'status') = 'shared_active',
  'activate_shared_room returns shared_active'
);
select ok(
  (select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid) = 'shared_active',
  'Room status is shared_active after activation'
);

select pause_room('00000000-0000-0000-0000-000000000101'::uuid);
select ok(
  (select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid) = 'paused',
  'pause_room sets status paused'
);
select ok(
  (select status_before_pause::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid) = 'shared_active',
  'pause_room stores previous status'
);

select resume_room('00000000-0000-0000-0000-000000000101'::uuid);
select ok(
  (select status::text from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid) = 'shared_active',
  'resume_room restores previous status'
);
select ok(
  (select status_before_pause from rooms where id = '00000000-0000-0000-0000-000000000101'::uuid) is null,
  'resume_room clears status_before_pause'
);

select throws_ok(
  $$select set_ready_for_shared_room('00000000-0000-0000-0000-000000000101'::uuid, true);$$,
  'Cannot change readiness in current room state',
  'Readiness change is blocked outside private/ready phases'
);

update rooms
set status = 'private_phase', status_before_pause = null
where id = '00000000-0000-0000-0000-000000000101'::uuid;

select throws_ok(
  $$select activate_shared_room('00000000-0000-0000-0000-000000000101'::uuid);$$,
  'Room is not ready for shared phase',
  'Shared activation requires ready_phase'
);

select * from finish();

rollback;
