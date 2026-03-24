begin;

create extension if not exists pgtap;

select plan(13);

-- Core state machine contract
select has_type('public', 'room_status', 'room_status enum exists');
select enum_has_labels(
  'public',
  'room_status',
  array['waiting', 'private_phase', 'ready_phase', 'shared_active', 'active', 'paused', 'closed', 'terminated_safety'],
  'room_status contains three-stage + legacy + paused/closed + safety labels'
);

-- Readiness contract
select has_column('public', 'room_participants', 'ready_for_shared_room', 'room_participants has readiness column');
select has_function('public', 'set_ready_for_shared_room', array['uuid', 'boolean'], 'set_ready_for_shared_room(uuid, boolean) exists');
select has_trigger('public', 'room_participants', 'on_readiness_change', 'readiness trigger exists on room_participants');
select has_function('public', 'check_shared_room_readiness', array[]::text[], 'check_shared_room_readiness() exists');

-- Shared activation contract
select has_function('public', 'activate_shared_room', array['uuid'], 'activate_shared_room(uuid) exists');
select has_trigger('public', 'rooms', 'on_room_shared_active', 'shared-thread trigger exists');

-- Staged thread creation contract
select has_trigger('public', 'rooms', 'on_room_created_private_a', 'private_a creation trigger exists');
select has_table('public', 'threads', 'threads table exists');

-- Visibility/read model contract
select has_view('public', 'room_state_view', 'room_state_view exists');
select has_view('public', 'essence_cards_view', 'essence_cards_view exists');
select has_table('public', 'essence_cards', 'essence_cards table exists');

select * from finish();

rollback;
