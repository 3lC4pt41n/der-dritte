-- ============================================================
-- Migration 20260317120004: Legacy Trigger Cleanup
-- ============================================================
-- Purpose:
-- 1. Remove legacy room activation trigger from initial schema.
-- 2. Remove obsolete helper functions from historical implementations.
--
-- Note:
-- Greeting bootstrap is now handled by the /mediate action
-- `bootstrap_private` in Edge Function code (not via SQL RPC).
-- ============================================================

DROP TRIGGER IF EXISTS on_room_activated ON public.rooms;

DROP FUNCTION IF EXISTS public.create_room_threads();
DROP FUNCTION IF EXISTS public.handle_room_activated();
DROP FUNCTION IF EXISTS public.seed_private_greeting(uuid, text);
