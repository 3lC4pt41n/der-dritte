-- ============================================================
-- DER DRITTE – Migration: Harden token RPC permissions
-- Restrict token mint/refill RPCs to service_role only.
-- Keep consume_token callable for authenticated users only.
-- ============================================================

-- Minting must be server-side only (RevenueCat webhook / backend jobs).
REVOKE EXECUTE ON FUNCTION public.add_tokens_internal(UUID, INTEGER) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.add_tokens_internal(UUID, INTEGER) FROM anon;
REVOKE EXECUTE ON FUNCTION public.add_tokens_internal(UUID, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.add_tokens_internal(UUID, INTEGER) TO service_role;

-- Subscription refills must be server-side only.
REVOKE EXECUTE ON FUNCTION public.refill_subscription_tokens(UUID, INTEGER) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.refill_subscription_tokens(UUID, INTEGER) FROM anon;
REVOKE EXECUTE ON FUNCTION public.refill_subscription_tokens(UUID, INTEGER) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.refill_subscription_tokens(UUID, INTEGER) TO service_role;

-- Token consumption is allowed for signed-in users only.
REVOKE EXECUTE ON FUNCTION public.consume_token(UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.consume_token(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.consume_token(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.consume_token(UUID) TO service_role;
