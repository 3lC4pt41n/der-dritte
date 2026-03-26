-- ============================================================
-- DER DRITTE – Prompt Registry
-- ============================================================
-- Stores static prompt building blocks that can be updated at
-- runtime without code deployment. Only the immutable overlay
-- blocks go here — dynamic composition stays in code.
--
-- Design decisions:
--   - One row per (block_key, language, version).
--   - Only one version per block+language can be active at a time.
--   - Deactivating a version = instant rollback to previous.
--   - service_role only (no public access).

CREATE TABLE IF NOT EXISTS prompt_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  block_key TEXT NOT NULL,          -- e.g. 'asymmetry_rule', 'frame_endpoints'
  language TEXT NOT NULL DEFAULT 'de', -- 'de', 'en', or '*' for language-agnostic
  version TEXT NOT NULL DEFAULT '1.0',
  content TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT,                        -- optional: why this version was created

  CONSTRAINT unique_active_block_lang
    EXCLUDE USING btree (block_key WITH =, language WITH =)
    WHERE (is_active = true)
);

-- Index for the hot path: fetch active block by key + language
CREATE INDEX idx_prompt_registry_active
  ON prompt_registry (block_key, language)
  WHERE is_active = true;

-- RLS: service_role only
ALTER TABLE prompt_registry ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE prompt_registry IS
  'Static prompt building blocks for the mediation LLM. '
  'Updated via Supabase dashboard or migration, read by Edge Functions at runtime.';

COMMENT ON COLUMN prompt_registry.block_key IS
  'Identifier for the prompt block. Known keys: '
  'asymmetry_rule, frame_endpoints, essence_introduction, '
  'phase_transparency, tempo_sensing, systemic_seeing, '
  'step_tag_instruction, structured_output';

-- Seed the current prompt blocks (v1.0 = state as of 2026-03-25)
-- (Content seeding omitted from push due to length)
