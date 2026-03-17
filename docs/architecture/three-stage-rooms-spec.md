# Feature: Three-Stage Room Architecture + Strukturierte Essenzen

## Lies alles bevor du irgendetwas anfasst.

---

## Kontext

"Der Dritte" ist eine Mediations-App (React Native / Expo, Supabase Backend, OpenAI-kompatibler LLM). Kernkonzept: Zwei Personen bearbeiten einen Konflikt, begleitet von einem KI-Mediator ("Der Dritte"). Die Architektur basiert auf Private Rooms (1:1 mit KI) und einem Shared Room (moderiert).

Die App ist mehrsprachig (DE, EN, ES, FR, IT, RU). Ein zentrales Feature: Bilinguale Mediation — Person A spricht z.B. Deutsch, Person B Englisch. Der Dritte vermittelt in der jeweiligen Sprache.

### Aktueller Zustand (Stand: März 2026, Beta 0.2.0)

**Architektur:**

- Supabase mit 18 Migrationen (001–012 + Timestamp-Varianten)
- Edge Function `mediate/index.ts` (2.108 Zeilen, Monolith) mit drei Modi: PRIVATE_CLARIFY, SHARED_BRIDGE, DEESCALATE_REWRITE
- Token-System (RevenueCat), Safety-Detection, Rate-Limiting, Sentry-Monitoring
- Realtime-Subscriptions für Messages, Essenzen und Room-Status

**Room-Flow aktuell:**

- Person A erstellt Raum → Status `waiting` → Einladungscode → **leere Warteschleife**
- Person B tritt bei via RPC `join_room_by_code()` → Status wird `active`
- DB-Trigger `on_room_activated` erstellt **alle drei Threads** gleichzeitig (private_a, private_b, shared)
- Erst danach kann jemand chatten. Das ist ein UX-Problem: Die produktivste Phase geht verloren.

**Bestehender Room-Status Enum:**

```sql
room_status ENUM: 'waiting' | 'active' | 'paused' | 'closed'
```

- `paused`: Room manuell pausiert, Frontend zeigt ReadOnly
- `closed`: Mediation beendet, triggert Post-Conflict-Summary
- ⚠️ Beide Status sind produktionskritisch und dürfen NICHT entfallen.

**Bestehende Essenz-Tabelle:**

```sql
essences (id, room_id, user_id, kind, content TEXT, version INT, created_at)
-- kind ENUM: 'needs' | 'summary' | 'hot_topics' | 'agreements' | 'bridge' | 'post_conflict_summary'
```

- `user_id IS NULL` → Raum-Essenz (bridge, agreements, post_conflict_summary)
- `user_id = participant_id` → Individuelle Essenz (needs, summary, hot_topics)
- Versionierung via Auto-Increment
- ⚠️ Dieses System wird durch das neue GFK-Schema ersetzt. Migrationspfad beachten (siehe Phase 2.4).

**Bestehende bilinguale Architektur:**

- `messages.target_user_id` (Migration 006) ermöglicht gezielte Mediator-Nachrichten pro Person
- `metadata.is_translation` / `metadata.bilingual` Flags existieren
- `buildBilingualSharedBridgePrompt()` ist implementiert
- RLS prüft: `(target_user_id IS NULL OR target_user_id = auth.uid())`
- ⚠️ Dieses System funktioniert und wird beibehalten. Nicht neu erfinden.

**Bestehende Chat-ReadOnly-Logik:**

- `useChatRoom.ts` sperrt Input bei `status === 'waiting'`
- ⚠️ Diese Sperre muss für Stufe 1 aufgehoben werden (Person A soll chatten können).

### Zielzustand

Zwei zusammenhängende Änderungen:

**1. Drei Stufen statt Warteschleife:**

| Stufe | Name                     | Auslöser                           | Was passiert                                                                                                                                                       |
| ----- | ------------------------ | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1     | **Raum eröffnet**        | Person A erstellt Raum             | Person A bekommt sofort ihren privaten Chat mit Der Dritte. Einladungscode wird angezeigt. Person A kann bereits Spannung bearbeiten.                              |
| 2     | **Einladung akzeptiert** | Person B tritt bei (Code eingeben) | Person B landet in ihrem eigenen privaten Chat mit Der Dritte. Beide arbeiten jetzt parallel und unabhängig. Person A wird benachrichtigt, dass B beigetreten ist. |
| 3     | **Gemeinsamer Raum**     | Beide signalisieren Bereitschaft   | Der moderierte Raum öffnet sich. Der Dritte kennt die Essenz beider Seiten, zitiert aber nichts wörtlich.                                                          |

**2. Strukturierte Essenzen nach GFK-Prinzip (Gewaltfreie Kommunikation):**

Essenzen werden vom vagen "Zusammenfassungen" zum strukturierten Herzstück der App. Jede Essenz ist eine Karte mit fünf Ebenen, die sich aus den privaten und gemeinsamen Räumen speist.

---

## Dein Auftrag

Implementiere beide Features zusammen. Das Ziel: Nach deiner Arbeit kann Person A sofort nach Raum-Erstellung ihren privaten Chat nutzen, und jede Mediation produziert strukturierte Essenz-Karten, die echten Beziehungswert liefern.

---

## Phase 1: Verstehen

Bevor du eine Zeile Code schreibst:

1. Lies die gesamte Supabase-Migrationshistorie chronologisch (18 Migrationen in `supabase/migrations/`)
2. Verstehe das aktuelle `rooms`-Schema: Welche Spalten, Constraints, RLS-Policies existieren?
3. Verstehe den aktuellen Room-Creation-Flow: `RoomSetupScreen.tsx` → `src/lib/db/rooms.ts` → Supabase INSERT
4. Verstehe den aktuellen Room-Join-Flow: `JoinRoomScreen.tsx` → RPC `join_room_by_code()` → Trigger `on_room_activated`
5. Verstehe die aktuelle Chat-Architektur: `useChatRoom.ts` + `sendMessageFlow.ts` — optimistisches UI, Token-Check, Mediator-Call
6. Verstehe die aktuelle Essenzen-Implementierung: `src/lib/db/essences.ts` + Extraction in `mediate/index.ts`
7. Verstehe die i18n-Architektur: `src/i18n/index.ts`, `profiles.language`, LANGUAGE_LABELS in mediate
8. Lies HANDOFF.md und README.md vollständig
9. **Verstehe die ReadOnly-Logik** in `useChatRoom.ts`: `ReadOnlyReason` enum mit 'waiting' | 'paused' | 'closed'
10. **Verstehe die Edge Function** `mediate/index.ts` (2.108 Zeilen): Drei Modi, Essenz-Extraktion, Safety, Billing

Erstelle ein kurzes Dokument `UNDERSTANDING.md` mit deinen Findings. Erst wenn das steht: weiter zu Phase 2.

---

## Phase 1.5: Edge Function Refactoring (Voraussetzung)

Die `mediate/index.ts` ist ein 2.108-Zeilen-Monolith. Bevor du die LLM-Prompts und Essenz-Generierung änderst, modularisiere die Funktion:

```
supabase/functions/mediate/
├── index.ts              ← Routing + Request-Handling (schlank)
├── prompts/
│   ├── private.ts        ← Stufe 1+2 Prompts (PRIVATE_CLARIFY)
│   ├── shared.ts         ← Stufe 3 Prompts (SHARED_BRIDGE, DEESCALATE_REWRITE)
│   └── essence.ts        ← Essenz-Generierungs-Prompt (neu, GFK)
├── safety.ts             ← Safety-Pattern-Detection
├── essence-generator.ts  ← Essenz-Erstellung + DB-Upsert
├── llm.ts                ← callLLM(), Retry-Logik, Guardrails
└── types.ts              ← Shared Interfaces
```

**Regeln:**

- Keine Verhaltensänderung in diesem Schritt — nur Strukturänderung
- Alle bestehenden Tests müssen weiterhin grün sein
- Jedes Modul exportiert typisierte Funktionen
- `index.ts` wird zum schlanken Router (<200 Zeilen)

---

## Phase 2: Schema-Design

### 2.1 Room-Status-Modell

**WICHTIG:** Den bestehenden Enum ERWEITERN, nicht ersetzen. `paused` und `closed` bleiben.

```sql
-- Bestehend: 'waiting' | 'active' | 'paused' | 'closed'
-- Erweitert:
ALTER TYPE room_status ADD VALUE 'private_phase' BEFORE 'active';
ALTER TYPE room_status ADD VALUE 'ready_phase' BEFORE 'active';
ALTER TYPE room_status ADD VALUE 'shared_active' BEFORE 'paused';
-- 'active' wird deprecated (Bestandsräume behalten ihn, neue Räume nutzen die neuen Werte)
```

Vollständiger Enum nach Migration:

```
'waiting' | 'private_phase' | 'ready_phase' | 'shared_active' | 'active' (legacy) | 'paused' | 'closed'
```

**Status-Übergänge:**

```
waiting ──────────→ private_phase ──────→ ready_phase ──→ shared_active ──→ closed
(A erstellt Raum)   (B tritt bei)        (beide ready)    (shared offen)    (beendet)
                         │                     │                │
                         └─── paused ←─────────┴────────────────┘
                               │
                               └──→ (zurück zum vorherigen Status)
```

**Bereitschafts-Flag in `room_participants`:**

```sql
ALTER TABLE room_participants ADD COLUMN ready_for_shared_room BOOLEAN DEFAULT false;
```

- Kann auf `true` gesetzt werden, sobald `room.status = 'private_phase'`
- Kann auf `false` zurückgesetzt werden, solange `room.status != 'shared_active'`
- Bleibt stehen als Audit-Trail nach Übergang zu `shared_active`

**Automatischer Übergang:** DB-Trigger ODER Edge Function:

```sql
-- Trigger: Wenn beide ready → Status wird 'ready_phase'
CREATE OR REPLACE FUNCTION check_shared_room_readiness()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.ready_for_shared_room = true THEN
    -- Prüfe ob BEIDE ready sind
    IF (SELECT COUNT(*) FROM room_participants
        WHERE room_id = NEW.room_id AND ready_for_shared_room = true) = 2
    THEN
      UPDATE rooms SET status = 'ready_phase' WHERE id = NEW.room_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### 2.2 Thread-Erstellung — Neues Timing

**KRITISCH:** Der bestehende Trigger `on_room_activated` erstellt alle drei Threads gleichzeitig. Das muss aufgelöst werden.

**Neue Thread-Erstellungszeitpunkte:**

| Thread      | Wann                               | Wie                                           |
| ----------- | ---------------------------------- | --------------------------------------------- |
| `private_a` | Bei Room-Erstellung (INSERT rooms) | Neuer Trigger oder Teil der Room-Creation-RPC |
| `private_b` | Beim Join von Person B             | Teil der `join_room_by_code()` RPC            |
| `shared`    | Wenn Status → `shared_active`      | Neuer Trigger auf rooms.status                |

**Migration:**

1. Bestehenden Trigger `on_room_activated` entfernen
2. Drei neue Trigger erstellen (oder in RPCs integrieren)
3. Die `join_room_by_code()` RPC anpassen:
   - Status geht jetzt zu `private_phase` (nicht `active`)
   - Erstellt nur `private_b` Thread (nicht alle drei)
4. Bestehende Räume mit Status `active` behalten ihre drei Threads — kein Migrationsbedarf für Altdaten

### 2.3 Private Chat Isolation

Stelle sicher, dass Private Room Messages strikt isoliert sind:

- Person A darf NUR ihre eigenen privaten Nachrichten sehen
- Person B darf NUR ihre eigenen privaten Nachrichten sehen
- Der KI-Mediator hat Zugriff auf beide (für die Essenz-Erstellung im Shared Room)
- **RLS ist hier geschäftskritisch.** Wenn Person A die privaten Nachrichten von Person B lesen kann, ist das Produkt kaputt.

Prüfe ob die aktuelle RLS-Struktur das schon gewährleistet (Threads haben Scope `private_a`/`private_b`, RLS ist scope-basiert). Wenn ja: dokumentieren. Wenn nicht: Migration schreiben.

### 2.4 Bereitschafts-Signalisierung

Implementiere eine Kombination aus Button und KI-Vorschlag:

- Ein dauerhaft sichtbarer Button "Bereit für gemeinsames Gespräch" im privaten Chat
- Der Dritte schlägt den Übergang auch proaktiv vor, wenn er Klarheit erkennt
- Die Person bestätigt per Tap

Sofern die bestehende Architektur das erlaubt. Dokumentiere Abweichungen.

### 2.5 Essenzen-Schema — Migration von Legacy zu GFK

**WICHTIG:** Es gibt bereits ein funktionierendes Essenz-System. Kein Clean-Slate-Ansatz.

**Migrationsstrategie:**

1. Bestehende `essences`-Tabelle bleibt erhalten (kein Rename, kein Drop)
2. Neue Tabelle `essence_cards` wird erstellt (GFK-Schema)
3. Frontend zeigt beide Typen: Legacy-Essenzen als einfache Karten, neue als GFK-Karten
4. Neue Essenzen werden ausschließlich als `essence_cards` erstellt
5. Legacy-Essenzen werden NICHT automatisch migriert (Struktur ist inkompatibel)
6. Langfristig: Legacy-Essenzen werden ausgeblendet, wenn GFK-Karten für denselben Raum existieren

**Konzeptionelles Mapping (für die Übergangsphase):**
| Legacy-Kind | GFK-Entsprechung |
|---|---|
| `needs` | `needs_person_a/b` |
| `summary` | `observation_*` |
| `agreements` | `common_ground_*` |
| `bridge` | `next_step_*` |
| `hot_topics` | Entfällt (Timeline ersetzt das) |
| `post_conflict_summary` | Neue Essenz-Karte mit `trigger_phase = 'after_shared'` |

**Neues Schema:**

```sql
CREATE TABLE essence_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES rooms(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),

  -- Wann wurde diese Essenz generiert? Nach welcher Phase?
  trigger_phase TEXT NOT NULL, -- 'after_private' | 'after_shared' | 'manual'

  -- 1. BEOBACHTUNG — Was ist konkret passiert? Faktisch, ohne Wertung.
  -- Gemeinsam: Beide Personen sehen denselben Inhalt, jeweils in ihrer Sprache.
  observation_person_a_lang TEXT NOT NULL,  -- In Sprache von Person A
  observation_person_b_lang TEXT NOT NULL,  -- In Sprache von Person B

  -- 2. GEFÜHLE — Was fühlt jede Person? INDIVIDUELL und PRIVAT.
  -- Person A sieht NUR feelings_person_a. Person B sieht NUR feelings_person_b.
  feelings_person_a TEXT,  -- In Sprache von Person A, nur für A sichtbar
  feelings_person_b TEXT,  -- In Sprache von Person B, nur für B sichtbar

  -- 3. BEDÜRFNISSE — Was braucht jede Person? INDIVIDUELL und PRIVAT.
  -- Gleiche Sichtbarkeitsregel wie Gefühle.
  needs_person_a TEXT,     -- In Sprache von Person A, nur für A sichtbar
  needs_person_b TEXT,     -- In Sprache von Person B, nur für B sichtbar

  -- 4. GEMEINSAMKEITEN — Wo überlappen sich Bedürfnisse/Wünsche?
  -- Gemeinsam: Beide sehen denselben Inhalt, jeweils in ihrer Sprache.
  -- Dies ist die abstrahierte Brücke — KEINE wörtlichen Zitate aus privaten Räumen.
  common_ground_person_a_lang TEXT,  -- In Sprache von Person A
  common_ground_person_b_lang TEXT,  -- In Sprache von Person B

  -- 5. NÄCHSTER SCHRITT — Kleinste gemeinsame Mitigationsstrategie.
  -- Gemeinsam: Beide sehen denselben Inhalt, jeweils in ihrer Sprache.
  next_step_person_a_lang TEXT,  -- In Sprache von Person A
  next_step_person_b_lang TEXT   -- In Sprache von Person B
);
```

#### Sichtbarkeitsmatrix (KRITISCH)

```
                          Person A sieht    Person B sieht
                          ──────────────    ──────────────
Beobachtung               ✅ (eigene Spr.)  ✅ (eigene Spr.)
Gefühle Person A           ✅                ❌
Gefühle Person B           ❌                ✅
Bedürfnisse Person A       ✅                ❌
Bedürfnisse Person B       ❌                ✅
Gemeinsamkeiten            ✅ (eigene Spr.)  ✅ (eigene Spr.)
Nächster Schritt           ✅ (eigene Spr.)  ✅ (eigene Spr.)
```

#### Sichtbarkeit via Security-Definer View (NICHT via RLS)

**WICHTIG:** Standard-RLS ist zeilenbasiert und kann keine spaltenbasierte Sichtbarkeit durchsetzen. Stattdessen wird eine Security-Definer View verwendet, die pro User nur die erlaubten Felder zurückgibt.

```sql
-- Helper-Funktion: Ist der aktuelle User Person A in diesem Raum?
CREATE OR REPLACE FUNCTION is_person_a(p_room_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM room_participants
    WHERE room_id = p_room_id
      AND user_id = auth.uid()
      AND role = 'participant_a'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- View: Jeder User sieht nur seine Perspektive
CREATE VIEW essence_cards_view AS
SELECT
  ec.id,
  ec.room_id,
  ec.created_at,
  ec.trigger_phase,

  -- Beobachtung: Eigene Sprache
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.observation_person_a_lang
    ELSE ec.observation_person_b_lang
  END AS observation,

  -- Gefühle: Nur eigene
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.feelings_person_a
    ELSE ec.feelings_person_b
  END AS my_feelings,

  -- Bedürfnisse: Nur eigene
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.needs_person_a
    ELSE ec.needs_person_b
  END AS my_needs,

  -- Gemeinsamkeiten: Eigene Sprache
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.common_ground_person_a_lang
    ELSE ec.common_ground_person_b_lang
  END AS common_ground,

  -- Nächster Schritt: Eigene Sprache
  CASE WHEN is_person_a(ec.room_id)
    THEN ec.next_step_person_a_lang
    ELSE ec.next_step_person_b_lang
  END AS next_step

FROM essence_cards ec
WHERE ec.room_id IN (
  SELECT room_id FROM room_participants WHERE user_id = auth.uid()
);
```

**Das Frontend liest AUSSCHLIESSLICH aus `essence_cards_view`.** Die Basistabelle `essence_cards` ist für `anon`/`authenticated` Rollen nicht direkt zugreifbar (kein SELECT GRANT). Nur `service_role` (Edge Functions) schreibt in die Basistabelle.

**RLS auf der Basistabelle:**

```sql
-- Kein SELECT für authenticated (nur via View)
-- INSERT/UPDATE nur für service_role (Edge Functions)
ALTER TABLE essence_cards ENABLE ROW LEVEL SECURITY;
-- Keine Policy für authenticated = kein Zugriff
```

**Testqueries (PFLICHT — in die Migration als Kommentar):**

```sql
-- Als Person A: Darf NUR eigene Gefühle/Bedürfnisse sehen
-- SET LOCAL role = 'authenticated'; SET LOCAL request.jwt.claims = '{"sub":"<user_a_id>"}';
-- SELECT * FROM essence_cards_view WHERE room_id = '<test_room>';
-- → my_feelings = feelings_person_a ✅
-- → feelings_person_b ist NICHT im Result ✅

-- Als Person B: Darf NUR eigene Gefühle/Bedürfnisse sehen
-- → my_feelings = feelings_person_b ✅
-- → feelings_person_a ist NICHT im Result ✅

-- Als Fremder: Sieht gar nichts
-- → 0 rows ✅
```

#### Bilinguale Architektur

Die gemeinsamen Felder (Beobachtung, Gemeinsamkeiten, Nächster Schritt) existieren in zwei Sprachversionen. Das heißt:

- Der LLM generiert den Inhalt einmal konzeptionell und rendert ihn dann in beiden Sprachen
- Die Sprache jeder Person wird aus `profiles.language` oder der Room-Membership gelesen
- Wenn beide dieselbe Sprache sprechen, sind die `_person_a_lang` und `_person_b_lang` Felder identisch — das ist okay, kein Sonderfall nötig

### 2.6 User-Sprachpräferenz

Prüfe ob `profiles.language` bereits existiert (Migration 006 hat es hinzugefügt). Falls ja: nutzen. Falls nein:

```sql
-- In profiles:
preferred_language TEXT DEFAULT 'de'  -- ISO 639-1: de, en, es, fr, it, ru
```

Der LLM nutzt diese Sprache für alle Interaktionen in privaten und gemeinsamen Räumen sowie für die Essenz-Generierung.

---

## Phase 3: Frontend-Flow

### 3.1 Room-Creation Screen (Person A)

Aktueller Zustand: Raum erstellt → Einladungscode → Warten (ReadOnly).

Neuer Zustand:

1. Raum erstellt → Status `waiting` → **`private_a` Thread wird sofort erstellt**
2. Einladungscode angezeigt (Code kopieren / teilen)
3. **Darunter oder als nächster Screen:** Sofortiger Zugang zum privaten Chat mit Der Dritte
4. Der Dritte begrüßt Person A und lädt ein, die Situation zu beschreiben
5. Einladungscode bleibt jederzeit abrufbar (z.B. über Header-Icon oder Settings im Raum)

**Betroffene ReadOnly-Logik:**

- `useChatRoom.ts` sperrt aktuell bei `status === 'waiting'` → Diese Sperre muss für den eigenen Private Room aufgehoben werden
- Neue Logik: ReadOnly gilt nur für den Shared Room bei `waiting`/`private_phase`, nicht für den eigenen Private Room

**Betroffenes Token-System:**

- Person A verbraucht Tokens im Private Room bevor B beitritt — das ist gewollt und korrekt
- `canSendMessage()` muss weiterhin Token-Balance prüfen, unabhängig vom Room-Status

### 3.2 Room-Join Screen (Person B)

Aktueller Zustand: Code eingeben → `join_room_by_code()` → Status `active` → alle Threads erstellt.

Neuer Zustand:

1. Code eingeben → `join_room_by_code()` → Status `private_phase` (statt `active`)
2. RPC erstellt nur `private_b` Thread (nicht alle drei)
3. Person B landet direkt in ihrem eigenen privaten Chat mit Der Dritte
4. Der Dritte begrüßt Person B unabhängig von Person A
5. Person A bekommt eine Benachrichtigung: "[Name/Anonym] ist dem Raum beigetreten"

### 3.3 Bereitschafts-UI

- In jedem privaten Chat: Ein visuelles Element (Button / Card / Banner), das den Status des gemeinsamen Raums anzeigt
- Zustände: "Warte auf Partner" → "Partner beigetreten — privater Raum aktiv" → "Du bist bereit (warte auf Partner)" → "Gemeinsamer Raum verfügbar"
- Wenn beide bereit sind: Sanfter Übergang (kein harter Screen-Switch). Eher eine Einladung: "Ihr seid beide bereit. Möchtest du den gemeinsamen Raum öffnen?"

**Realtime:**

- `subscribeToRoomStatus()` existiert bereits — muss die neuen Status-Werte (`private_phase`, `ready_phase`, `shared_active`) kennen
- Ergänze Subscription auf `room_participants.ready_for_shared_room` Änderungen

### 3.4 Shared Room

- Öffnet sich erst wenn `room.status = 'shared_active'` (beide waren `ready`, `shared` Thread wurde erstellt)
- Der Dritte moderiert, bringt Essenzen ein (strukturierte Erkenntnisse aus den privaten Chats, OHNE wörtliche Zitate)
- Der LLM-Prompt für den Shared Room muss Zugriff auf die Essenz beider Seiten haben — prüfe wie das aktuell gelöst ist (Essenz-Daten werden in `mediate/index.ts` aus der DB geladen) und ob der Prompt angepasst werden muss

### 3.5 Essenz-Karten UI

Essenzen werden als Karten dargestellt, nicht als Fließtext. Jede Karte hat bis zu fünf sichtbare Sektionen:

```
┌─────────────────────────────────────────────┐
│  🔍 BEOBACHTUNG                             │
│  "Ihr habt über die Aufgabenverteilung      │
│   im Haushalt gesprochen."                  │
├─────────────────────────────────────────────┤
│  💚 MEIN GEFÜHL                             │
│  "Du fühlst dich übersehen und erschöpft."  │
├─────────────────────────────────────────────┤
│  🌱 MEIN BEDÜRFNIS                          │
│  "Dir ist Wertschätzung und eine faire      │
│   Verteilung wichtig."                      │
├─────────────────────────────────────────────┤
│  🤝 GEMEINSAMKEITEN                         │
│  "Euch beiden geht es im Kern um           │
│   Anerkennung des Beitrags zum Alltag."    │
├─────────────────────────────────────────────┤
│  👣 NÄCHSTER SCHRITT                        │
│  "Eine gemeinsame Bestandsaufnahme: Wer    │
│   macht aktuell was? Ohne Bewertung."      │
└─────────────────────────────────────────────┘
```

**Wichtige Design-Regeln:**

- "MEIN GEFÜHL" und "MEIN BEDÜRFNIS" sind IMMER aus der Ich-Perspektive formuliert — Person A sieht ihre eigenen, Person B sieht ihre eigenen. Niemals die des anderen. (Die View `essence_cards_view` stellt das sicher.)
- "BEOBACHTUNG", "GEMEINSAMKEITEN" und "NÄCHSTER SCHRITT" sind in der jeweiligen Sprache der Person gerendert, aber inhaltlich identisch. (Die View liefert automatisch die richtige Sprachversion.)
- Essenzen sind NICHT editierbar durch die User. Sie sind das Destillat des Dritten.
- Essenzen bauen sich über Zeit auf. Jedes bedeutsame Gespräch (privat oder gemeinsam) kann eine neue Essenz-Karte auslösen. So entsteht eine **Beziehungslandkarte** — eine Timeline der bearbeiteten Themen.
- Wenn Gemeinsamkeiten oder Nächster Schritt noch nicht ableitbar sind (z.B. nur eine Person hat den privaten Raum genutzt), werden diese Felder NICHT leer angezeigt sondern die Sektion wird ausgeblendet. Kein "noch keine Daten"-Platzhalter. (Im JSON: `null` → Frontend blendet aus.)

**Legacy-Essenzen:**

- Bestehende Essenzen aus der `essences`-Tabelle werden weiterhin als einfache Karten angezeigt (bestehende `EssenceCard.tsx` Komponente)
- Neue GFK-Karten bekommen eine eigene Komponente `GfkEssenceCard.tsx`
- `RoomOverviewScreen.tsx` zeigt beide Typen, sortiert nach `created_at`

### 3.6 Essenz-Generierung — Wann und Wie

Essenzen werden an drei möglichen Punkten generiert:

1. **Nach dem privaten Raum (nur individuelle Felder):** Wenn Der Dritte ausreichend Klarheit in einem privaten Gespräch erkennt, generiert er Beobachtung + Gefühl + Bedürfnis für diese Person. Gemeinsamkeiten und Nächster Schritt bleiben `null` bis Person B auch Material geliefert hat.

2. **Nach dem gemeinsamen Raum:** Der Dritte hat jetzt beide Seiten gehört (privat + gemeinsam). Er ergänzt Gemeinsamkeiten und Nächster Schritt. Er kann auch Gefühle und Bedürfnisse aktualisieren, wenn sich im Gespräch etwas verschoben hat.

3. **Manuell durch Der Dritte:** Der Dritte kann im Shared Room eine Essenz-Zwischenbilanz vorschlagen: "Soll ich zusammenfassen, wo wir gerade stehen?" Wenn beide zustimmen, wird eine neue Karte generiert.

Die Generierung passiert via LLM-Call (Edge Function, neues Modul `essence-generator.ts`). Der LLM bekommt:

- Den privaten Chatverlauf der jeweiligen Person (für individuelle Felder)
- Den Shared Room Chatverlauf (für gemeinsame Felder)
- Die Sprachpräferenzen beider Personen (aus `profiles.language`)
- Die vorherigen Essenz-Karten (für Kontinuität und um Wiederholungen zu vermeiden)

### 3.7 Essenz-Timeline (Beziehungslandkarte)

Über mehrere Gespräche hinweg entsteht eine chronologische Liste von Essenz-Karten. Diese Timeline ist ein eigener Screen/Tab innerhalb des Raums:

- Chronologisch sortiert (neueste oben)
- Jede Karte zeigt Datum + Thema als Header
- Zusammen ergeben sie ein Bild der Beziehungsentwicklung: Welche Themen tauchen wiederholt auf? Wo gab es Fortschritte? Welche Bedürfnisse sind konstant?
- Dieser Screen ist auch dann wertvoll, wenn Wochen zwischen den Gesprächen liegen — er holt beide Seiten zurück in den Kontext

---

## Phase 4: Bilinguale Mediation — Bestehende Architektur erweitern

### 4.1 Prinzip: Jeder spricht seine Sprache, immer

In der gesamten App gilt: Jede Person interagiert ausschließlich in ihrer eigenen Sprache. Der Dritte ist der Übersetzer, aber er übersetzt nicht wörtlich — er übersetzt die Bedeutung.

### 4.2 Privater Raum

- Der Dritte spricht mit Person A in Person As Sprache
- Der Dritte spricht mit Person B in Person Bs Sprache
- Kein Sprachwechsel, kein "Die andere Person hat gesagt..."
- **Bereits implementiert:** `PRIVATE_CLARIFY` Modus nutzt `profiles.language`

### 4.3 Gemeinsamer Raum (bilingual)

**Bestehende Architektur beibehalten:** Das `target_user_id` + `is_translation` System in `messages` funktioniert bereits für bilinguales Rendering. Jede Mediator-Nachricht kann gezielt an eine Person adressiert werden.

**Ergänzung für den Drei-Stufen-Flow:**

- Im Shared Room filtert Der Dritte jetzt aktiver: Er reformuliert, entschärft und übersetzt gleichzeitig
- Person A sieht Mediator-Nachrichten in ihrer Sprache (via `target_user_id`)
- Person B sieht Mediator-Nachrichten in ihrer Sprache (via `target_user_id`)
- Die Nachrichten der jeweiligen Personen werden durch den Mediator vermittelt, nicht roh angezeigt

**Prüfe:** Ob die aktuelle Implementierung Roh-Nachrichten der anderen Person im Shared Room anzeigt. Wenn ja: Anpassen, damit alle Nachrichten durch den Mediator-Filter gehen (Option B aus dem Mediationskonzept). Wenn das zu komplex ist: dokumentieren und als separates Feature planen.

### 4.4 Essenzen (bilingual)

Bereits im Schema abgebildet: Gemeinsame Felder existieren in zwei Sprachversionen. Individuelle Felder existieren nur in der Sprache der jeweiligen Person.

Der LLM generiert die Essenzen in einem Call, der beide Sprachversionen produziert (siehe Essenz-Generierungs-Prompt in Phase 5).

---

## Phase 5: LLM-Prompt-Anpassung

Der Dritte muss in jeder Stufe anders agieren. Die Prompts sind das Rückgrat des Produkts — sie definieren den Charakter und die Qualität der Mediation.

**WICHTIG:** Die Prompts werden jetzt in den modularen Dateien unter `mediate/prompts/` gepflegt (siehe Phase 1.5).

### Stufe 1 (Privater Raum, nur Person A beigetreten — Status `waiting`)

- **Rolle:** Zuhörer, Klärer, Gedankensortierer
- **Tonalität:** Warm, einladend, nicht drängend. In der Sprache von Person A.
- **Ziel:** Person A hilft, die eigene Position zu verstehen
- **Methode:** Der Dritte arbeitet implizit die GFK-Ebenen heraus:
  - "Was genau ist passiert?" → Beobachtung
  - "Wie geht es dir damit?" → Gefühl
  - "Was brauchst du eigentlich?" → Bedürfnis
  - "Was wäre ein guter erster Schritt?" → Wunsch/Bitte
- Er benennt die Ebenen NICHT explizit ("Das ist jetzt dein Bedürfnis") — er führt natürlich hin
- Er drängt NICHT zum gemeinsamen Raum (Partner ist noch nicht da)
- Wenn ausreichend Klarheit erreicht ist, generiert er eine erste Essenz (nur individuelle Felder)

### Stufe 2 (Beide in privaten Räumen — Status `private_phase`)

- Gleich wie Stufe 1, aber Der Dritte weiß jetzt, dass beide Seiten aktiv sind
- Er kann irgendwann (nach ausreichend Klarheit) sanft vorschlagen: "Wenn du dich bereit fühlst, können wir den gemeinsamen Raum öffnen."
- Er entscheidet NICHT für die Person — er lädt ein
- Vor dem Übergang zum Shared Room kann er die Essenz zusammenfassen: "Ich habe verstanden, dass dir X wichtig ist und du dich Y fühlst. Stimmt das so?"
- Dieses Validieren der Essenz ist wichtig — die Person muss sich korrekt verstanden fühlen, bevor ihre Essenz (abstrahiert) in den Shared Room einfließt

### Stufe 3 (Gemeinsamer Raum — Status `shared_active`)

- **Rolle:** Moderator, Brückenbauer, Übersetzer
- **Tonalität:** Strukturierter als im privaten Raum. Klar, fair, beide Seiten gleich behandelnd.
- **Methode:**
  - Er eröffnet mit der gemeinsamen Beobachtung: "Ihr habt beide das Thema X angesprochen."
  - Er bringt Gemeinsamkeiten ein: "Euch beiden ist Y wichtig."
  - Er benennt Unterschiede wertfrei: "Ihr habt unterschiedliche Vorstellungen davon, wie Z aussehen sollte."
  - Er entschärft aktiv: Wenn jemand angreift, reformuliert er als Bedürfnis.
  - Er schlägt den nächsten Schritt vor: "Ein möglicher nächster Schritt wäre..."
- Er zitiert NIEMALS wörtlich aus den privaten Räumen
- Bei bilingualer Mediation: Er vermittelt in der jeweiligen Sprache (via `target_user_id`) und stellt sicher, dass die Bedeutung ankommt, nicht die Worte
- Er kann zwischendurch eine Essenz vorschlagen: "Soll ich zusammenfassen, wo wir stehen?"

### Essenz-Generierungs-Prompt (separater LLM-Call, in `mediate/prompts/essence.ts`)

```
Du bist ein Mediator. Erstelle eine strukturierte Essenz aus dem folgenden Gesprächsverlauf.

Kontext:
- Person A spricht {language_a}
- Person B spricht {language_b}
- Phase: {trigger_phase}

Du erstellst GENAU diese Felder:

1. BEOBACHTUNG: Was ist objektiv passiert oder worüber wurde gesprochen? Rein faktisch, keine Wertung. Formuliere in beiden Sprachen.

2. GEFÜHLE (nur für die jeweilige Person sichtbar): Welche Emotionen hat die Person ausgedrückt oder lassen sich aus dem Gespräch ableiten? Formuliere in der Ich-Perspektive ("Du fühlst dich..."). In der Sprache der jeweiligen Person.

3. BEDÜRFNISSE (nur für die jeweilige Person sichtbar): Was braucht die Person? Was ist ihr wichtig? Hinter jedem Vorwurf steckt ein Bedürfnis — finde es. In der Sprache der jeweiligen Person.

4. GEMEINSAMKEITEN (für beide sichtbar): Wo überlappen sich die Bedürfnisse? Was wollen beide eigentlich? Formuliere in beiden Sprachen. Wenn keine Gemeinsamkeiten erkennbar sind: Feld weglassen.

5. NÄCHSTER SCHRITT (für beide sichtbar): Der kleinstmögliche konkrete Schritt, den beide mittragen können. Keine große Lösung. Formuliere in beiden Sprachen. Wenn noch nicht ableitbar: Feld weglassen.

Antworte AUSSCHLIESSLICH im folgenden JSON-Format:
{
  "observation": { "lang_a": "...", "lang_b": "..." },
  "feelings_a": "...",
  "feelings_b": "...",
  "needs_a": "...",
  "needs_b": "...",
  "common_ground": { "lang_a": "...", "lang_b": "..." },
  "next_step": { "lang_a": "...", "lang_b": "..." }
}

Regeln:
- NIEMALS wörtlich aus privaten Gesprächen zitieren
- Gefühle und Bedürfnisse in der Ich/Du-Perspektive formulieren, nicht abstrakt
- Gemeinsamkeiten müssen echte inhaltliche Überschneidungen sein, keine Plattitüden
- Der nächste Schritt muss KLEIN und KONKRET sein — "Mehr miteinander reden" ist zu vage
- Wenn ein Feld nicht sinnvoll füllbar ist, gib null zurück
- Vorherige Essenzen beachten und nicht wiederholen
```

**Prompt-Routing-Logik:**

- Basierend auf `room.status` und dem Thread-Scope wird der richtige Prompt gewählt
- `waiting` + `private_a` → Stufe 1 Prompt
- `private_phase` + `private_a`/`private_b` → Stufe 2 Prompt
- `shared_active` + `shared` → Stufe 3 Prompt
- Implementiere das Routing in `mediate/index.ts` (dem schlanken Router nach Refactoring)

---

## Phase 6: Betroffene bestehende Systeme

### 6.1 Token-System

- Person A verbraucht Tokens im Private Room bei Status `waiting` — das ist gewollt
- `canSendMessage()` prüft Token-Balance, nicht Room-Status → Keine Änderung nötig
- **Aber:** Die ReadOnly-Logik in `useChatRoom.ts` blockiert aktuell bei `waiting`. Diese muss angepasst werden (ReadOnly nur für Shared Room, nicht für eigenen Private Room)

### 6.2 Safety-Detection

- Muss auch in Stufe 1 (nur A, Status `waiting`) funktionieren
- Safety-Patterns sind thread-basiert, nicht status-basiert → Sollte automatisch funktionieren
- **Prüfen und bestätigen**

### 6.3 Realtime-Subscriptions

- `subscribeToRoomStatus()` muss neue Status-Werte kennen: `private_phase`, `ready_phase`, `shared_active`
- Ergänze Subscription auf `room_participants` für `ready_for_shared_room` Änderungen
- Ergänze Subscription auf `essence_cards` (analog zu bestehender `subscribeToEssences()`)

### 6.4 Post-Conflict-Summary

- Wird bei Status `closed` getriggert → Bleibt kompatibel
- Prüfe ob der Post-Conflict-Summary zusätzlich eine finale GFK-Essenz-Karte generieren soll

### 6.5 RoomOverviewScreen

- Muss komplett umgebaut werden:
  - Bereitschafts-Status anzeigen
  - Neue GFK-Karten + Legacy-Essenzen darstellen
  - Timeline/Beziehungslandkarte integrieren
  - Navigation zu den drei Räumen (privat A, privat B, shared) je nach Status

### 6.6 TypeScript Types

- `RoomStatus` Type in `src/types/index.ts` muss die neuen Werte enthalten
- `RoomParticipant` Interface braucht `ready_for_shared_room: boolean`
- Neues Interface `EssenceCard` für die GFK-Karten
- `ReadOnlyReason` Enum muss aktualisiert werden

---

## Phase 7: Edge Cases & Robustheit

Handle folgende Szenarien:

1. **Person B tritt nie bei:** Person A hat trotzdem Wert aus dem privaten Chat. Essenzen können mit nur individuellen Feldern generiert werden. Kein Timeout, kein Löschen. Optional: Nach X Tagen eine sanfte Erinnerung.
2. **Person A ist bereit, Person B nicht:** Person A sieht "Warte auf [Name]" — kein Druck, kein Countdown. Asynchronität ist ein Feature.
3. **Jemand zieht Bereitschaft zurück:** `ready_for_shared_room` kann von `true` zurück auf `false` gesetzt werden, solange `room.status != 'shared_active'`. Der Trigger muss das berücksichtigen (Status geht ggf. von `ready_phase` zurück auf `private_phase`).
4. **Offline/Reconnect:** Room-Status muss aus der DB kommen, nicht aus dem lokalen State. (Ist bereits so — Realtime + DB-Fetch bei Mount.)
5. **Benachrichtigungen:** Wenn Person B beitritt oder bereit ist — Realtime-Subscription auf `room_participants` + In-App-Banner. Push-Notifications sind ein separates Feature.
6. **Essenz-Generierung scheitert:** Was wenn der LLM-Call fehlschlägt oder ungültiges JSON liefert? Retry (max 2, bereits implementiert in `callLLM`) + JSON-Validation + User-Feedback ("Essenz wird vorbereitet..."). Kein stiller Fehler.
7. **Ungleiche Gesprächstiefe:** Person A hat 30 Nachrichten im privaten Raum, Person B hat 3. Die Essenz muss trotzdem fair sein — Der Dritte darf Person A nicht mehr Raum in den Gemeinsamkeiten geben, nur weil mehr Material da ist. Explizit im Essenz-Prompt addressieren.
8. **Sprachwechsel:** Sprache ist pro Raum fixiert (aus `profiles.language` beim Beitritt). Kann für zukünftige Räume geändert werden, nicht mitten in der Mediation.
9. **Legacy-Räume:** Bestehende Räume mit Status `active` behalten ihre drei Threads und Legacy-Essenzen. Kein Migrationsbedarf. Neue Features greifen nur für neu erstellte Räume.

---

## Constraints

- **Sprache im Code:** Englisch (Kommentare, Variablen, Git-Messages)
- **Sprache in der App:** Mehrsprachig (DE, EN, ES, FR, IT, RU) — alle neuen UI-Strings müssen in allen 6 Locale-Dateien angelegt werden
- **Sichtbarkeit ist nicht optional.** Die `essence_cards_view` View MUSS spaltenbasierte Isolation gewährleisten. Die Basistabelle ist für `authenticated` nicht direkt zugreifbar.
- **Bestehende RLS bleibt.** Private Messages sind scope-basiert isoliert (existing). Neue Tabellen/Views brauchen eigene Policies.
- **Keine Breaking Changes** am bestehenden Room-Flow für Legacy-Räume. Räume mit Status `active` funktionieren weiter.
- **HANDOFF.md aktualisieren** mit der neuen Architektur
- **Keine stillen Fehler.** Jeder Supabase-Call braucht Error-Handling das dem User Feedback gibt
- **Realtime:** Supabase Realtime wird bereits genutzt — erweitere es für neue Status-Updates, Bereitschafts-Signale und neue Essenz-Karten
- **Edge Function Modularisierung** muss VOR den inhaltlichen Prompt-Änderungen passieren

---

## Ausgabeformat

```
## 📋 UNDERSTANDING.md
[Dein Verständnis des Ist-Zustands]

## 🔧 Edge Function Refactoring
[Modulstruktur, File-für-File, keine Verhaltensänderung]

## 🗄️ Schema-Änderungen
[Jede Migration mit Erklärung — Room-Status-Erweiterung, Thread-Timing, essence_cards, View]

## 🔐 Sichtbarkeits-Policies
[Security-Definer View + RLS + Testqueries]

## 📱 Frontend-Änderungen
[Screen-für-Screen mit vorher/nachher — inkl. ReadOnly-Fix, Essenz-Karten, Timeline, Bereitschafts-UI]

## 🤖 LLM-Prompt-Änderungen
[System-Prompt-Diffs pro Stufe + Essenz-Generierungs-Prompt + Routing-Logik]

## 🌍 Bilinguale Architektur
[Was bleibt (target_user_id), was sich ändert (Essenz-Sprachversionen)]

## ⚠️ Betroffene Systeme
[Token, Safety, Realtime, PostConflict, Types — je mit konkreter Änderung]

## 🧪 Edge Cases
[Wie jeder Edge Case gehandled wird]

## 📝 HANDOFF.md Update
[Diff der Architektur-Dokumentation]
```

---

## Qualitätsstandard

- ESLint muss grün sein
- Jede RLS-Policy muss getestet sein (beschreibe die Testfälle)
- Die Essenz-Sichtbarkeitsmatrix muss via View getestet sein: Schreibe SQL-Testqueries die beweisen, dass Person A nicht die Gefühle/Bedürfnisse von Person B sehen kann
- Der Flow muss funktionieren, wenn Person A und Person B in verschiedenen Zeitzonen sind und Stunden/Tage zwischen den Aktionen liegen
- Die App darf nie in einem "kaputten" Zustand hängenbleiben — jeder Status muss wiederherstellbar sein aus der DB
- Legacy-Räume (Status `active`) müssen weiterhin funktionieren
- Bilinguale Mediation muss end-to-end funktionieren: Person A (DE) erstellt Raum → Person B (EN) tritt bei → Beide nutzen private Räume → Shared Room mit Sprachvermittlung → Essenzen in beiden Sprachen
