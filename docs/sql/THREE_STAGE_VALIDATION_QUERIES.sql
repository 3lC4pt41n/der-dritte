-- Three-Stage Rooms + GFK Essence Cards
-- Validation queries for manual re-audit in Supabase SQL editor.
--
-- Preconditions:
-- - Use a room with exactly 2 participants.
-- - Run as a role that can execute the RPCs and insert test essence rows
--   (service role is easiest for the full script).
--
-- Replace these placeholders first:
--   <ROOM_ID>
--   <USER_A_ID>
--   <USER_B_ID>

-- ------------------------------------------------------------
-- 0) Inspect current participant mapping
-- ------------------------------------------------------------
select room_id, role, user_id, ready_for_shared_room
from room_participants
where room_id = '<ROOM_ID>'::uuid
order by role;

-- ------------------------------------------------------------
-- 1) Status automaton robustness
-- Sequence under test:
--   A ready -> B ready -> B unready -> A ready again -> B ready again
-- Expected:
--   private_phase -> ready_phase -> private_phase -> private_phase -> ready_phase
-- ------------------------------------------------------------

select set_config('request.jwt.claim.role', 'authenticated', true);

-- A ready = true
select set_config('request.jwt.claim.sub', '<USER_A_ID>', true);
select set_ready_for_shared_room('<ROOM_ID>'::uuid, true);
select status as status_after_a_ready
from rooms
where id = '<ROOM_ID>'::uuid;

-- B ready = true
select set_config('request.jwt.claim.sub', '<USER_B_ID>', true);
select set_ready_for_shared_room('<ROOM_ID>'::uuid, true);
select status as status_after_b_ready
from rooms
where id = '<ROOM_ID>'::uuid;

-- B retracts readiness
select set_ready_for_shared_room('<ROOM_ID>'::uuid, false);
select status as status_after_b_unready
from rooms
where id = '<ROOM_ID>'::uuid;

-- A sets readiness again while B is still false
select set_config('request.jwt.claim.sub', '<USER_A_ID>', true);
select set_ready_for_shared_room('<ROOM_ID>'::uuid, true);
select status as status_after_a_ready_again
from rooms
where id = '<ROOM_ID>'::uuid;

-- B sets readiness to true again
select set_config('request.jwt.claim.sub', '<USER_B_ID>', true);
select set_ready_for_shared_room('<ROOM_ID>'::uuid, true);
select status as status_after_b_ready_again
from rooms
where id = '<ROOM_ID>'::uuid;

-- Optional: activate shared room (must be in ready_phase)
select activate_shared_room('<ROOM_ID>'::uuid);
select status as status_after_activation
from rooms
where id = '<ROOM_ID>'::uuid;

-- ------------------------------------------------------------
-- 2) Thread existence checks (staged creation / idempotency)
-- ------------------------------------------------------------
select scope, count(*) as cnt
from threads
where room_id = '<ROOM_ID>'::uuid
group by scope
order by scope;

-- Expect each scope at most once:
-- private_a = 1, private_b = 1, shared = 1 (after activation)

-- ------------------------------------------------------------
-- 3) Essence visibility matrix checks (A vs B vs outsider)
-- ------------------------------------------------------------
-- Create a synthetic test card
with inserted as (
  insert into essence_cards (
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
    '<ROOM_ID>'::uuid,
    'manual',
    'A observation text',
    'B observation text',
    'A feelings text',
    'B feelings text',
    'A needs text',
    'B needs text',
    'A common ground',
    'B common ground',
    'A next step',
    'B next step'
  )
  returning id
)
select * from inserted;

-- A perspective
select set_config('request.jwt.claim.sub', '<USER_A_ID>', true);
select
  observation,
  my_feelings,
  my_needs,
  common_ground,
  next_step
from essence_cards_view
where room_id = '<ROOM_ID>'::uuid
order by created_at desc
limit 1;

-- B perspective
select set_config('request.jwt.claim.sub', '<USER_B_ID>', true);
select
  observation,
  my_feelings,
  my_needs,
  common_ground,
  next_step
from essence_cards_view
where room_id = '<ROOM_ID>'::uuid
order by created_at desc
limit 1;

-- Outsider perspective (should see 0 rows)
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000000', true);
select count(*) as outsider_visible_rows
from essence_cards_view
where room_id = '<ROOM_ID>'::uuid;

-- ------------------------------------------------------------
-- 4) Legacy compatibility quick checks
-- ------------------------------------------------------------
-- Legacy active rooms should still be routable in shared scope.
select id, status
from rooms
where status in ('active', 'shared_active')
order by updated_at desc
limit 20;

-- Legacy essences + new GFK cards side by side
select
  'legacy' as source,
  e.room_id,
  e.created_at,
  e.kind as marker
from essences e
where e.room_id = '<ROOM_ID>'::uuid
union all
select
  'gfk' as source,
  c.room_id,
  c.created_at,
  c.trigger_phase as marker
from essence_cards c
where c.room_id = '<ROOM_ID>'::uuid
order by created_at desc;
