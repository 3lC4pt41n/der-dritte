-- ============================================================
-- Migration 20260319090000: Situation Gate Metadata
-- ============================================================
-- Adds relationship/transition metadata to rooms and safe_frame_reason
-- to essence cards. Extends room_state_view and shared activation guard.
-- ============================================================

ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS relationship_type TEXT
    CHECK (relationship_type IN ('work', 'friends', 'partner', 'family'))
    DEFAULT 'partner',
  ADD COLUMN IF NOT EXISTS transition_mode TEXT
    CHECK (transition_mode IN ('LIVE_SHARED', 'ASYNC_SHARED', 'SAFE_FRAME_REFERRAL'))
    DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS intensity_assessment JSONB DEFAULT NULL;

ALTER TABLE essence_cards
  ADD COLUMN IF NOT EXISTS safe_frame_reason TEXT;

CREATE OR REPLACE FUNCTION activate_shared_room(p_room_id UUID)
RETURNS JSON AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_room RECORD;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM room_participants
    WHERE room_id = p_room_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Not a participant';
  END IF;

  SELECT id, status, transition_mode INTO v_room FROM rooms WHERE id = p_room_id;

  IF v_room IS NULL THEN
    RAISE EXCEPTION 'Room not found';
  END IF;

  IF v_room.transition_mode = 'SAFE_FRAME_REFERRAL' THEN
    RAISE EXCEPTION 'Room is in referral mode';
  END IF;

  IF v_room.status != 'ready_phase' THEN
    RAISE EXCEPTION 'Room is not ready for shared phase';
  END IF;

  UPDATE rooms SET status = 'shared_active' WHERE id = p_room_id;

  RETURN json_build_object(
    'status', 'shared_active',
    'transition_mode', COALESCE(v_room.transition_mode, 'LIVE_SHARED')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION activate_shared_room(UUID) TO authenticated;

DROP VIEW IF EXISTS room_state_view;

CREATE VIEW room_state_view WITH (security_invoker = false) AS
SELECT
  r.id AS room_id,
  r.status,
  r.invite_code,
  r.relationship_type,
  r.transition_mode,
  r.intensity_assessment,
  my_p.ready_for_shared_room AS my_ready,
  my_p.role AS my_role,
  other_p.user_id IS NOT NULL AS partner_joined,
  COALESCE(other_p.ready_for_shared_room, false) AS partner_ready,
  other_p.role AS partner_role,
  prof.display_name AS partner_display_name
FROM rooms r
JOIN room_participants my_p
  ON my_p.room_id = r.id AND my_p.user_id = auth.uid()
LEFT JOIN room_participants other_p
  ON other_p.room_id = r.id AND other_p.user_id != auth.uid()
LEFT JOIN profiles prof
  ON prof.id = other_p.user_id;

GRANT SELECT ON room_state_view TO authenticated;

DROP VIEW IF EXISTS essence_cards_view;

CREATE VIEW essence_cards_view AS
SELECT
  ec.id,
  ec.room_id,
  ec.created_at,
  ec.trigger_phase,
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.observation_person_a_lang
    ELSE ec.observation_person_b_lang
  END AS observation,
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.feelings_person_a
    ELSE ec.feelings_person_b
  END AS my_feelings,
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.needs_person_a
    ELSE ec.needs_person_b
  END AS my_needs,
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.common_ground_person_a_lang
    ELSE ec.common_ground_person_b_lang
  END AS common_ground,
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.next_step_person_a_lang
    ELSE ec.next_step_person_b_lang
  END AS next_step,
  ec.safe_frame_reason
FROM essence_cards ec
WHERE ec.room_id IN (
  SELECT room_id FROM room_participants WHERE user_id = auth.uid()
);

GRANT SELECT ON essence_cards_view TO authenticated;
