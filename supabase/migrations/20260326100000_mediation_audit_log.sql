-- ============================================================
-- P1 Fix: Internal Reasoning Server-Only Audit Table
-- ============================================================
-- Stores internal_reasoning from LLM structured outputs.
-- This is server-only audit data, NOT exposed to clients.
-- Accessed only via admin client for compliance/debugging.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.mediation_audit_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  thread_id UUID NOT NULL REFERENCES public.threads(id) ON DELETE CASCADE,
  reasoning TEXT NOT NULL,
  mode TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS (no policies — server-only table, accessed via admin client)
ALTER TABLE public.mediation_audit_log ENABLE ROW LEVEL SECURITY;

-- Index for efficient lookups by room and timestamp
CREATE INDEX IF NOT EXISTS idx_mediation_audit_log_room_created
  ON public.mediation_audit_log(room_id, created_at);

COMMENT ON TABLE public.mediation_audit_log IS
  'P1 Fix: Server-only audit table for internal LLM reasoning. Never exposed to clients.';

COMMENT ON COLUMN public.mediation_audit_log.reasoning IS
  'Internal reasoning extracted from LLM structured output. Audit data only.';

COMMENT ON COLUMN public.mediation_audit_log.mode IS
  'Mediation mode when reasoning was generated (e.g., SHARED_BRIDGE, DEESCALATE_REWRITE).';
