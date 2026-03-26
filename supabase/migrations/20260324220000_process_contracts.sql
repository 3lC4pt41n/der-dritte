-- ============================================================
-- DR S4: Process Contracts — Explicit Shared Room Agreement
-- ============================================================
-- Before shared mediation begins, both participants must confirm
-- a set of process rules. The rules are generated based on the
-- room's transition mode, conflict frame, and relationship type.
-- The shared thread is gated until both confirmations are in.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.process_contracts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id       UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,

  -- DR S4: The rules both parties must agree to
  rules         JSONB NOT NULL DEFAULT '[]',

  -- DR S4: Confirmation state per participant
  confirmed_a   BOOLEAN NOT NULL DEFAULT false,
  confirmed_b   BOOLEAN NOT NULL DEFAULT false,
  confirmed_a_at TIMESTAMPTZ,
  confirmed_b_at TIMESTAMPTZ,

  -- DR S4: Context that generated these rules
  transition_mode TEXT,        -- LIVE_SHARED, ASYNC_SHARED, SAFE_FRAME_REFERRAL
  conflict_frame  TEXT,        -- A, B, C
  relationship_type TEXT,      -- work, friends, partner, family

  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Only ONE contract per room (can be replaced if room is reset)
  CONSTRAINT one_contract_per_room UNIQUE (room_id)
);

-- RLS: participants can read their own room's contract and confirm it
ALTER TABLE public.process_contracts ENABLE ROW LEVEL SECURITY;

-- Read: participants can see the contract for rooms they're in
CREATE POLICY process_contracts_select ON public.process_contracts
  FOR SELECT TO authenticated
  USING (
    room_id IN (
      SELECT room_id FROM room_participants WHERE user_id = auth.uid()
    )
  );

-- Update: participants can confirm (but only their own confirmation flag)
-- Actual column-level gating is enforced in the Edge Function
CREATE POLICY process_contracts_update ON public.process_contracts
  FOR UPDATE TO authenticated
  USING (
    room_id IN (
      SELECT room_id FROM room_participants WHERE user_id = auth.uid()
    )
  );

-- Only service_role can INSERT (Edge Function creates the contract)
-- No INSERT policy for authenticated = no direct client inserts

CREATE INDEX IF NOT EXISTS idx_process_contracts_room
  ON public.process_contracts(room_id);

-- Realtime publication for live UI updates when partner confirms
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'process_contracts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE process_contracts;
  END IF;
END $$;

COMMENT ON TABLE public.process_contracts IS
  'DR S4: Explicit process agreement for shared room mediation. Both participants must confirm before mediation begins.';
