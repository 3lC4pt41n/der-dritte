-- ============================================================
-- R6 Sprint 5: Memory Decay — Confidence Degradation
-- ============================================================
-- Reduces confidence of user_memory and dyad_memory rows by
-- a configurable step each month. Memories below the threshold
-- are auto-deleted. Safety memories are exempt from decay.
-- ============================================================

-- Function: decay memory confidence
CREATE OR REPLACE FUNCTION decay_memory_confidence()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  decay_step NUMERIC := 0.1;
  delete_threshold NUMERIC := 0.3;
  deleted_user INT;
  deleted_dyad INT;
BEGIN
  -- Step 1: Delete user memories below threshold (excluding safety)
  DELETE FROM user_memory
  WHERE kind != 'safety_profile'
    AND confidence IS NOT NULL
    AND (confidence - decay_step) < delete_threshold;
  GET DIAGNOSTICS deleted_user = ROW_COUNT;

  -- Step 2: Delete dyad memories below threshold
  DELETE FROM dyad_memory
  WHERE confidence IS NOT NULL
    AND (confidence - decay_step) < delete_threshold;
  GET DIAGNOSTICS deleted_dyad = ROW_COUNT;

  -- Step 3: Decay remaining user memories (excluding safety)
  UPDATE user_memory
  SET confidence = GREATEST(confidence - decay_step, 0),
      updated_at = now()
  WHERE kind != 'safety_profile'
    AND confidence IS NOT NULL
    AND confidence >= delete_threshold;

  -- Step 4: Decay remaining dyad memories
  UPDATE dyad_memory
  SET confidence = GREATEST(confidence - decay_step, 0),
      updated_at = now()
  WHERE confidence IS NOT NULL
    AND confidence >= delete_threshold;

  RAISE LOG 'R6 Memory Decay: deleted % user + % dyad memories below threshold',
    deleted_user, deleted_dyad;
END;
$$;

-- Schedule monthly decay on the 1st at 04:00 UTC
SELECT cron.schedule(
  'decay-memory-confidence',
  '0 4 1 * *',
  $$SELECT decay_memory_confidence()$$
);

COMMENT ON FUNCTION decay_memory_confidence() IS
  'R6: Monthly confidence decay for memories. Reduces by 0.1, deletes below 0.3. Safety profiles are exempt.';
