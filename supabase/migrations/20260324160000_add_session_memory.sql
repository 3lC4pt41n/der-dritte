-- ============================================================
-- R6: Session-übergreifendes Gedächtnis — Schema-Migration
-- ============================================================
-- Sprint 1: Tabellen, ENUMs, RLS, Indices, Consent-Felder
-- Architektur: ARCHITEKTUR-R6-session-gedaechtnis.md
-- ============================================================

-- ── 1. ENUM-Typen ──

CREATE TYPE user_memory_kind AS ENUM (
  'conflict_pattern',
  'emotional_signature',
  'communication_style',
  'growth_moment',
  'safety_profile'
);

CREATE TYPE dyad_memory_kind AS ENUM (
  'recurring_topic',
  'interaction_pattern',
  'breakthrough',
  'shared_need',
  'resolution_strategy'
);

-- ── 2. user_memory — Pro-User-Gedächtnis ──

CREATE TABLE public.user_memory (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind           user_memory_kind NOT NULL,
  content        JSONB NOT NULL,
  source_room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  confidence     TEXT NOT NULL DEFAULT 'low'
                 CHECK (confidence IN ('low', 'medium', 'high')),
  version        INTEGER NOT NULL DEFAULT 1,
  expires_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_memory_user_kind ON user_memory(user_id, kind);
CREATE INDEX idx_user_memory_expires ON user_memory(expires_at) WHERE expires_at IS NOT NULL;

ALTER TABLE user_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_memory_select ON user_memory
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY user_memory_delete ON user_memory
  FOR DELETE USING (auth.uid() = user_id);

-- INSERT/UPDATE only via service_role (memory-writer Edge Function)

-- ── 3. dyad_memory — Beziehungs-Gedächtnis ──

CREATE TABLE public.dyad_memory (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_b_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind             dyad_memory_kind NOT NULL,
  content          JSONB NOT NULL,
  source_room_id   UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  confidence       TEXT NOT NULL DEFAULT 'low'
                   CHECK (confidence IN ('low', 'medium', 'high')),
  version          INTEGER NOT NULL DEFAULT 1,

  -- Sichtbarkeits-Steuerung:
  -- 'both'          → beide Teilnehmer sehen es
  -- 'mediator_only' → nur service_role/LLM sieht es (Asymmetrie-Schutz)
  -- UUID-String     → nur dieser spezifische User sieht es
  visible_to       TEXT NOT NULL DEFAULT 'both',

  -- Flag: wurde bei Asymmetrie-Erkennung (Frame B) erstellt?
  asymmetry_context BOOLEAN NOT NULL DEFAULT false,

  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Normalisierung: user_a_id < user_b_id (lexikographisch)
  CONSTRAINT dyad_user_order CHECK (user_a_id < user_b_id)
);

CREATE INDEX idx_dyad_memory_pair ON dyad_memory(user_a_id, user_b_id, kind);

ALTER TABLE dyad_memory ENABLE ROW LEVEL SECURITY;

-- SELECT: Sichtbarkeit basiert auf visible_to-Feld
-- 'mediator_only' ist NICHT in der Policy → unsichtbar für alle Clients
CREATE POLICY dyad_memory_select ON dyad_memory
  FOR SELECT USING (
    (visible_to = 'both' AND (auth.uid() = user_a_id OR auth.uid() = user_b_id))
    OR
    (visible_to != 'both' AND visible_to != 'mediator_only' AND visible_to::UUID = auth.uid())
  );

-- DELETE: Beide Seiten können löschen (DSGVO Art. 17)
CREATE POLICY dyad_memory_delete ON dyad_memory
  FOR DELETE USING (auth.uid() = user_a_id OR auth.uid() = user_b_id);

-- INSERT/UPDATE only via service_role (memory-writer Edge Function)

-- ── 4. Profile-Erweiterungen (Consent + Safety-Widerspruch) ──

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS memory_consent BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS safety_memory_objection BOOLEAN NOT NULL DEFAULT false;

-- ── 5. Lösch-RPC (DSGVO Art. 17) ──

CREATE OR REPLACE FUNCTION delete_user_memory(target_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Nur eigenes Gedächtnis löschbar
  IF auth.uid() IS DISTINCT FROM target_user_id THEN
    RAISE EXCEPTION 'Not authorized to delete memory for another user';
  END IF;

  DELETE FROM user_memory WHERE user_id = target_user_id;
  DELETE FROM dyad_memory WHERE user_a_id = target_user_id OR user_b_id = target_user_id;
END;
$$;

-- ── 6. Automatische Löschung abgelaufener Memories ──
-- Wird von Supabase pg_cron oder Scheduled Function aufgerufen

CREATE OR REPLACE FUNCTION cleanup_expired_memories()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  WITH deleted AS (
    DELETE FROM user_memory
    WHERE expires_at IS NOT NULL AND expires_at < now()
    RETURNING id
  )
  SELECT count(*) INTO deleted_count FROM deleted;

  RETURN deleted_count;
END;
$$;
