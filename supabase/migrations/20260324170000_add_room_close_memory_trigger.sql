-- ============================================================
-- R6: Room-Close Trigger for Memory Extraction
-- ============================================================
-- Fires when a room transitions to 'closed' or 'terminated_safety'.
-- Calls the 'extract-memory' Edge Function via pg_net.
-- Falls back gracefully: if pg_net is not available or the call
-- fails, the room close is NOT blocked (fail-open).
-- ============================================================

-- 1. Trigger function: enqueue memory extraction on room close
CREATE OR REPLACE FUNCTION trigger_memory_extraction()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  _edge_url TEXT;
  _service_key TEXT;
BEGIN
  -- Only fire when status transitions TO closed/terminated
  IF (TG_OP = 'UPDATE')
     AND (OLD.status IS DISTINCT FROM NEW.status)
     AND (NEW.status IN ('closed', 'terminated_safety'))
  THEN
    -- Read Edge Function URL from app settings (vault or env)
    _edge_url := current_setting('app.settings.edge_function_url', true);
    _service_key := current_setting('app.settings.service_role_key', true);

    -- If settings are not configured, silently skip (fail-open)
    IF _edge_url IS NULL OR _service_key IS NULL THEN
      RAISE WARNING 'R6: Memory extraction skipped — edge_function_url or service_role_key not configured';
      RETURN NEW;
    END IF;

    -- Enqueue async HTTP call via pg_net (non-blocking)
    -- pg_net is available on Supabase by default
    BEGIN
      PERFORM net.http_post(
        url := _edge_url || '/extract-memory',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || _service_key
        ),
        body := jsonb_build_object(
          'room_id', NEW.id,
          'status', NEW.status
        )
      );
    EXCEPTION WHEN OTHERS THEN
      -- Fail-open: log warning but never block the room close
      RAISE WARNING 'R6: Memory extraction trigger failed (fail-open): %', SQLERRM;
    END;
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Attach trigger to rooms table
DROP TRIGGER IF EXISTS on_room_close_extract_memory ON rooms;
CREATE TRIGGER on_room_close_extract_memory
  AFTER UPDATE ON rooms
  FOR EACH ROW
  EXECUTE FUNCTION trigger_memory_extraction();

-- 3. Comment for documentation
COMMENT ON FUNCTION trigger_memory_extraction() IS
  'R6: Fires async memory extraction via Edge Function when room status transitions to closed/terminated_safety. Fail-open pattern.';
