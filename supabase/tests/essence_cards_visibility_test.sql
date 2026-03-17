begin;

create extension if not exists pgtap;

select plan(9);

select has_view('public', 'essence_cards_view', 'essence_cards_view exists');
select has_function('public', 'is_person_a', array['uuid'], 'is_person_a(uuid) exists');

set local session_replication_role = replica;

insert into rooms (id, created_by, status, invite_code)
values ('00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-00000000aa01', 'private_phase', 'ecv301');

insert into room_participants (id, room_id, user_id, role, ready_for_shared_room)
values
  ('00000000-0000-0000-0000-000000000311', '00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-0000000000a1', 'participant_a', false),
  ('00000000-0000-0000-0000-000000000312', '00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-0000000000b2', 'participant_b', false);

insert into essence_cards (
  id,
  room_id,
  trigger_phase,
  observation_person_a_lang,
  observation_person_b_lang,
  feelings_person_a,
  feelings_person_b,
  needs_person_a,
  needs_person_b,
  common_ground_person_a_lang,
  common_ground_person_b_lang,
  next_step_person_a_lang,
  next_step_person_b_lang
)
values (
  '00000000-0000-0000-0000-000000000321',
  '00000000-0000-0000-0000-000000000301',
  'after_private',
  'A observation',
  'B observation',
  'A feelings',
  'B feelings',
  'A needs',
  'B needs',
  'A common ground',
  'B common ground',
  'A next step',
  'B next step'
);

set local session_replication_role = origin;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is(
  (select observation from essence_cards_view where room_id = '00000000-0000-0000-0000-000000000301'::uuid limit 1),
  'A observation',
  'Participant A sees own observation language'
);
select is(
  (select my_feelings from essence_cards_view where room_id = '00000000-0000-0000-0000-000000000301'::uuid limit 1),
  'A feelings',
  'Participant A sees own feelings'
);
select is(
  (select my_needs from essence_cards_view where room_id = '00000000-0000-0000-0000-000000000301'::uuid limit 1),
  'A needs',
  'Participant A sees own needs'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is(
  (select observation from essence_cards_view where room_id = '00000000-0000-0000-0000-000000000301'::uuid limit 1),
  'B observation',
  'Participant B sees own observation language'
);
select is(
  (select my_feelings from essence_cards_view where room_id = '00000000-0000-0000-0000-000000000301'::uuid limit 1),
  'B feelings',
  'Participant B sees own feelings'
);
select is(
  (select my_needs from essence_cards_view where room_id = '00000000-0000-0000-0000-000000000301'::uuid limit 1),
  'B needs',
  'Participant B sees own needs'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000ff', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is(
  (select count(*)::int from essence_cards_view where room_id = '00000000-0000-0000-0000-000000000301'::uuid),
  0,
  'Non-participant sees zero rows'
);

select * from finish();

rollback;
