# Der Dritte — State-Machine-Modell

**Stand:** März 2026 | **Auflage:** 1.0

Dokumentation der Zustandsautomaten im Mediations-Backend. Dieses Modell bildet die Kernlogik der Edge Function und der Supabase-Datenbank ab.

---

## 1. Room-Lifecycle State-Machine

Der Room durchläuft fünf Hauptphasen, von der Erstellung bis zur Beendigung.

### Zustandsdiagramm

```mermaid
stateDiagram-v2
    [*] --> waiting: room_created

    waiting --> private_phase: person_b_joins

    private_phase --> ready_phase: readiness_signal (A + B)
    ready_phase --> private_phase: readiness_retract (A or B)

    ready_phase --> shared_active: activate_shared_room

    private_phase --> paused: pause_room
    ready_phase --> paused: pause_room
    shared_active --> paused: pause_room

    paused --> private_phase: resume_room
    paused --> ready_phase: resume_room
    paused --> shared_active: resume_room

    private_phase --> closed: close_room
    ready_phase --> closed: close_room
    shared_active --> closed: close_room
    paused --> closed: close_room

    any_state --> terminated_safety: safety_escalation (hotline_referral)

    closed --> [*]
    terminated_safety --> [*]

    note right of waiting
        Person A hat Raum erstellt.
        Einladungscode sichtbar.
        Person A kann bereits chatten.
    end note

    note right of private_phase
        Person B beigetreten.
        Beide arbeiten in privaten
        Threads (private_a, private_b).
        Bereitschafts-Buttons sichtbar.
    end note

    note right of ready_phase
        Beide signalisieren Bereitschaft.
        Shared Room öffnet sich
        (activate_shared_room → shared_active).
    end note

    note right of shared_active
        Shared Thread aktiv.
        Mediator moderiert beide.
        Barrier-Gate aktiv.
        Exit-Gate überwacht Stagnation.
    end note
```

### Beschreibung der Zustände

| Status              | Bedeutung                                     | Erlaubte Aktionen                               |
| ------------------- | --------------------------------------------- | ----------------------------------------------- |
| `waiting`           | A hat Raum erstellt, B noch nicht beigetreten | Chat in private_a, Code-Display                 |
| `private_phase`     | B beigetreten, beide arbeiten privat          | Chat in private_a/b, Readiness-Toggle           |
| `ready_phase`       | Beide ready, vor Aktivierung shared           | Chat in private_a/b, Readiness-Toggle, Activate |
| `shared_active`     | Shared Room aktiv, Mediation läuft            | Chat in shared, Barrier-Gate, Exit-Gate         |
| `paused`            | Raum manuell pausiert                         | Read-Only, Resume-Button                        |
| `closed`            | Mediation beendet, Post-Conflict-Summary      | Read-Only, Archiv                               |
| `terminated_safety` | Sicherheits-Eskalation                        | Read-Only, Blockiert weitere Nachrichten        |

### Thread-Erstellungszeitpunkte

Thread-Erstellung ist KRITISCH für die Architektur. Das alte System erstellte alle drei gleichzeitig bei Raumaktivierung. Das neue System staffelt:

| Thread      | Wann erstellt              | Wie                                 | Scope       |
| ----------- | -------------------------- | ----------------------------------- | ----------- |
| `private_a` | Room-Erstellung (Person A) | Trigger `on_room_created_private_a` | `private_a` |
| `private_b` | Person B tritt bei         | Teil `join_room_by_code()` RPC      | `private_b` |
| `shared`    | Status → `shared_active`   | Trigger `on_room_shared_active`     | `shared`    |

**Handoff-Code:** `docs/architecture/handoff.md`, Abschnitt "Thread Lifecycle"

---

## 2. Message-Processing Pipeline

Der Nachrichtenfluss von der App zur Mediator-Antwort bis zur Persistierung ist sequenziell und schichtweise.

```mermaid
sequenceDiagram
    participant User
    participant App as App / UI
    participant EdgeFn as Edge Function<br/>(index.ts)
    participant Middleware as Auth<br/>Middleware
    participant Router as Routing<br/>(selectMediationMode)
    participant Safety as Safety<br/>Check
    participant Barrier as Barrier<br/>Gate
    participant TurnLock as Mediator<br/>Turn Lock
    participant LLM as LLM<br/>Call
    participant Persist as Message<br/>Persistence
    participant Realtime as Realtime<br/>Broadcast

    User->>App: Sends message
    App->>App: Optimistic UI
    App->>EdgeFn: POST /mediate<br/>(room_id, thread_id, scope)

    EdgeFn->>Middleware: authenticateRequest()
    Middleware->>Middleware: JWT decode
    Middleware-->>EdgeFn: authCtx | error

    EdgeFn->>Middleware: validateRequest()
    Middleware-->>EdgeFn: validated params

    EdgeFn->>Safety: checkEscalation()<br/>+ Safety patterns
    Safety-->>EdgeFn: escalation flag

    EdgeFn->>Router: selectMediationMode()<br/>(status, scope)
    Router-->>EdgeFn: mode (PRIVATE_INTAKE, SHARED_BRIDGE)

    alt mode = SHARED_BRIDGE
        EdgeFn->>Barrier: checkSharedBarrier()
        Barrier-->>EdgeFn: shouldWait (both participants spoken?)

        alt shouldWait = true
            EdgeFn->>Persist: persistBarrierAck()
            Persist-->>EdgeFn: ack_message
            EdgeFn-->>App: { barrier_active, message }
        end
    end

    alt mode = SHARED_BRIDGE (continued)
        EdgeFn->>TurnLock: claimMediatorTurn()
        TurnLock-->>EdgeFn: claimed (true/false)

        alt claimed = false
            EdgeFn-->>App: 202 { turn_in_progress }
        end
    end

    EdgeFn->>EdgeFn: buildConversationContext()
    EdgeFn->>EdgeFn: ensureMediationCredit()

    alt bilingual
        EdgeFn->>LLM: runBilingualFlow()
    else monolingual
        EdgeFn->>LLM: runSingleLanguageFlow()
    end

    LLM->>LLM: callLLM()<br/>(system_prompt, messages)
    LLM-->>EdgeFn: mediator_message

    EdgeFn->>Persist: persistSingleMediatorMessage()<br/>or persistBilingualMediatorMessages()
    Persist->>Persist: messages INSERT
    Persist-->>EdgeFn: message_ids

    alt mode = SHARED_BRIDGE
        EdgeFn->>TurnLock: commitMediatorTurn(turnId)
        TurnLock-->>EdgeFn: ✓
    end

    EdgeFn-->>App: { mediator_message, metadata }
    App->>Realtime: Real-time subscription fires
    Realtime-->>User: Message appears
```

### Pipeline-Schritte im Detail

1. **Request-Annahme** (`index.ts` Zeile 25–45)
   - CORS-Check
   - Auth-Header validieren

2. **Middleware** (auth, validation)
   - JWT dekodieren
   - Room/Thread/User validieren
   - Fehler → früh zurückkehren

3. **Routing** (`selectMediationMode`)
   - Room Status + Scope → Mode
   - PRIVATE_INTAKE, PRIVATE_PREPARE_SHARED, SHARED_BRIDGE wählen

4. **Safety-Check** (`handleSafetyIfNeeded`)
   - Escalation-Muster erkannt?
   - Rate-Limiting?
   - → ggf. Hotline-Referral

5. **Barrier-Gate** (Shared nur)
   - Sprechen beide seit letzter Mediator-Antwort?
   - Wenn nein → Bestätigung nur, keine LLM-Antwort

6. **Mediator Turn Lock** (Shared nur)
   - Atomic claim in `mediator_turns` Tabelle
   - Unique constraint verhindert doppelte LLM-Aufrufe
   - 23505 error → return 202 (turn_in_progress)

7. **Conversation Context** (`buildConversationContext`)
   - Thread-Historie laden
   - Essence-Kontext einfügen
   - Memory-Kontext (R6) laden

8. **Credit-Check** (`ensureMediationCredit`)
   - Token-Bilanz prüfen
   - Ggf. RefreshFlow starten

9. **LLM-Aufruf** (single/bilingual flow)
   - System Prompt konstruieren
   - Messages in Konversations-Format
   - callLLM() mit retry-Logik
   - Forbidden-Output-Regeln prüfen

10. **Message-Persistierung** (`persistSingleMediatorMessage` oder `persistBilingualMediatorMessages`)
    - INSERT in `messages` Tabelle
    - metadata (phase, mode, bilingual flags)
    - Realtime-Trigger fires

11. **Turn-Commit** (Shared nur)
    - mediator_turns.status → 'committed'
    - Nächster Request kann nun Barrier-Check bestehen

12. **Response** → Frontend Realtime → UI Update

**Quellcode-Referenzen:**

- `index.ts` Zeile 289–309 (Barrier + Turn Lock)
- `mediation-flow.ts` Zeile 92–150 (enforceOutputRules)
- `mediator-turn-lock.ts` (claim/commit/fail)

---

## 3. Essenz-Generierungs-Lifecycle

Essenzen werden in drei Phasen generiert: **nach privat**, **nach shared**, **manuell**.

```mermaid
stateDiagram-v2
    [*] --> pending: trigger_essence_generation\n(after_private | after_shared | manual)

    pending --> llm_call: buildGfkEssencePrompt()
    llm_call --> parsing: parseEssenceJSON()

    parsing --> validation: validateAllFields()
    validation --> failed: validation_error
    failed --> retry: callLLM retry
    retry --> llm_call

    validation --> generated: insertEssenceCard()
    generated --> visible: UI renders\n(essence_cards_view)
    visible --> [*]

    note right of pending
        Trigger-Phase wird gespeichert:
        - 'after_private' nach private-Phase
        - 'after_shared' nach shared-Phase
        - 'manual' bei User-Klick
    end note

    note right of llm_call
        buildGfkEssencePrompt() erstellt
        Prompt mit GFK-Struktur:
        - Observation
        - Feelings (A/B)
        - Needs (A/B)
        - Common Ground
        - Next Step
    end note

    note right of generated
        INSERT essence_cards:
        - room_id, trigger_phase
        - observation_*_lang
        - feelings_person_a/b
        - needs_person_a/b
        - common_ground_*_lang
        - next_step_*_lang
    end note
```

### Auslösezeiten

**After Private** (trigger_phase = 'after_private'):

- Nach private-Phase, vor shared room opening
- Edge Function signalisiert via `triggerGfkEssenceGeneration()`
- Essence extrahiert aus `private_a` + `private_b` Threads
- Persons-spezifisch (A sieht ihre Essenz, B sieht ihre Essenz)

**After Shared** (trigger_phase = 'after_shared'):

- Nach shared-Phase, vor Room close
- Könnte auto-trigger sein oder manuell
- Extrahiert aus `shared` Thread
- Beide sehen denselben Inhalt (in ihrer Sprache)

**Manual** (trigger_phase = 'manual'):

- User klickt "Essenz generieren" Button
- Edge-Function Action: `action: 'generate_essence'`
- Kann in any phase aufgerufen werden
- Re-generiert Essenz mit aktuellem Thread-Kontext

### Essence-Card Struktur

```sql
essence_cards (
  id UUID PRIMARY KEY,
  room_id UUID,
  trigger_phase TEXT,  -- 'after_private' | 'after_shared' | 'manual'

  -- 1. BEOBACHTUNG (gemeinsam)
  observation_person_a_lang TEXT,   -- In Sprache von A
  observation_person_b_lang TEXT,   -- In Sprache von B

  -- 2. GEFÜHLE (privat)
  feelings_person_a TEXT,   -- Nur A sichtbar
  feelings_person_b TEXT,   -- Nur B sichtbar

  -- 3. BEDÜRFNISSE (privat)
  needs_person_a TEXT,      -- Nur A sichtbar
  needs_person_b TEXT,      -- Nur B sichtbar

  -- 4. GEMEINSAMKEITEN (gemeinsam)
  common_ground_person_a_lang TEXT,  -- In Sprache von A
  common_ground_person_b_lang TEXT,  -- In Sprache von B

  -- 5. NÄCHSTER SCHRITT (gemeinsam)
  next_step_person_a_lang TEXT,      -- In Sprache von A
  next_step_person_b_lang TEXT       -- In Sprache von B
)
```

### RLS / Visibility

Neue View: `essence_cards_view` mit Security Definer:

- **Observation, Common Ground, Next Step:** Beide sehen
- **Feelings, Needs:** Nur eigene sichtbar (via `is_person_a(room_id)` Helper)

**Quellcode-Referenzen:**

- `essence-generator.ts` Zeile 1–100 (Generierungs-Logik)
- `prompts/essence.ts` → `buildGfkEssencePrompt()`
- `three-stage-rooms-spec.md` Zeile 237–299 (Schema)

---

## 4. Readiness-Gate State-Machine

Das Bereitschafts-Signal orchestriert den Übergang von privat zu shared.

```mermaid
stateDiagram-v2
    [*] --> waiting_readiness: room_status = private_phase\nno readiness set

    waiting_readiness --> person_a_ready: person_a toggles ready=true
    waiting_readiness --> person_b_ready: person_b toggles ready=true

    person_a_ready --> waiting_person_b: person_a waits
    person_b_ready --> waiting_person_a: person_b waits

    waiting_person_a --> both_ready: person_a toggles ready=true\n(both now true)
    waiting_person_b --> both_ready: person_b toggles ready=true\n(both now true)

    person_a_ready --> person_a_only: person_b retracts\n(ready=false)
    person_b_ready --> person_b_only: person_a retracts\n(ready=false)

    person_a_only --> waiting_readiness: person_a retracts
    person_b_only --> waiting_readiness: person_b retracts

    both_ready --> shared_activation: Frontend calls\nactivate_shared_room()
    shared_activation --> [*]

    note right of person_a_ready
        Readiness in room_participants:
        person_a.ready_for_shared_room = true
        person_b.ready_for_shared_room = false
    end note

    note right of both_ready
        DB Trigger:
        check_shared_room_readiness()
        prüft beide ready?
        → Status = 'ready_phase'
    end note

    note right of shared_activation
        Frontend RPC:
        activate_shared_room(room_id)
        → Backend setzt status='shared_active'
        → Thread 'shared' erstellt
        → Shared mediator greeting
    end note
```

### Implementierungsdetails

**Table Update:**

```sql
ALTER TABLE room_participants
ADD COLUMN ready_for_shared_room BOOLEAN DEFAULT false;
```

**DB Trigger (check_shared_room_readiness):**

```sql
CREATE OR REPLACE FUNCTION check_shared_room_readiness()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.ready_for_shared_room = true THEN
    -- Sind BEIDE ready?
    IF (SELECT COUNT(*) FROM room_participants
        WHERE room_id = NEW.room_id
        AND ready_for_shared_room = true) = 2
    THEN
      -- Ja: Status → ready_phase
      UPDATE rooms SET status = 'ready_phase'
      WHERE id = NEW.room_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

**Frontend Readiness Logic:**

1. User sieht Button "Bereit für gemeinsames Gespräch" in private_a/b
2. Klick → RPC `update_readiness(room_id, true)`
3. DB Trigger prüft: Sind beide ready?
4. Status → `ready_phase`
5. Frontend zeigt "Aktiviere gemeinsamen Raum" Button
6. Klick → `activate_shared_room()` RPC
7. Backend setzt status → `shared_active`, erstellt `shared` thread
8. UI navigiert zu Shared Room

**Quellcode-Referenzen:**

- `handoff.md` Zeile 28–37 (Status-Übergänge)
- `three-stage-rooms-spec.md` Zeile 165–193 (Bereitschafts-Flag + Trigger)

---

## 5. Shared-Exit-Gate State-Machine

Das Exit-Gate überwacht Stagnation und Eskalation im Shared Room und steuert drei Grade der Intervention.

```mermaid
stateDiagram-v2
    [*] --> continue: shared_active\nfresh conversation

    continue --> soft_impulse: shared_turn_count ≥ softImpulse\n& !hasConcreteStep
    continue --> escalation_loop: recentEscalationHits ≥ config.escalationExit

    soft_impulse --> soft_impulse: Mediator benennt Muster\n("mir fällt auf, wir sind am\nselben Punkt")
    soft_impulse --> pause_offer: shared_turn_count ≥ pauseOffer\n& !hasConcreteStep

    pause_offer --> pause_offer: Mediator bietet Pause an\n("ihr dreht euch im Kreis")
    pause_offer --> exit: shared_turn_count ≥ exitTrigger\n& !hasConcreteStep

    escalation_loop --> exit: Safety-Eskalation erkannt

    exit --> referral: intensity_level = 'high'\nor escalation detected
    exit --> session_close: Stagnation detected

    referral --> [*]
    session_close --> [*]

    note right of soft_impulse
        STUFE 1: Sanfter Impuls
        - Mediator benannt Beobachtung
        - Keine erzwungene Aktion
        - Frame-dependent: A=5, B=3, C=7 Turns
    end note

    note right of pause_offer
        STUFE 2: Pause-Angebot
        - Mediator bietet Pause an
        - "Soll ich zusammenfassen?"
        - Frame-dependent: A=7, B=5, C=9 Turns
    end note

    note right of exit
        STUFE 3: Exit/Referral
        - Session ends
        - Post-Conflict-Summary
        - Frame-dependent: A=9, B=7, C=11 Turns
    end note
```

### Frame-Dependent Thresholds

Conflict Frames beeinflussen Exit-Gate-Schwellen:

| Frame | Name                   | softImpulse | pauseOffer | exitTrigger | escalationExit |
| ----- | ---------------------- | ----------- | ---------- | ----------- | -------------- |
| A     | Koordination (daily)   | 5           | 7          | 9           | 3              |
| B     | Asymmetrie (safety)    | 3           | 5          | 7           | 2              |
| C     | Intimität (truth/sep.) | 7           | 9          | 11          | 3              |

**Beispiel Frame A** (Koordinations-Konflikt wie "Wer macht die Hausarbeit?"):

- Turns 5–6: Sanfter Impuls (Mediator: "Ihr seid gerade im selben Punkt")
- Turns 7–8: Pause-Angebot (Mediator: "Sollen wir eine Pause machen?")
- Turn 9+: Exit/Referral (Session beendet)

**Beispiel Frame B** (Asymmetrie wie "Machtungleichgewicht"):

- Turns 3–4: Sanfter Impuls (früher, weil asymmetrisch ist heikler)
- Turns 5–6: Pause-Angebot
- Turn 7+: Exit/Referral

### Prompt Overrides

Bei Eintritt in soft_impulse/pause_offer werden Prompt-Übersteuerungen injiziert:

```typescript
const SOFT_IMPULSE_DE = `
Zusatz-Anweisung (System): Das Gespräch läuft seit einer Weile
ohne konkreten nächsten Schritt.
Benenne das als Beobachtung: "Mir fällt auf, dass wir schon eine
Weile am selben Punkt sind. Sollen wir schauen, was dahinter liegt
— oder braucht ihr etwas anderes?"
Diese Anweisung nicht wörtlich wiedergeben. Sinngemäß in deinen
Stil einbauen.
`;
```

**Quellcode-Referenzen:**

- `shared-exit-gate.ts` Zeile 18–158 (evaluateSharedExit)
- `shared-exit-gate.ts` Zeile 37–65 (Prompt Overrides)

---

## 6. Race-Condition-Analyse

### Race 1: Simultane Readiness-Signalisierung

**Szenario:**

- Beide Personen klicken "Bereit" gleichzeitig
- Zwei `update_readiness(true)` RPCs laufen parallel
- Beide Trigger `check_shared_room_readiness()` prüfen und updaten Status

**Lösung:**

- DB Trigger mit UNIQUE Constraint auf (room_id, ready_for_shared_room) schützt nicht (column-based unique zu simpel)
- Stattdessen: **Trigger nutzt SERIALIZABLE oder explizites Locking** auf room_id Zeile
- Postgres ACID garantiert, dass nur EINE Transaction zuerst Status updates
- Zweite UPDATE sieht bereits status='ready_phase', no-op

**Code-Muster:**

```sql
BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;
-- Update ready_for_shared_room
-- Check-und-Update status in gleicher Transaction
-- Serializable verhindert Phantom-Reads
COMMIT;
```

### Race 2: Simultane Barrier + Turn Lock in Shared Room

**Szenario:**

- Beide Participants senden Nachricht nach "beide haben gesprochen"
- Request A und B laufen parallel durch:
  1. ✓ Barrier-Check (shouldWait=false)
  2. ✓ Turn-Lock claim (nur A gewinnt)

**Lösung:**

- **Mediator Turn Lock** (`mediator_turns` Tabelle)
- Unique Constraint auf (thread_id, turn_epoch)
- Nur erste INSERT succeeds
- Zweite INSERT fällt mit 23505 error
- Return 202 (turn_in_progress)
- Frontend zeigt "Mediator antwortet..."

**Quellcode:**

```typescript
// mediator-turn-lock.ts Zeile 45–79
export async function claimMediatorTurn(adminClient, roomId, threadId) {
  const turnEpoch = await getNextTurnEpoch(adminClient, threadId);

  const { data: claim, error: claimError } = await adminClient
    .from('mediator_turns')
    .insert({ room_id: roomId, thread_id: threadId, turn_epoch: turnEpoch, status: 'pending' })
    .select('id')
    .single();

  if (claimError?.code === '23505') {
    // Unique violation — another request won
    return { claimed: false, turnEpoch };
  }

  return { claimed: true, turnId: claim.id, turnEpoch };
}
```

### Race 3: Reconnect während Shared Room aktiv

**Szenario:**

- Verbindung bricht während shared_active
- User reconnectet
- Frontend re-syncs thread
- Duplizierte Nachrichten möglich?

**Lösung:**

- **Supabase Realtime** nutzt Channel-Subscriptions mit Status-Tracking
- Messages haben eindeutige UUIDs (client_id + server timestamp)
- Frontend deduped via Optimistic Update + Realtime Response Matching
- Wenn `message_id` bereits in Local State → Ignore

**Code-Muster:**

```typescript
// Frontend (React Native)
const [messages, setMessages] = useState([]);

// Optimistic: add with temp ID
const tempId = generateTempId();
setMessages([...messages, { id: tempId, content, pending: true }]);

// Edge Function returns actual ID
// Realtime subscription delivers same message with server ID
// Match: wenn server ID == client ID → no-op, nur state updaten
```

### Race 4: Mehrere Nachrichten vor LLM antwortet

**Szenario:**

- User A sendet 3 Nachrichten schnell hintereinander
- Jede triggert Edge Function
- LLM-Aufruf ist langsam (z.B. 5 Sekunden)

**Lösung:**

- **Turn Lock + Barrier Gate kombination**
- Request 1: Barrier.shouldWait=false, Turn.claimed=true → LLM aufgerufen
- Request 2: Barrier.shouldWait=true → persistBarrierAck(), return 200 (nur Ack)
- Request 3: Barrier.shouldWait=true → persistBarrierAck(), return 200
- Nachdem LLM antwortet (Request 1 committed): Barrier Reset
- Request 4+ : Barrier.shouldWait=false (weil LLM geantwortet), neuer Turn möglich

**Sequence:**

```
t=0s:   A spricht (Message 1)
        → Request 1: Barrier.wait=false, Turn.claimed=true, LLM START
t=0.1s: A spricht (Message 2)
        → Request 2: Barrier.wait=true, persistBarrierAck(), return 200
t=0.2s: A spricht (Message 3)
        → Request 3: Barrier.wait=true, persistBarrierAck(), return 200
t=5s:   LLM antwortet (Request 1 committed)
        → shared_turn_count +1
        → Barrier Reset (cutoff=Request1_response_time)
t=5.1s: Request 2/3 retry oder neuer User B message
        → Barrier.wait=false (B hat noch nicht seit t=5s gesprochen)
```

**Quellcode-Referenzen:**

- `index.ts` Zeile 262–286 (Barrier Gate)
- `index.ts` Zeile 289–309 (Turn Lock)
- `shared-barrier.ts` (checkSharedBarrier Logic)

---

## Zusammenfassung: Gate-Hierarchy

Die Gating-Struktur ist streng hierarchisch:

```
Request Validation (Auth, Middleware)
  ↓
Safety Check (Escalation Patterns)
  ↓
Routing (selectMediationMode)
  ↓
[Shared Branch]
  ├→ Process Contract Gate (R4)
  ├→ Shared Barrier Gate (chk both speakers)
  ├→ Mediator Turn Lock (atomic claim)
  ├→ Context Loading + Credit Check
  ├→ LLM Call (with Exit Gate monitoring)
  └→ Persistence + Turn Commit

[Private Branch]
  ├→ Conversation Context
  ├→ Credit Check
  ├→ LLM Call
  └→ Persistence
```

Jedes Gate ist unabhängig und kann fehlschlagen:

- **Barrier fehl** → 200 Ack (kein LLM)
- **Turn-Lock fehl** → 202 turn_in_progress (kein LLM)
- **Safety fehl** → 403 oder Referral-Nachricht
- **Credit fehl** → 402 oder Refresh-Flow

**Dokument-Referenzen:**

- `handoff.md` — Überblick, Thread Lifecycle
- `three-stage-rooms-spec.md` — Detaillierte Specs, Schema
- `index.ts` — Implementierung der Gating-Logik
- `shared-barrier.ts`, `mediator-turn-lock.ts` — Gate-Implementierungen
- `shared-exit-gate.ts` — Stagnations-Überwachung
