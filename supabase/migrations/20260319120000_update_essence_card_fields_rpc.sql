-- ============================================================
-- RPC: update_essence_card_fields
-- ============================================================
-- Allows a room participant to update their own observation,
-- feelings, and needs on an essence_card.
--
-- The base table stores per-role columns:
--   observation_person_a_lang / observation_person_b_lang
--   feelings_person_a / feelings_person_b
--   needs_person_a / needs_person_b
--
-- The frontend only knows the view-level names (observation,
-- my_feelings, my_needs). This RPC resolves the caller's role
-- via is_person_a() and writes to the correct columns.
--
-- essence_cards_view is SELECT-only, so the frontend must use
-- this RPC for any edits.
-- ============================================================

CREATE OR REPLACE FUNCTION public.update_essence_card_fields(
  p_card_id     UUID,
  p_observation TEXT DEFAULT NULL,
  p_my_feelings TEXT DEFAULT NULL,
  p_my_needs    TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_card_room_id UUID;
  v_user_id      UUID := auth.uid();
  v_is_a         BOOLEAN;
BEGIN
  -- 1. Verify the card exists and the caller is a participant
  SELECT ec.room_id INTO v_card_room_id
    FROM essence_cards ec
    JOIN room_participants rp
      ON rp.room_id = ec.room_id AND rp.user_id = v_user_id
   WHERE ec.id = p_card_id;

  IF v_card_room_id IS NULL THEN
    RAISE EXCEPTION 'Card not found or access denied';
  END IF;

  -- 2. Determine caller's role
  v_is_a := is_person_a(v_card_room_id);

  -- 3. Update the correct per-role columns
  IF v_is_a THEN
    UPDATE essence_cards
       SET observation_person_a_lang = COALESCE(p_observation, observation_person_a_lang),
           feelings_person_a        = COALESCE(p_my_feelings, feelings_person_a),
           needs_person_a           = COALESCE(p_my_needs, needs_person_a)
     WHERE id = p_card_id;
  ELSE
    UPDATE essence_cards
       SET observation_person_b_lang = COALESCE(p_observation, observation_person_b_lang),
           feelings_person_b        = COALESCE(p_my_feelings, feelings_person_b),
           needs_person_b           = COALESCE(p_my_needs, needs_person_b)
     WHERE id = p_card_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_essence_card_fields(UUID, TEXT, TEXT, TEXT) TO authenticated;
