-- ============================================================
-- DR S2: Mediator Turn Lock — Concurrency-Schutz für Shared Room
-- ============================================================
-- Prevents duplicate mediator responses when two participants send
-- messages near-simultaneously and both trigger /mediate.
-- Only one request per barrier cycle (turn_epoch) can claim the LLM call.
-- The loser gets 202 "Mediator antwortet gerade."
-- ============================================================

CREATE TABLE IF NOT EXISTS public.mediator_turns (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id       UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  thread_id     UUID NOT NULL REFERENCES public.threads(id) ON DELETE CASCADE,
  turn_epoch    INTEGER NOT NULL,  -- Counter: which mediator turn in this thread
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'committed', 'failed')),
  claimed_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  committed_at  TIMESTAMPTZ,

  -- DR S2: Unique constraint — only ONE pending/committed turn per epoch.
  -- The INSERT will fail with 23505 for the second request.
  CONSTRAINT unique_turn_per_epoch UNIQUE (thread_id, turn_epoch)
);

CREATE INDEX IF NOT EXISTS idx_mediator_turns_thread
  ON public.mediator_turns(thread_id, status);

-- RLS: mediator_turns is server-only (accessed via service_role key)
ALTER TABLE public.mediator_turns ENABLE ROW LEVEL SECURITY;

-- No public policies — only the service role can read/write
COMMENT ON TABLE public.mediator_turns IS
  'DR S2: Concurrency lock for shared room mediator responses. One LLM call per barrier cycle.';
