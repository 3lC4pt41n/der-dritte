-- ============================================================
-- Migration 20260317120002: Pause/Resume Room RPCs
-- ============================================================
-- Adds status_before_pause column to rooms for restoring state.
-- Creates pause_room() and resume_room() RPCs.
-- Adds 'paused' to room_status enum.
-- ============================================================

-- 1. Add 'paused' enum value (idempotent)
ALTER TYPE room_status ADD VALUE IF NOT EXISTS 'paused';

-- 2. Track the status before pause so resume returns to the correct state
ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS status_before_pause room_status;

-- 3. RPC: pause_room
-- Only participants can pause. Valid from: private_phase, ready_phase, shared_active, active.
-- Stores current status in status_before_pause, then sets status = 'paused'.
CREATE OR REPLACE FUNCTION pause_room(p_room_id UUID)
RETURNS JSON AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_room RECORD;
BEGIN
  -- Must be a participant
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

  -- Can only pause from active-like states
  IF v_room.status NOT IN ('private_phase', 'ready_phase', 'shared_active', 'active') THEN
    RAISE EXCEPTION 'Room cannot be paused in current state';
  END IF;

  -- Store current status and transition to paused
  UPDATE rooms
    SET status_before_pause = status,
        status = 'paused'
    WHERE id = p_room_id;

  -- Reset readiness flags (pausing breaks the ready contract)
  UPDATE room_participants
    SET ready_for_shared_room = false
    WHERE room_id = p_room_id;

  RETURN json_build_object('status', 'paused', 'previous_status', v_room.status::text);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION pause_room(UUID) TO authenticated;

-- 4. RPC: resume_room
-- Restores status from status_before_pause. Only valid when status = 'paused'.
-- If status_before_pause was ready_phase, resumes to private_phase (since readiness was reset).
CREATE OR REPLACE FUNCTION resume_room(p_room_id UUID)
RETURNS JSON AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_room RECORD;
  v_resume_to room_status;
BEGIN
  -- Must be a participant
  IF NOT EXISTS (
    SELECT 1 FROM room_participants
    WHERE room_id = p_room_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Not a participant';
  END IF;

  SELECT id, status, status_before_pause INTO v_room FROM rooms WHERE id = p_room_id;

  IF v_room IS NULL THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  IF v_room.status != 'paused' THEN
    RAISE EXCEPTION 'Room is not paused';
  END IF;

  -- Determine resume target. If was ready_phase, go back to private_phase
  -- since readiness was reset on pause.
  v_resume_to := COALESCE(v_room.status_before_pause, 'private_phase');
  IF v_resume_to = 'ready_phase' THEN
    v_resume_to := 'private_phase';
  END IF;

  UPDATE rooms
    SET status = v_resume_to,
        status_before_pause = NULL
    WHERE id = p_room_id;

  RETURN json_build_object('status', v_resume_to::text);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION resume_room(UUID) TO authenticated;