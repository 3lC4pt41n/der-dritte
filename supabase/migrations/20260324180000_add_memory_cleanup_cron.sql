-- ============================================================
-- R6 Sprint 4: Cron-Job for Expired Memory Cleanup
-- ============================================================
-- Runs cleanup_expired_memories() daily at 03:00 UTC.
-- Uses pg_cron (enabled by default on Supabase).
-- Deletes user_memory rows where expires_at < now().
-- Primary target: safety profiles with 12-month TTL.
-- ============================================================

-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;

-- Schedule daily cleanup at 03:00 UTC
SELECT cron.schedule(
  'cleanup-expired-memories',   -- job name
  '0 3 * * *',                  -- cron expression: daily at 03:00 UTC
  $$SELECT cleanup_expired_memories()$$
);

-- Comment for documentation
COMMENT ON FUNCTION cleanup_expired_memories() IS
  'R6: Deletes user_memory rows where expires_at has passed. Scheduled daily via pg_cron. Primary target: safety profiles (12-month TTL per DSGVO Art. 6 Abs. 1 lit. f).';
