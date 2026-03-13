-- ============================================================
-- DER DRITTE – Migration 010: Distributed Rate Limiting
-- Replaces in-memory rate limiting with DB-based approach
-- that works across multiple Edge Function instances.
-- ============================================================

-- Table to track request counts per user per minute window
CREATE TABLE IF NOT EXISTS public.rate_limits (
  user_id UUID NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, window_start)
);

-- RLS: Only service_role should access this table (Edge Functions use admin client)
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- No RLS policies = only service_role (bypasses RLS) can read/write.

-- RPC: Atomically check and increment rate limit.
-- Returns TRUE if the request is allowed, FALSE if rate-limited.
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_user_id UUID,
  p_max_requests INTEGER DEFAULT 20,
  p_window_seconds INTEGER DEFAULT 60
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_window_start TIMESTAMPTZ;
  v_current_count INTEGER;
BEGIN
  -- Round current time down to the nearest window boundary
  v_window_start := date_trunc('minute', now());

  -- Upsert: increment if exists, insert if not
  INSERT INTO rate_limits (user_id, window_start, request_count)
  VALUES (p_user_id, v_window_start, 1)
  ON CONFLICT (user_id, window_start)
  DO UPDATE SET request_count = rate_limits.request_count + 1
  RETURNING request_count INTO v_current_count;

  RETURN v_current_count <= p_max_requests;
END;
$$;

-- Cleanup: Remove stale windows older than 5 minutes (run periodically or via pg_cron)
CREATE OR REPLACE FUNCTION public.cleanup_rate_limits()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM rate_limits WHERE window_start < now() - interval '5 minutes';
$$;

-- Index for cleanup performance
CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON public.rate_limits (window_start);

-- Grant execute to service_role (Edge Functions)
GRANT EXECUTE ON FUNCTION public.check_rate_limit TO service_role;
GRANT EXECUTE ON FUNCTION public.cleanup_rate_limits TO service_role;
