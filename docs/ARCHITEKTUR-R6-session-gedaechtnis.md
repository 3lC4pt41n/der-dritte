# R6: Session-übergreifendes Gedächtnis — Architektur-Entwurf

Stand: 2026-03-24

---

## 1. Problemstellung

Der Mediator vergisst alles zwischen Sessions. Wenn ein Paar eine neue Session startet, beginnt er bei Null — kein Wissen über Konfliktmuster, keine Erinnerung an frühere Durchbrüche, keine Kenntnis wiederkehrender Trigger. Ein menschlicher Mediator würde nie so arbeiten.

### Was fehlt konkret

| Szenario                                 | Heute                               | Mit Gedächtnis                                                                                                                                          |
| ---------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Paar startet 3. Session zum selben Thema | "Erzähl mir, was dich hierherführt" | "Ihr hattet zuletzt über die Aufgabenverteilung gesprochen. Da war ein guter Moment, als ihr beide erkannt habt, dass Wertschätzung das Kernthema ist." |
| Person zeigt wiederkehrendes Muster      | Wird jedes Mal neu erkannt          | "Mir fällt auf, dass Rückzug für dich ein wiederkehrendes Thema ist — letztes Mal hast du beschrieben, dass du dich dann unsichtbar fühlst."            |
| Safety-History über Rooms hinweg         | Nur Room-lokaler Counter            | User mit 2× hotline_referral in vorherigen Sessions wird von Anfang an behutsamer begleitet                                                             |

---

## 2. Design-Prinzipien

**P1: Datensparsamkeit.** Kein Rohtext aus alten Sessions. Nur strukturierte, anonymisierte Zusammenfassungen. Alte Nachrichten bleiben in ihrem Room — das Gedächtnis speichert Destillate.

**P2: Benutzer-Souveränität.** User können ihr Gedächtnis einsehen, korrigieren und löschen. DSGVO Art. 17 (Recht auf Löschung) ist First-Class-Feature.

**P3: Kein Halluzinations-Risiko.** Das Gedächtnis wird als klar markierter Kontext injiziert, nicht als Fakten. Der Prompt enthält explizite Guards: "Verwende Gedächtnis als Hypothese, nicht als Gewissheit."

**P4: Fail-Open.** Wenn die Gedächtnis-Abfrage fehlschlägt, läuft die Mediation normal weiter — wie bisher, ohne Memory.

**P5: Inkrementell deploybar.** Jede Schicht kann einzeln gebaut und getestet werden. Kein Big-Bang-Release.

---

## 3. Architektur-Übersicht

```
┌─────────────────────────────────────────────────────────────────┐
│                       MEDIATION REQUEST                         │
│                        (index.ts)                               │
└─────────────┬───────────────────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────────────┐
│  1. Safety Check (bestehend)                                    │
│  2. Memory Loader ◄─── NEU                                     │
│     └─ Lädt user_memory + dyad_memory für dieses Paar          │
│  3. Context Builder (bestehend, erweitert)                      │
│     └─ Injiziert Memory-Block in Conversation Context           │
│  4. LLM Call (bestehend)                                        │
│  5. Memory Writer ◄─── NEU                                     │
│     └─ Nach Session-Ende: extrahiert + persistiert Gedächtnis   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 4. Datenmodell

### 4.1 `user_memory` — Pro-User-Gedächtnis

Speichert individuelle Muster einer Person, die über alle ihre Mediations-Rooms hinweg relevant sind.

```sql
CREATE TABLE public.user_memory (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind        user_memory_kind NOT NULL,
  content     JSONB NOT NULL,
  source_room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  confidence  TEXT NOT NULL DEFAULT 'low'
              CHECK (confidence IN ('low', 'medium', 'high')),
  version     INTEGER NOT NULL DEFAULT 1,
  expires_at  TIMESTAMPTZ,  -- Optional: Memory kann verfallen
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TYPE user_memory_kind AS ENUM (
  'conflict_pattern',      -- Wiederkehrendes Konfliktmuster
  'emotional_signature',   -- Typische emotionale Reaktionsmuster
  'communication_style',   -- Bevorzugter Kommunikationsstil
  'growth_moment',         -- Erkannte Durchbrüche/Wachstumsmomente
  'safety_profile'         -- Aggregierte Safety-History (kein Rohtext)
);

CREATE INDEX idx_user_memory_user_kind ON user_memory(user_id, kind);

-- RLS: User sieht nur eigenes Gedächtnis
ALTER TABLE user_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_memory_own ON user_memory
  FOR ALL USING (auth.uid() = user_id);
```

### 4.2 `dyad_memory` — Beziehungs-Gedächtnis (Paar-spezifisch)

Speichert, was der Mediator über die Dynamik zwischen zwei konkreten Personen gelernt hat.

**Sichtbarkeits-Architektur:** Dyad-Memories sind nicht automatisch für beide Seiten sichtbar. Ein `visible_to`-Feld steuert die Sichtbarkeit pro Eintrag. Bei Asymmetrie-Fällen (Machtgefälle, Kontrolle, Frame B) werden Dynamik-Beobachtungen wie "Pursue-Withdraw" nur dem Mediator (service_role) zugänglich, nicht den Teilnehmern — um zu verhindern, dass eine kontrollierende Person die Einschätzung des Mediators über die Beziehungsdynamik einsehen und instrumentalisieren kann.

```sql
CREATE TABLE public.dyad_memory (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_b_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind        dyad_memory_kind NOT NULL,
  content     JSONB NOT NULL,
  source_room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  confidence  TEXT NOT NULL DEFAULT 'low'
              CHECK (confidence IN ('low', 'medium', 'high')),
  version     INTEGER NOT NULL DEFAULT 1,

  -- Sichtbarkeits-Steuerung:
  -- 'both'         → beide Teilnehmer sehen es (default für breakthroughs, shared_needs)
  -- 'mediator_only' → nur service_role/LLM sieht es (default für interaction_pattern bei Asymmetrie)
  -- UUID           → nur dieser spezifische User sieht es
  visible_to  TEXT NOT NULL DEFAULT 'both'
              CHECK (visible_to IN ('both', 'mediator_only') OR visible_to::UUID IS NOT NULL),

  -- Flag: wurde bei Asymmetrie-Erkennung (Frame B) erstellt?
  asymmetry_context BOOLEAN NOT NULL DEFAULT false,

  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Normalisierung: user_a_id < user_b_id (lexikographisch)
  CONSTRAINT dyad_user_order CHECK (user_a_id < user_b_id)
);

CREATE TYPE dyad_memory_kind AS ENUM (
  'recurring_topic',       -- Thema das immer wieder auftaucht
  'interaction_pattern',   -- Dynamik zwischen den beiden (z.B. Pursue-Withdraw)
  'breakthrough',          -- Gemeinsam erreichter Durchbruch
  'shared_need',           -- Identifiziertes gemeinsames Bedürfnis
  'resolution_strategy'    -- Was bei diesem Paar funktioniert hat
);

CREATE INDEX idx_dyad_memory_pair ON dyad_memory(user_a_id, user_b_id, kind);

-- RLS: Sichtbarkeit basiert auf visible_to-Feld
-- 'both' → beide Teilnehmer sehen es
-- 'mediator_only' → KEIN Client-Zugriff (nur service_role für LLM-Injection)
-- UUID → nur dieser spezifische User sieht es
ALTER TABLE dyad_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY dyad_memory_visible ON dyad_memory
  FOR SELECT USING (
    (visible_to = 'both' AND (auth.uid() = user_a_id OR auth.uid() = user_b_id))
    OR
    (visible_to::UUID = auth.uid())
    -- 'mediator_only' ist NICHT in der Policy → unsichtbar für alle Clients
  );
-- DELETE-Policy: Beide Seiten können löschen (DSGVO Art. 17)
CREATE POLICY dyad_memory_delete ON dyad_memory
  FOR DELETE USING (auth.uid() = user_a_id OR auth.uid() = user_b_id);
```

**Asymmetrie-Logik im Memory Writer:** Wenn der Room ein `asymmetry_detected: true` im `intensity_assessment` hat oder der `conflict_frame` = 'B' ist, werden `interaction_pattern`-Memories automatisch als `visible_to: 'mediator_only'` und `asymmetry_context: true` gespeichert. Der LLM nutzt sie weiterhin als Kontext (via service_role-Zugriff), aber kein Teilnehmer kann sie über die App einsehen.

### 4.3 Content-Struktur (JSONB)

```typescript
// user_memory: conflict_pattern
{
  label: "Rückzug unter Druck",
  description: "Zieht sich zurück wenn das Gegenüber lauter wird. Darunter liegt oft Angst, nicht gehört zu werden.",
  observed_in_rooms: 3,        // Wie oft beobachtet
  last_observed: "2026-03-24",
  related_needs: ["Sicherheit", "Gehört werden"]
}

// user_memory: growth_moment
{
  label: "Verletzlichkeit gezeigt",
  description: "Hat zum ersten Mal offen über Angst vor Ablehnung gesprochen.",
  context: "Partnerschaftsmediation, private Phase",
  date: "2026-03-20"
}

// user_memory: safety_profile
{
  total_incidents: 2,
  highest_escalation: "human_referral",
  last_incident_date: "2026-03-15",
  pattern_note: "Incidents traten jeweils nach 20+ Minuten intensiver Eskalation auf"
}

// dyad_memory: recurring_topic
{
  topic: "Aufgabenverteilung im Haushalt",
  sessions_mentioned: 3,
  core_tension: "A fühlt sich nicht gesehen, B fühlt sich überfordert",
  last_state: "Beide haben erkannt, dass Wertschätzung das Kernthema ist"
}

// dyad_memory: interaction_pattern
{
  pattern: "Pursue-Withdraw",
  description: "A drängt auf Klärung, B zieht sich zurück. Eskalationsspiral.",
  deescalation_key: "Wenn B zuerst Raum bekommt (Stille, keine Fragen), öffnet sich B nach 2-3 Turns."
}
```

---

## 5. Memory Lifecycle

### 5.1 Extraction (Memory Writer)

Neues Modul: `memory-writer.ts`

**Wann:** Wird getriggert wenn ein Room in `closed` oder `terminated_safety` wechselt — NICHT bei jedem Turn. Das verhindert Overhead und garantiert, dass nur abgeschlossene Sessions ins Gedächtnis fließen.

**Wie:**

```typescript
// memory-writer.ts (Pseudocode)
export async function extractAndPersistMemory(adminClient: EdgeSupabaseClient, roomId: string): Promise<void> {
  // 1. Lade alle Essenz-Karten + Post-Conflict-Summary des Rooms
  const essenceCards = await loadEssenceCards(adminClient, roomId);
  const summary = await loadPostConflictSummary(adminClient, roomId);
  const safetyIncidents = await loadSafetyIncidents(adminClient, roomId);
  const participants = await loadParticipants(adminClient, roomId);

  // 2. LLM-Extraktion: Strukturierte Memory-Destillate
  //    Input: Essenz-Karten + Summary (NICHT Roh-Nachrichten)
  //    Output: Kandidaten für user_memory + dyad_memory
  const memoryPrompt = buildMemoryExtractionPrompt(essenceCards, summary, safetyIncidents);
  const candidates = await callLLM({ system: memoryPrompt, messages: [], maxTokens: 800 });

  // 3. Merge mit bestehendem Gedächtnis
  //    - Neue Patterns: INSERT
  //    - Bestehende Patterns mit neuer Evidenz: UPDATE (version++)
  //    - Widersprüche: confidence herabsetzen, nicht überschreiben
  await mergeMemoryCandidates(adminClient, participants, candidates);
}
```

**Trigger-Mechanismus:** Database webhook oder Supabase Edge Function Trigger auf `rooms.status` change.

```sql
-- Option A: Database Function + Trigger
CREATE OR REPLACE FUNCTION trigger_memory_extraction()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IN ('closed', 'terminated_safety')
     AND OLD.status NOT IN ('closed', 'terminated_safety') THEN
    -- Queue memory extraction (via pg_net or edge function call)
    PERFORM net.http_post(
      url := current_setting('app.settings.supabase_url') || '/functions/v1/extract-memory',
      body := json_build_object('room_id', NEW.id)::text,
      headers := json_build_object('Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'))
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_room_closed
  AFTER UPDATE ON rooms
  FOR EACH ROW
  EXECUTE FUNCTION trigger_memory_extraction();
```

### 5.2 Loading (Memory Loader)

Neues Modul: `memory-loader.ts`

**Wann:** Zu Beginn jeder Mediation-Request, nach dem Safety-Check, vor dem Context-Build.

**Was wird geladen:**

```typescript
export async function loadSessionMemory(adminClient: EdgeSupabaseClient, userId: string, roomId: string): Promise<MemoryContext | null> {
  // 1. Lade Paar-Teilnehmer aus aktuellem Room
  const participants = await getParticipants(adminClient, roomId);
  const otherUserId = participants.find((p) => p.user_id !== userId)?.user_id;

  // 2. User Memory (eigene Muster, max 5 relevanteste)
  const userMemories = await adminClient
    .from('user_memory')
    .select('kind, content, confidence')
    .eq('user_id', userId)
    .in('kind', ['conflict_pattern', 'emotional_signature', 'growth_moment'])
    .order('updated_at', { ascending: false })
    .limit(5);

  // 3. Dyad Memory (Beziehungs-Muster, max 3)
  let dyadMemories = null;
  if (otherUserId) {
    const [a, b] = [userId, otherUserId].sort();
    dyadMemories = await adminClient
      .from('dyad_memory')
      .select('kind, content, confidence')
      .eq('user_a_id', a)
      .eq('user_b_id', b)
      .order('updated_at', { ascending: false })
      .limit(3);
  }

  // 4. Safety Profile (für Tonalitäts-Anpassung)
  const safetyProfile = await adminClient
    .from('user_memory')
    .select('content')
    .eq('user_id', userId)
    .eq('kind', 'safety_profile')
    .maybeSingle();

  return formatMemoryContext(userMemories, dyadMemories, safetyProfile);
}
```

### 5.3 Injection (Context Builder Erweiterung)

Der bestehende `context-builder.ts` wird minimal erweitert:

```typescript
// In buildConversationContext():
// NACH Essence-Loading, VOR Return

const memoryContext = await loadSessionMemory(adminClient, userId, roomId);

// Memory wird als separater Block injiziert, klar markiert
if (memoryContext) {
  conversationMessages.unshift({
    role: 'assistant',
    content: memoryContext.formatted,
    phase: 'memory_context', // Neuer Phase-Type
  });
}
```

### 5.4 Prompt-Integration

> **⚠️ Prompt-Siegel-Öffnung:** Die Prompts in `prompts/` sind seit Runde 4 versiegelt (Prompt-Ceiling erreicht bei 8.6). R6 erfordert eine **kontrollierte Öffnung** des Siegels: ein neuer, isolierter Memory-Block wird in die System-Prompts injiziert. Die bestehenden Prompt-Blöcke (Identität, GFK-Haltung, Intensitäts-Overlay, FORBIDDEN_OUTPUT) bleiben unverändert.
>
> **Vorgehensweise:** Der Memory-Block wird NICHT inline in `shared.ts` oder `private.ts` geschrieben, sondern als eigene Funktion in einem neuen File `prompts/memory.ts` implementiert. Die bestehenden Prompt-Builder (`buildPrivateIntakePrompt`, `buildSharedBridgePrompt` etc.) rufen `buildMemoryOverlay()` auf und hängen den Block an — ähnlich wie `buildPrivateIntensityOverlay()` heute funktioniert. So bleibt die Trennung sauber.
>
> **Nach R6-Implementierung ist ein Re-Audit Pflicht:** Prompt-Audit Runde 7, Fokus auf Memory-Integration. Prüfkriterien: (a) Halluziniert der Mediator aus Memory? (b) Zitiert er wörtlich statt hypothesenbasiert? (c) Dominiert Memory den Gesprächsfluss? (d) Score-Regression in bestehenden Dimensionen?

**Neues File:** `prompts/memory.ts`

```typescript
// prompts/memory.ts
// R6: Memory-Overlay — kontrollierte Öffnung des Prompt-Siegels (Runde 4)
// Bestehende Prompt-Blöcke bleiben unverändert.
// Dieser Block wird nur injiziert, wenn Memory-Kontext vorhanden ist.

export function buildMemoryOverlay(language: SupportedLanguage, hasMemory: boolean): string {
  if (!hasMemory) return '';

  if (isGermanLanguage(language)) {
    return `

ERINNERUNG AUS FRÜHEREN GESPRÄCHEN:
Du hast Zugang zu strukturierten Beobachtungen aus früheren Sessions.
Behandle sie als HYPOTHESEN, nicht als Fakten.
- Referenziere sie nur, wenn sie zum aktuellen Gesprächsfluss passen.
- Zitiere sie NIE wörtlich ("Letztes Mal hast du gesagt, dass...").
- Nutze sie als inneren Kompass: "Mir fällt auf, dass..." / "Ich erinnere mich, dass ein ähnliches Thema schon einmal aufkam..."
- Wenn die Person widerspricht oder ein anderes Bild zeigt: loslassen. Das Hier und Jetzt hat Vorrang.
- WICHTIG: Das Gedächtnis ist NICHT die Wahrheit. Menschen verändern sich. Nutze es als Ausgangshypothese, nicht als Feststellung.`;
  }

  return `

MEMORY FROM PREVIOUS CONVERSATIONS:
You have access to structured observations from previous sessions.
Treat them as HYPOTHESES, not facts.
- Reference them only when they fit the current conversation flow.
- NEVER quote them literally ("Last time you said that...").
- Use them as an inner compass: "I notice that..." / "I recall that a similar topic came up before..."
- If the person contradicts or shows a different picture: let go. The here and now takes priority.
- IMPORTANT: Memory is NOT truth. People change. Use it as a starting hypothesis, not a statement.`;
}
```

**Integration in bestehende Prompt-Builder (Beispiel):**

```typescript
// In buildPrivateIntakePrompt():
// Am Ende des System-Prompts, NACH allen bestehenden Blöcken:
${buildMemoryOverlay(language, context.hasMemoryContext)}
```

---

## 6. Sicherheit & Datenschutz

### 6.1 Was NICHT gespeichert wird

- Keine Roh-Nachrichten aus alten Sessions
- Keine wörtlichen Zitate
- Keine Inhalte der Gegenseite (Person A sieht nie, was Person B in ihrer privaten Phase gesagt hat)
- Keine Diagnosen, Labels oder pathologisierende Zuschreibungen

### 6.2 Löschbarkeit (DSGVO Art. 17)

```sql
-- Neuer RPC: Komplettes Gedächtnis eines Users löschen
CREATE OR REPLACE FUNCTION delete_user_memory(target_user_id UUID)
RETURNS void AS $$
BEGIN
  DELETE FROM user_memory WHERE user_id = target_user_id;
  DELETE FROM dyad_memory WHERE user_a_id = target_user_id OR user_b_id = target_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 6.3 Consent-Flow (Client-Side)

Neuer Screen/Modal beim ersten Room-Start nach R6-Deploy:

> "Der Dritte kann sich an Muster aus früheren Gesprächen erinnern, um dich besser zu begleiten. Du kannst das Gedächtnis jederzeit einsehen und löschen. Möchtest du das Gedächtnis aktivieren?"

Gespeichert als `profiles.memory_consent: boolean`. Ohne Consent wird kein Gedächtnis geschrieben oder geladen.

### 6.4 Safety Memory — Berechtigtes Interesse (DSGVO Art. 6 Abs. 1 lit. f)

Safety-Profile werden ohne explizite Memory-Einwilligung geschrieben. Die Rechtsgrundlage ist **berechtigtes Interesse** gemäß DSGVO Art. 6 Abs. 1 lit. f — nicht Einwilligung (lit. a).

**Begründung der Interessenabwägung:**

Das berechtigte Interesse des Verantwortlichen (Schutz des Users und Dritter vor Eskalation) überwiegt das Interesse des Betroffenen an Nichtverarbeitung, weil:

1. **Minimaler Datenumfang:** Nur aggregierte Metadaten (Anzahl Incidents, höchste Eskalationsstufe, Datum des letzten Incidents). Keine Nachrichteninhalte, keine Zitate, keine Beschreibung des Anlasses.
2. **Schutzzweck:** Ein User mit wiederholten Safety-Incidents in früheren Sessions profitiert von behutsamerem Tonfall von Beginn an. Das dient seinem eigenen Schutz.
3. **Keine Profilbildung:** Das Safety-Profile ermöglicht keine Rückschlüsse auf Persönlichkeit, Überzeugungen oder Lebensumstände — nur auf das Vorliegen früherer Safety-Eskalationen.

**Pflichten daraus:**

- [ ] Datenschutzerklärung aktualisieren: Safety-Profile als Verarbeitungszweck mit Rechtsgrundlage Art. 6 Abs. 1 lit. f dokumentieren
- [ ] Widerspruchsrecht (DSGVO Art. 21): User kann der Safety-Profile-Verarbeitung widersprechen. Bei Widerspruch: Safety-Profile wird gelöscht und nicht neu erstellt. Höheres Risiko wird akzeptiert.
- [ ] Verarbeitungsverzeichnis (DSGVO Art. 30): Safety-Profile als eigener Eintrag mit Aufbewahrungsfrist (Vorschlag: 12 Monate, dann automatische Löschung)
- [ ] In-App-Transparenz: Im Memory-Einsicht-Screen wird das Safety-Profile separat angezeigt mit Erklärung, warum es existiert und wie man widersprechen kann

**Technische Umsetzung des Widerspruchs:**

```sql
-- profiles-Erweiterung
ALTER TABLE profiles ADD COLUMN safety_memory_objection BOOLEAN NOT NULL DEFAULT false;
```

Im Memory Writer: `if (profile.safety_memory_objection) return;` — kein Safety-Profile wird geschrieben oder geladen.

**Aufbewahrungsfrist:** Safety-Profile erhalten `expires_at = now() + interval '12 months'`. Ein Cron-Job oder Supabase Scheduled Function löscht abgelaufene Einträge.

---

## 7. Implementierungsplan (6 Sprints)

### Sprint 1: Schema + Consent + DSGVO-Grundlagen (1 Woche)

- [ ] Migration: `user_memory` + `dyad_memory` Tabellen (inkl. `visible_to`, `asymmetry_context`)
- [ ] RLS-Policies: `visible_to`-basierte Sichtbarkeit für dyad_memory, per-User für user_memory
- [ ] `profiles.memory_consent` + `profiles.safety_memory_objection` Columns + Migration
- [ ] Consent-Modal in der App (React Native)
- [ ] `delete_user_memory()` RPC
- [ ] Datenschutzerklärung aktualisieren: Memory-Consent (Art. 6 Abs. 1 lit. a) + Safety-Profile (Art. 6 Abs. 1 lit. f)
- [ ] Verarbeitungsverzeichnis (Art. 30): Einträge für user_memory, dyad_memory, safety_profile
- [ ] pgTAP-Tests: Schema, RLS-Sichtbarkeit (insbes. `mediator_only` nicht via Client lesbar), Lösch-RPC

### Sprint 2: Memory Writer + Asymmetrie-Logik (1 Woche)

- [ ] `memory-writer.ts` Edge Function
- [ ] Memory Extraction Prompt (aus Essenz-Karten, kein Rohtext)
- [ ] Room-Close Trigger (DB-Function → Edge Function)
- [ ] Merge-Logik (INSERT vs. UPDATE + Version)
- [ ] **Asymmetrie-Guard:** Bei `asymmetry_detected` / Frame B → `interaction_pattern` als `visible_to: 'mediator_only'` + `asymmetry_context: true`
- [ ] Invarianten-Tests: Memory-Output hat keine Roh-Zitate, keine Diagnosen
- [ ] Invarianten-Test: Asymmetrie-Flag → korrekte `visible_to`-Zuweisung

### Sprint 3: Memory Loader + Prompt-Integration (1 Woche)

- [ ] `memory-loader.ts` Modul (inkl. service_role-Zugriff für `mediator_only` Dyad-Memories)
- [ ] Context-Builder Erweiterung
- [ ] `memory_context` Phase-Type in types.ts
- [ ] **Neues File: `prompts/memory.ts`** mit `buildMemoryOverlay()` — isoliert vom Prompt-Siegel
- [ ] Integration in bestehende Prompt-Builder (analog `buildPrivateIntensityOverlay`)
- [ ] Invarianten-Tests: Memory-Block korrekt formatiert, Fail-Open bei Fehler
- [ ] Invarianten-Test: Bestehende 43 Prompt-Blöcke unverändert (Siegel-Regression-Check)

### Sprint 4: Safety Memory + DSGVO-Compliance (1 Woche)

- [ ] Safety-Profile automatische Extraktion (bei jedem Safety-Incident, 12-Monate-TTL)
- [ ] `safety_memory_objection`-Guard: Kein Safety-Profile bei Widerspruch
- [ ] Widerspruchs-UI im Memory-Einsicht-Screen (mit Erklärung warum Safety-Profile existiert)
- [ ] Tonalitäts-Anpassung bei Safety-History (behutsamer Einstieg)
- [ ] Cron-Job / Scheduled Function: Abgelaufene Safety-Profile (>12 Monate) löschen
- [ ] Memory-Einsicht-Screen in der App (User kann lesen + löschen, Safety-Profile separat erklärt)
- [ ] End-to-End Test: Room schließen → Memory extrahiert → neue Session nutzt Memory

### Sprint 5: Quality + A/B-Testing (1 Woche)

- [ ] A/B-Test Setup: Memory ON vs. OFF
- [ ] Confidence-Kalibrierung: Ab wann wird ein Pattern als "high" eingestuft?
- [ ] Memory-Decay: Alte Memories verlieren Confidence über Zeit
- [ ] Token-Budget: Memory-Block darf max. 300 Tokens des Context-Windows belegen
- [ ] Monitoring: Dashboards für Memory-Nutzung, Consent-Rate, Löschungen, Widersprüche

### Sprint 6: Re-Audit + Launch (1 Woche)

- [ ] **Prompt-Audit Runde 7** (Pflicht): Fokus Memory-Integration
  - [ ] Halluziniert der Mediator aus Memory?
  - [ ] Zitiert er wörtlich statt hypothesenbasiert?
  - [ ] Dominiert Memory den Gesprächsfluss?
  - [ ] Score-Regression in bestehenden Dimensionen 1–10?
  - [ ] Asymmetrie-Fälle: Wird `mediator_only`-Memory korrekt genutzt ohne Leak?
- [ ] Audit-Ergebnisse dokumentieren → ggf. Prompt-Adjustierung in `prompts/memory.ts`
- [ ] Prompt-Siegel formal schließen: "Siegel Runde 7 — Memory-Integration auditiert"
- [ ] Gradueller Rollout (Consent-User zuerst)

---

## 8. Risiken & Mitigationen

| Risiko                                             | Schwere  | Mitigation                                                                                    |
| -------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------- |
| Halluzination aus Memory                           | Hoch     | Hypothesen-Guard im Prompt + "Hier und Jetzt hat Vorrang"                                     |
| Memory referenziert Geheimnisse der Gegenseite     | Kritisch | user_memory ist strikt per-User. dyad_memory hat `visible_to`-Steuerung                       |
| Dyad-Memory bei Asymmetrie instrumentalisiert      | Kritisch | `visible_to: 'mediator_only'` bei Frame B / asymmetry_detected. RLS blockiert Client-Zugriff  |
| Token-Budget-Überschreitung                        | Mittel   | Harter Cap: 300 Tokens für Memory-Block. Bei Überschreitung: älteste Memories trimmen         |
| DSGVO-Löschanfrage unvollständig                   | Hoch     | CASCADE auf FK + dedizierter RPC + Integration in delete-account Flow                         |
| Safety-Memory ohne Einwilligung → DSGVO-Beschwerde | Hoch     | Art. 6 Abs. 1 lit. f dokumentiert. Widerspruchsrecht (Art. 21) implementiert. 12-Monate-TTL   |
| Memory wird als manipulativ empfunden              | Mittel   | Transparenz: User sieht genau was gespeichert ist. Explizites Opt-In                          |
| LLM-Extraktion halluziniert Patterns               | Mittel   | Confidence-System: Neue Patterns starten als 'low', erst nach 2+ Bestätigungen → 'high'       |
| Prompt-Siegel-Öffnung verursacht Score-Regression  | Mittel   | Memory-Block isoliert in `prompts/memory.ts`. Re-Audit (Runde 7) nach Implementierung Pflicht |

---

## 9. Metriken für Erfolg

- **Retention**: Paare mit Memory starten häufiger neue Sessions (Hypothese: +30%)
- **Tiefe schneller erreicht**: Weniger Turns bis erstes Kernbedürfnis identifiziert (Hypothese: -40%)
- **User-Zufriedenheit**: "Der Mediator versteht uns" Rating (neues Feedback-Feature)
- **Safety**: Kein Anstieg an Safety-Incidents durch Memory (→ Memory verschlechtert nicht)
- **Consent-Rate**: >70% Opt-In als Signal für wahrgenommenen Nutzen

---

## 10. Abgrenzung: Was R6 NICHT ist

- **Kein Therapie-Tagebuch.** Memory speichert Muster, keine Chronologie.
- **Kein RAG über alte Nachrichten.** Roh-Nachrichten werden nie geladen.
- **Kein Profiling.** Keine Persönlichkeits-Scores, keine Typologien.
- **Kein automatisches Sharing.** Dyad-Memory zeigt nie, was die andere Person privat gesagt hat.

---

## Nächster Schritt

Sprint 1 starten: Schema-Migration + Consent-Flow + DSGVO-Dokumentation. Geschätzter Aufwand für R6 komplett: ~6 Wochen, solo (Sprint 6 = Re-Audit ist Pflicht, nicht optional).
