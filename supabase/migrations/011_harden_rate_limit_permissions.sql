-- ============================================================
-- DER DRITTE – Migration 011: Harden rate limit permissions
-- Ensures check_rate_limit RPC is callable only by service_role.
-- ============================================================

-- Revoke RPC execute from public/client roles.
REVOKE EXECUTE ON FUNCTION public.check_rate_limit(UUID, INTEGER, INTEGER) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.check_rate_limit(UUID, INTEGER, INTEGER) FROM anon;
REVOKE EXECUTE ON FUNCTION public.check_rate_limit(UUID, INTEGER, INTEGER) FROM authenticated;

REVOKE EXECUTE ON FUNCTION public.cleanup_rate_limits() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.cleanup_rate_limits() FROM anon;
REVOKE EXECUTE ON FUNCTION public.cleanup_rate_limits() FROM authenticated;

-- Keep execute for service role only.
GRANT EXECUTE ON FUNCTION public.check_rate_limit(UUID, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.cleanup_rate_limits() TO service_role;

-- Defensive: ensure client roles have no direct table privileges.
REVOKE ALL ON TABLE public.rate_limits FROM PUBLIC;
REVOKE ALL ON TABLE public.rate_limits FROM anon;
REVOKE ALL ON TABLE public.rate_limits FROM authenticated;
