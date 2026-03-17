-- ============================================================
-- Migration 20260317120003: Touch rooms row on readiness toggle
-- ============================================================
-- Goal:
-- - Ensure readiness changes always emit a rooms UPDATE event.
-- - RoomOverview subscribes to rooms updates and refreshes room_state_view.
-- ============================================================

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

  -- Force a lightweight rooms update so room-status subscriptions
  -- refresh partner readiness immediately via room_state_view.
  UPDATE rooms
    SET updated_at = now()
    WHERE id = p_room_id;

  RETURN json_build_object('ready', p_ready);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION set_ready_for_shared_room(UUID, BOOLEAN) TO authenticated;
