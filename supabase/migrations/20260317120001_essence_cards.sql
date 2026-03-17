-- ============================================================
-- Migration 20260317120001: GFK Essence Cards + Column-Level View
-- ============================================================
-- Structured 5-layer GFK essence cards with column-level visibility.
-- Each person sees only their own feelings/needs via security-definer view.
--
-- VISIBILITY MATRIX (essence_cards_view):
-- ┌─────────────────────┬───────────┬───────────┬──────────┐
-- │ Column              │ Person A  │ Person B  │ Mediator │
-- ├─────────────────────┼───────────┼───────────┼──────────┤
-- │ observation_*       │ lang_a    │ lang_b    │ both     │
-- │ feelings_person_a   │ ✓         │ ✗         │ both     │
-- │ feelings_person_b   │ ✗         │ ✓         │ both     │
-- │ needs_person_a      │ ✓         │ ✗         │ both     │
-- │ needs_person_b      │ ✗         │ ✓         │ both     │
-- │ common_ground_*     │ lang_a    │ lang_b    │ both     │
-- │ next_step_*         │ lang_a    │ lang_b    │ both     │
-- └─────────────────────┴───────────┴───────────┴──────────┘
-- ============================================================

-- 1. essence_cards table
CREATE TABLE IF NOT EXISTS essence_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES rooms(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),

  -- When was this essence generated?
  trigger_phase TEXT NOT NULL CHECK (trigger_phase IN ('after_private', 'after_shared', 'manual')),

  -- 1. OBSERVATION — Factual, no judgment. Both languages.
  observation_person_a_lang TEXT NOT NULL,
  observation_person_b_lang TEXT NOT NULL,

  -- 2. FEELINGS — Individual, private per person.
  feelings_person_a TEXT,
  feelings_person_b TEXT,

  -- 3. NEEDS — Individual, private per person.
  needs_person_a TEXT,
  needs_person_b TEXT,

  -- 4. COMMON GROUND — Shared, both languages.
  common_ground_person_a_lang TEXT,
  common_ground_person_b_lang TEXT,

  -- 5. NEXT STEP — Shared, both languages.
  next_step_person_a_lang TEXT,
  next_step_person_b_lang TEXT
);

-- RLS: No direct access for authenticated users (only via view)
ALTER TABLE essence_cards ENABLE ROW LEVEL SECURITY;
-- No policies = no direct access for authenticated role.
-- Only service_role (Edge Functions) can INSERT/UPDATE/SELECT on base table.

-- Index for efficient room lookups
CREATE INDEX IF NOT EXISTS idx_essence_cards_room ON essence_cards(room_id, created_at DESC);

-- Realtime publication (guarded)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'essence_cards'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE essence_cards;
  END IF;
END $$;

-- 2. Helper function: Is current user Person A?
CREATE OR REPLACE FUNCTION is_person_a(p_room_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM room_participants
    WHERE room_id = p_room_id
      AND user_id = auth.uid()
      AND role = 'participant_a'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 3. Security-definer view for column-level visibility
-- Each user sees ONLY their own feelings/needs.
-- Shared fields (observation, common_ground, next_step) shown in user's language.
CREATE OR REPLACE VIEW essence_cards_view AS
SELECT
  ec.id,
  ec.room_id,
  ec.created_at,
  ec.trigger_phase,

  -- Observation: own language version
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.observation_person_a_lang
    ELSE ec.observation_person_b_lang
  END AS observation,

  -- Feelings: only own
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.feelings_person_a
    ELSE ec.feelings_person_b
  END AS my_feelings,

  -- Needs: only own
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.needs_person_a
    ELSE ec.needs_person_b
  END AS my_needs,

  -- Common Ground: own language version
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.common_ground_person_a_lang
    ELSE ec.common_ground_person_b_lang
  END AS common_ground,

  -- Next Step: own language version
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.next_step_person_a_lang
    ELSE ec.next_step_person_b_lang
  END AS next_step

FROM essence_cards ec
WHERE ec.room_id IN (
  SELECT room_id FROM room_participants WHERE user_id = auth.uid()
);

GRANT SELECT ON essence_cards_view TO authenticated;