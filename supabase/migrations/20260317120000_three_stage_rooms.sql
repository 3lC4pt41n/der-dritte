-- ============================================================
-- Migration 20260317120000: Three-Stage Room Status + Readiness
-- ============================================================
-- Extends room_status with private_phase, ready_phase, shared_active.
-- Adds readiness tracking and auto-transition triggers.
-- 'active' is preserved for legacy rooms.
--
-- ROOM STATE MACHINE:
--   waiting ──[B joins]──→ private_phase
--   private_phase ──[both ready]──→ ready_phase
--   ready_phase ──[either un-readies]──→ private_phase
--   ready_phase ──[activate_shared_room()]──→ shared_active
--   any active ──[pause_room()]──→ paused
--   paused ──[resume_room()]──→ (previous state)
--   shared_active ──[close]──→ closed
--
-- DB OBJECTS CREATED:
--   - room_status enum values: private_phase, ready_phase, shared_active
--   - room_participants.ready_for_shared_room column
--   - check_shared_room_readiness() trigger function
--   - create_private_a_thread() trigger function
--   - create_shared_thread_on_active() trigger function
--   - join_room_by_code() RPC (rewritten)
--   - activate_shared_room() RPC
--   - set_ready_for_shared_room() RPC
--   - room_state_view (security-definer view for partner data)
-- ============================================================

-- 1. Extend room_status enum
ALTER TYPE room_status ADD VALUE IF NOT EXISTS 'private_phase' BEFORE 'active';
ALTER TYPE room_status ADD VALUE IF NOT EXISTS 'ready_phase' BEFORE 'active';
ALTER TYPE room_status ADD VALUE IF NOT EXISTS 'shared_active' BEFORE 'active';

-- 2. Add readiness flag to room_participants
ALTER TABLE room_participants
  ADD COLUMN IF NOT EXISTS ready_for_shared_room BOOLEAN DEFAULT false;

-- 3. Trigger: auto-transition to ready_phase when both ready
-- SAFETY: The WHERE clauses (status = 'private_phase' / 'ready_phase') ensure this trigger
-- is a no-op for rooms in paused, closed, shared_active, or any other status.
-- Additionally, set_ready_for_shared_room() RPC guards against readiness changes outside private_phase/ready_phase.
CREATE OR REPLACE FUNCTION check_shared_room_readiness()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.ready_for_shared_room = true THEN
    IF (SELECT COUNT(*) FROM room_participants
        WHERE room_id = NEW.room_id AND ready_for_shared_room = true) = 2
    THEN
      UPDATE rooms SET status = 'ready_phase'
        WHERE id = NEW.room_id AND status = 'private_phase';
    END IF;
  END IF;

  -- Retraction: if someone un-readies during ready_phase
  IF NEW.ready_for_shared_room = false AND OLD.ready_for_shared_room = true THEN
    UPDATE rooms SET status = 'private_phase'
      WHERE id = NEW.room_id AND status = 'ready_phase';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_readiness_change ON room_participants;
CREATE TRIGGER on_readiness_change
  AFTER UPDATE OF ready_for_shared_room ON room_participants
  FOR EACH ROW
  EXECUTE FUNCTION check_shared_room_readiness();

-- 4. Create private_a thread on room creation (for Person A)
CREATE OR REPLACE FUNCTION create_private_a_thread()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'waiting' THEN
    INSERT INTO threads (room_id, scope)
    VALUES (NEW.id, 'private_a')
    ON CONFLICT (room_id, scope) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_room_created_private_a ON rooms;
CREATE TRIGGER on_room_created_private_a
  AFTER INSERT ON rooms
  FOR EACH ROW
  EXECUTE FUNCTION create_private_a_thread();

-- 5. Create shared thread when room transitions to shared_active
CREATE OR REPLACE FUNCTION create_shared_thread_on_active()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'shared_active' AND OLD.status != 'shared_active' THEN
    INSERT INTO threads (room_id, scope)
    VALUES (NEW.id, 'shared')
    ON CONFLICT (room_id, scope) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_room_shared_active ON rooms;
CREATE TRIGGER on_room_shared_active
  AFTER UPDATE ON rooms
  FOR EACH ROW
  EXECUTE FUNCTION create_shared_thread_on_active();

-- 6. Update join_room_by_code() — MUST drop first (return type changes from uuid to uuid are ok,
--    but the function body changes significantly)
-- NOTE: We keep RETURNS UUID to maintain client compatibility.
DROP FUNCTION IF EXISTS join_room_by_code(TEXT);
CREATE FUNCTION join_room_by_code(p_invite_code TEXT)
RETURNS UUID AS $$
DECLARE
  v_room_id UUID;
  v_user_id UUID := auth.uid();
  v_existing UUID;
  v_room_status TEXT;
  v_room_creator UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Find room by invite code
  SELECT id, status::text, created_by
  INTO v_room_id, v_room_status, v_room_creator
  FROM rooms
  WHERE invite_code = lower(trim(p_invite_code))
  LIMIT 1;

  IF v_room_id IS NULL THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  IF v_room_creator = v_user_id THEN
    RAISE EXCEPTION 'Cannot join your own room';
  END IF;

  -- Check if user is already a participant
  SELECT id INTO v_existing
  FROM room_participants
  WHERE room_id = v_room_id AND user_id = v_user_id;

  IF v_existing IS NOT NULL THEN
    RAISE EXCEPTION 'Already joined this room';
  END IF;

  IF v_room_status != 'waiting' THEN
    RAISE EXCEPTION 'Room already active';
  END IF;

  -- Add as participant_b
  INSERT INTO room_participants (room_id, user_id, role)
  VALUES (v_room_id, v_user_id, 'participant_b');

  -- Transition to private_phase (NOT active)
  UPDATE rooms SET status = 'private_phase' WHERE id = v_room_id;

  -- Create private_b thread
  INSERT INTO threads (room_id, scope)
  VALUES (v_room_id, 'private_b')
  ON CONFLICT (room_id, scope) DO NOTHING;

  RETURN v_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION join_room_by_code(TEXT) TO authenticated;

-- 7. RPC: activate_shared_room
CREATE OR REPLACE FUNCTION activate_shared_room(p_room_id UUID)
RETURNS JSON AS $$
DECLARE
  v_room RECORD;
  v_user_id UUID := auth.uid();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM room_participants
    WHERE room_id = p_room_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Not a participant';
  END IF;

  SELECT id, status INTO v_room FROM rooms WHERE id = p_room_id;

  IF v_room IS NULL THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  IF v_room.status != 'ready_phase' THEN
    RAISE EXCEPTION 'Room is not ready for shared phase';
  END IF;

  UPDATE rooms SET status = 'shared_active' WHERE id = p_room_id;

  RETURN json_build_object('status', 'shared_active');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION activate_shared_room(UUID) TO authenticated;

-- 8. RPC: set_ready_for_shared_room
CREATE OR REPLACE FUNCTION set_ready_for_shared_room(p_room_id UUID, p_ready BOOLEAN)
RETURNS JSON AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_room_status room_status;
BEGIN
  SELECT status INTO v_room_status FROM rooms WHERE id = p_room_id;

  IF v_room_status IS NULL THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  IF v_room_status NOT IN ('private_phase', 'ready_phase') THEN
    RAISE EXCEPTION 'Cannot change readiness in current room state';
  END IF;

  UPDATE room_participants
    SET ready_for_shared_room = p_ready
    WHERE room_id = p_room_id AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Not a participant';
  END IF;

  RETURN json_build_object('ready', p_ready);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION set_ready_for_shared_room(UUID, BOOLEAN) TO authenticated;

-- 9. Security-definer view: room_state_view
-- Provides readable room + participant state without RLS recursion.
-- Each participant can see: partner_joined, my_ready, partner_ready, room status.
CREATE OR REPLACE VIEW room_state_view WITH (security_invoker = false) AS
SELECT
  r.id AS room_id,
  r.status,
  r.invite_code,
  -- My readiness
  my_p.ready_for_shared_room AS my_ready,
  my_p.role AS my_role,
  -- Partner state (NULL if not joined)
  other_p.user_id IS NOT NULL AS partner_joined,
  COALESCE(other_p.ready_for_shared_room, false) AS partner_ready,
  other_p.role AS partner_role,
  -- Partner display name (via profiles join)
  prof.display_name AS partner_display_name
FROM rooms r
JOIN room_participants my_p
  ON my_p.room_id = r.id AND my_p.user_id = auth.uid()
LEFT JOIN room_participants other_p
  ON other_p.room_id = r.id AND other_p.user_id != auth.uid()
LEFT JOIN profiles prof
  ON prof.id = other_p.user_id;

GRANT SELECT ON room_state_view TO authenticated;