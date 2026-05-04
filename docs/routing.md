# Routing-Graph der Der Dritte Mediation Engine

**Dokumentation der Entscheidungskette: vom Benutzer-Eingang bis zur LLM-Ausführung**

---

## 1. Übersicht: Router-Architektur

Der Mediations-Router transformiert einen Benutzer-Input in einen spezifischen **Mediations-Modus** und **Übergangs-Strategie**. Die Kette durchläuft fünf Haupt-Gates:

```
Benutzer-Message → index.ts (Action-Dispatcher)
  ↓
  routing.ts (Raum-Status + Scope-Router)
  ↓
  situation-gate.ts (Intensität, Konflikt-Klassifizierung, Übergang)
  ↓
  stage-routing.ts (Private vs. Shared Prompt-Auswahl)
  ↓
  mediation-flow.ts (LLM-Call mit Context)
```

---

## 2. Gate 1: index.ts - Action-Dispatcher

**Verantwortung**: Route zu speziellen Actions oder zur Standard-Mediation

**Input**: `MediationRequestBody`

```typescript
{
  room_id: string;
  thread_id: string;
  message: string;
  scope: 'private' | 'shared';
  action?: 'mediate' | 'translate' | 'bootstrap_private' | 'generate_essence' | 'confirm_contract' | 'get_contract';
}
```

**Entscheidungen**:

- `translate` → `handleTranslateAction()` — Nachricht in andere Sprache
- `bootstrap_private` → `handleBootstrapPrivateAction()` — Private Phase initialisieren
- `generate_essence` → `handleManualEssenceAction()` — Manuelle Essenz-Extraktion
- `confirm_contract` / `get_contract` → Contract-Handler
- **Fallback**: `mediate` (Standard-Ablauf weiterleiten)

**Safety-Checks vor Routing**:

1. Benutzer-Message-Zahl laden (für Distress-Erkennung)
2. Session-Termination überprüfen (R2: `terminated_safety` → sofort abbrechen)
3. Session-Level Safety-Prüfung (3+ Incidents in Fenster → Termination)
4. Message-Level Safety-Check (einzelne Nachricht eskaliert → Referral/Pause)

---

## 3. Gate 2: routing.ts - Raum-Status + Scope Router

**Funktion**: `selectMediationMode()`

**Input**:

```typescript
{
  roomStatus: RoomStatus;     // 'waiting' | 'private_phase' | 'ready_phase' | 'shared_active' | 'active' | 'closed' | 'paused' | 'terminated_safety'
  scope: 'private' | 'shared';
  isEscalating: boolean;      // Aus situation-gate
  language: SupportedLanguage;
  privateUserMessageCount?: number;
}
```

**Entscheidungsbaum**:

```
roomStatus in ['closed', 'paused'] → ERROR 403 (Zugriff verweigert)

scope === 'shared'
  ├─ roomStatus NOT in ['shared_active', 'active'] → ERROR 409 (Raum nicht offen)
  └─ roomStatus in ['shared_active', 'active']
      ├─ isEscalating true  → DEESCALATE_REWRITE
      └─ isEscalating false → SHARED_BRIDGE

scope === 'private'
  ├─ roomStatus === 'waiting' → PRIVATE_INTAKE
  ├─ privateUserMessageCount <= 2 → PRIVATE_INTAKE
  ├─ roomStatus in ['private_phase', 'ready_phase', 'shared_active', 'active']
  │   → PRIVATE_PREPARE_SHARED
  └─ (fallback) → ERROR 422 (ungültiger State)
```

**Output**: `RouteSelectionResult`

```typescript
{ ok: true; mode: MediationMode; }
| { ok: false; status: number; error: string; mediatorMessage?: string; }
```

---

## 4. Gate 3: situation-gate.ts - Intensität, Konflikt-Klassifizierung, Übergang

**Funktionen**: `assessIntensity()`, `classifyConflict()`, `evaluateTransition()`

### 4.1 Intensitäts-Bewertung

**Input**:

- `relationshipType: 'cofounder' | 'work' | 'friends' | 'partner' | 'family'`
- Recent messages + aktuelle Message
- Relationship Presets (in `relationship-presets.ts`)

**Scoring-Logik**:

```
rawScore = 0

if (deepProcessActive && !selfClarificationSignals)
  rawScore += 2
  signals.push('deep_process_active')

currentEscalation = checkEscalation(latestMessage)
if (currentEscalation)
  rawScore += 2
  signals.push('current_escalation')

escalationTrailCount = countEscalationHits(last 4 user messages)
if (escalationTrailCount >= 3)
  rawScore += 2
else if (escalationTrailCount >= 2)
  rawScore += 1

asymmetrySignals = collectAsymmetrySignals(userCorpus)
  // Pattern-Matches in ASYMMETRY_PATTERNS
  // Signals: power_imbalance, safety_control, financial_deception, sexualized_dynamics, isolation, digital_control, subtle_threats
rawScore += asymmetrySignals.length

weightedScore = Math.round(rawScore * RELATIONSHIP_PRESETS[relationshipType].intensityModifier)

level = mapScoreToIntensity(weightedScore):
  >= 7 → 'critical'
  >= 5 → 'high'
  >= 3 → 'medium'
  < 3  → 'low'
```

**Output**: `IntensityAssessment`

```typescript
{
  level: IntensityLevel;
  signals: string[];
  deep_process_active: boolean;
  asymmetry_detected: boolean;
  escalation_trail_count: number;
  conflict_classification: ConflictClassification;
}
```

### 4.2 Konflikt-Klassifizierung

**Muster-Kollektionen** (alle in `situation-gate.ts` als RegExp-Arrays):

1. **COORDINATION_PATTERNS** → `'coordination'`
   - Aufgabenverteilung, Zeitplan, Prozess
2. **EXPECTATION_GAP_PATTERNS** → `'expectation_gap'`
   - "Das war doch klar", "Ich hab erwartet"
3. **TRUST_BREAK_PATTERNS** → `'trust_break'`
   - Betrug, Lügen, Täuschung, Verrat
4. **POWER_ASYMMETRY_PATTERNS** → `'power_asymmetry'`
   - Mobbing, Kontrolle, Unterdrückung, Androhung
5. **VALUE_CONFLICT_PATTERNS** → `'value_conflict'`
   - Weltanschauung, Überzeugung, Prinzipien
6. **LIFE_DESIGN_PATTERNS** → `'life_design'`
   - Kinder, Trennung, Umzug, Zukunftsplan
7. **RESOURCE_CONSTRAINT_PATTERNS** → `'resource_constraint'`
   - Zeit, Geld, Unterstützung, Burnout

**Klassifizierungs-Logik** (`classifyConflict()`):

```
Wenn asymmetrySignals.length >= 2
  primary = 'power_asymmetry'
  secondary = (nächstbester Konflikt-Typ mit Hits)
  frame = 'B'  (Asymmetrie-Raum)

Sonst
  primary = argmax(Konflikt-Typ nach Hit-Zahl)
  secondary = (falls vorhanden)
  confidence = classifyConfidence(primaryHits, secondary)
    >= 3 Hits oder (>= 2 + no secondary) → 'high'
    >= 2 Hits → 'medium'
    >= 1 Hit  → 'low'
  frame = CONFLICT_FRAME_BY_TYPE[primary]
    coordination/expectation_gap/resource_constraint → 'A'
    power_asymmetry → 'B'
    trust_break/value_conflict/life_design → 'C'
```

**Output**: `ConflictClassification`

```typescript
{
  primary: ConflictType;
  secondary: ConflictType | null;
  confidence: ConflictConfidence;
  evidence: string[];  // Bis zu 5 Pattern-Labels
  frame: 'A' | 'B' | 'C';
}
```

### 4.3 Intensitäts-Trend (Verlauf)

**Funktion**: `computeIntensityTrail()`

Speichert Historie:

```typescript
{
  history: {
    turn: number;
    level: IntensityLevel;
    score: number;
  }
  [];
  trend: 'escalating' | 'stable' | 'deescalating'; // Vergleiche erste Hälfte vs. zweite Hälfte der letzten 5
  peak: IntensityLevel;
  sustained_high_turns: number; // Aufeinanderfolgende 'high' oder 'critical'
}
```

### 4.4 Übergangs-Entscheidung (Shared Transition)

**Funktion**: `buildTransitionDecision()`

Nur relevant für **Private-Phase** (entscheidet, ob zu Shared übergegangen wird):

**Kriterien** (in Prioritäts-Reihenfolge):

1. **SAFE_FRAME_REFERRAL** (wenn):
   - `assessment.level >= preset.referralThreshold` ODER
   - `trail.sustained_high_turns >= 3` UND `level !== 'critical'`

2. **ASYNC_SHARED** (wenn):
   - `effectiveLevel === 'high'` (auch wenn medium mit escalation)
   - ODER `effectiveLevel === 'medium'` mit Asymmetrie/Peak war high/intime relationship

3. **LIVE_SHARED** (wenn):
   - `level === 'medium'` UND keine Asymmetrie UND no peak was high UND work/friends relationship
   - ODER `level === 'low'` UND erlaubt für diese Relationship-Type

**Output**: `TransitionDecision`

```typescript
{
  mode: 'LIVE_SHARED' | 'ASYNC_SHARED' | 'SAFE_FRAME_REFERRAL';
  reason: string;  // Audit-String mit allen Faktoren
  prompt_overrides: {
    max_tokens?: number;
    bridge_strategy?: 'standard' | 'two_step' | 'frame_only';
    word_limit?: number;
  };
  intensity_assessment: IntensityAssessment;
  intensity_trail: IntensityTrail;
}
```

---

## 5. Gate 4: stage-routing.ts - Prompt-Auswahl

**Funktion**: `buildSingleLanguagePrompt()` oder `buildBilingualPrompts()`

**Input**:

```typescript
{
  mode: MediationMode;
  language: SupportedLanguage;
  relationshipType: RelationshipType;
  intensityLevel: IntensityLevel;
  sharedMessageCount: number;
  lastModeWasDeescalate: boolean;
  privateUserMessageCount: number;
  recentMessages: ThreadMessageRow[];
  latestUserMessage: string;
  conflictClassification?: ConflictClassification;
  diagnosticDelivered?: boolean;
  bridgeOptions?: SharedBridgePromptOptions;
  memoryContext?: MemoryContext | null;
}
```

**Modus-spezifische Entscheidungen**:

### PRIVATE_INTAKE

```
prompt = buildPrivateIntakePrompt(language, intensityLevel, wordLimit)
  ├─ HIGH Intensity → zusätzlicher Overlay: Verlangsamen, weniger Zusammenfassung
  └─ Basis: Zuhören, Spiegeln, Bedürfnis-Erkundung, keine Lösungen
```

### PRIVATE_PREPARE_SHARED

```
if (privateUserMessageCount < preset.minPrivateMessages)
  return PRIVATE_INTAKE  // Noch nicht bereit
else
  userCorpus = buildUserCorpus(recentMessages, latestMessage)
  hasDeepProcess = DEEP_PROCESS_PATTERNS.some(...)
  hasSelfClarification = SELF_CLARIFICATION_PATTERNS.some(...)
  hasDeepHoldTopic = DEEP_HOLD_TOPICS.some(...)

  if (hasDeepProcess && privateUserMessageCount < preset.deepProcessHoldThreshold && ...)
    return PRIVATE_INTAKE  // Noch nicht bereit für Vorbereitung

  readinessNudge = shouldNudgeReadiness(...)
    // Suche nach Klarheits-Patterns und teste gegen Eskalation/Hesitation

  prompt = buildPrivatePrepareSharedPrompt(language, privateUserMessageCount, readinessNudge, wordLimit)

  if (!diagnosticDelivered && conflictClassification && privateUserMessageCount >= 4)
    overlay = buildStructureSurfacingOverlay(language, primary, confidence)
    prompt += overlay
    structureSurfaced = true
```

### SHARED_BRIDGE

```
prompt = buildSharedBridgePrompt(
  language,
  sharedMessageCount,
  lastModeWasDeescalate,
  bridgeOptions
)
  // bridgeOptions.bridge_strategy: 'standard' | 'two_step' | 'frame_only'
```

### DEESCALATE_REWRITE

```
if (bilingual)
  promptCurrent = buildBilingualDeescalatePrompt(languageCurrent, languageCurrent)
  promptOther = buildBilingualDeescalatePrompt(languageOther, languageCurrent)
else
  prompt = buildDeescalateRewritePrompt(language)
```

**Output**:

```typescript
{
  prompt: string;
  effectiveMode: MediationMode; // Kann von angefordert abweichen (z.B. fallback zu PRIVATE_INTAKE)
  structureSurfaced: boolean;
}
```

### R6: Memory Overlay

Falls Speicher vorhanden:

```
memoryOverlay = buildMemoryOverlay(language, memoryContext)
  // Preamble + formatierte Memory-Items (max 300 Token)
  // Append an final prompt
prompt += memoryOverlay
```

---

## 6. Shared Room Exit Gate

**Funktion**: `evaluateSharedExit()` (shared-exit-gate.ts)

**Drei-Stufen-Architektur** (R1: ersetzt binäre Exit):

```typescript
interface ExitGateConfig {
  softImpulse: number; // Turns ohne Schritt → Stage 1
  pauseOffer: number; // Turns ohne Schritt → Stage 2
  exitTrigger: number; // Turns ohne Schritt → Stage 3 (Exit)
  escalationExit: number; // Eskalation-Treffer → sofort Exit
}

// Frame-abhängig
const EXIT_GATE_CONFIG: Record<ConflictFrame, ExitGateConfig> = {
  A: { softImpulse: 5, pauseOffer: 7, exitTrigger: 9, escalationExit: 3 },
  B: { softImpulse: 3, pauseOffer: 5, exitTrigger: 7, escalationExit: 2 },
  C: { softImpulse: 7, pauseOffer: 9, exitTrigger: 11, escalationExit: 3 },
};
```

**Logik**:

```
if (recentEscalationHits >= config.escalationExit)
  gateAction = 'exit'
  reason = 'escalation_loop'

else if (!hasConcreteStep)
  if (sharedTurnCount >= config.exitTrigger)
    gateAction = 'exit'
    reason = (intensityLevel === 'high' ? 'referral_needed' : 'stagnation')

  else if (sharedTurnCount >= config.pauseOffer)
    gateAction = 'pause_offer'
    promptOverride = PAUSE_OFFER_[DE|EN]

  else if (sharedTurnCount >= config.softImpulse)
    gateAction = 'soft_impulse'
    promptOverride = SOFT_IMPULSE_[DE|EN]

  else
    gateAction = 'continue'

else
  gateAction = 'continue'
```

**Output**: `SharedExitAssessment`

```typescript
{
  shouldExit: boolean; // Legacy
  reason: 'stagnation' | 'escalation_loop' | 'referral_needed' | null;
  suggestedAction: 'pause' | 'referral' | 'continue';
  gateAction: 'continue' | 'soft_impulse' | 'pause_offer' | 'exit';
  promptOverride: string | null;
}
```

---

## 7. Alle Mediation Modes

| Mode                       | Kontext                 | Prompt-Quelle                                   | Zweck                                       |
| -------------------------- | ----------------------- | ----------------------------------------------- | ------------------------------------------- |
| **PRIVATE_INTAKE**         | Early private phase     | `private.ts`                                    | Zuhören, Bedürfnisse erkunden               |
| **PRIVATE_PREPARE_SHARED** | Mid private phase       | `private.ts` + optional `diagnostic.ts` Overlay | Vorbereitung auf Shared, Struktur-Surfacing |
| **PRIVATE_CLARIFY**        | Legacy (vor R2)         | `private.ts`                                    | (wird zu PRIVATE_PREPARE_SHARED behandelt)  |
| **DIAGNOSTIC_OUTCOME**     | Nach Private → Referral | `diagnostic.ts`                                 | Realistische Pfade, Grenzen benennen        |
| **SHARED_BRIDGE**          | Active shared room      | `shared.ts`                                     | Brücke bauen, Verständnis vertiefen         |
| **DEESCALATE_REWRITE**     | Eskalation in Shared    | `shared.ts` (bilingual)                         | Sprachliche De-Eskalation                   |
| **SAFE_FRAME_REFERRAL**    | High-intensity private  | `referral.ts`                                   | Externe Stelle empfehlen, nicht öffnen      |

---

## 8. Bilingualer Pfad

**Wenn Raum bilingual ist** (Participant A: Deutsch, Participant B: Spanisch):

```
mode === 'SHARED_BRIDGE' oder 'DEESCALATE_REWRITE'
  ↓
buildBilingualPrompts({
  mode,
  languageCurrent: Language_A,
  languageOther: Language_B,
  sharedMessageCount,
  lastModeWasDeescalate,
  bridgeOptions
})
  ↓
promptCurrent = buildBilingual[SharedBridge|Deescalate]Prompt(Language_A, Language_B, ...)
promptOther = buildBilingual[SharedBridge|Deescalate]Prompt(Language_B, Language_A, ...)
  ↓
runBilingualFlow() → Zwei LLM-Aufrufe mit jeweils lokalem Prompt
  ↓
persistBilingualMediatorMessages() → Beiden Participants je eine Nachricht
```

---

## 9. Grafik: Kompletter Fluss

```mermaid
graph TD
    A["Benutzer-Message"] -->|index.ts| B{Action?}
    B -->|mediate| C["routing.ts<br/>selectMediationMode"]
    B -->|translate| D["handleTranslateAction"]
    B -->|bootstrap_private| E["handleBootstrapPrivateAction"]
    B -->|generate_essence| F["handleManualEssenceAction"]

    C -->|Input: roomStatus, scope| G{"scope == shared?"}
    G -->|Nein| H["situation-gate.ts<br/>assessIntensity"]
    G -->|Ja| I{"roomStatus active?"}
    I -->|Nein| J["ERROR 409"]
    I -->|Ja| K["isEscalating?"]
    K -->|Ja| L["DEESCALATE_REWRITE"]
    K -->|Nein| M["SHARED_BRIDGE"]

    H --> N["classifyConflict<br/>computeIntensityTrail<br/>evaluateTransition"]
    N -->|result.mode| O["stage-routing.ts<br/>buildSingleLanguagePrompt"]

    O --> P{mode?}
    P -->|PRIVATE_INTAKE| Q["buildPrivateIntakePrompt"]
    P -->|PRIVATE_PREPARE_SHARED| R["buildPrivatePrepareSharedPrompt<br/>+ optional diagnosticOverlay"]
    P -->|SAFE_FRAME_REFERRAL| S["buildSafeFrameReferralPrompt"]
    P -->|SHARED_BRIDGE| T["buildSharedBridgePrompt"]
    P -->|DEESCALATE_REWRITE| U["buildDeescalateRewritePrompt"]

    Q --> V["buildMemoryOverlay<br/>(if R6 enabled)"]
    R --> V
    S --> V
    T --> V
    U --> V

    L --> V
    M --> V

    V --> W["shared-exit-gate.ts<br/>evaluateSharedExit<br/>(nur Shared)"]
    W -->|gateAction| X{Action?}
    X -->|soft_impulse| Y["append promptOverride"]
    X -->|pause_offer| Y
    X -->|exit| Z["buildPausePrompt<br/>oder buildSharedReferralPrompt"]
    X -->|continue| AA["Kein Override"]

    Q --> AB["mediation-flow.ts<br/>callLLM"]
    R --> AB
    S --> AB
    T --> AB
    U --> AB
    Z --> AB
    AA --> AB
    Y --> AB

    AB --> AC["persistSingleMediatorMessage<br/>oder persistBilingualMediatorMessages"]
    AC --> AD["Response an Client"]
```

---

## 10. Edge Cases & Guardrails

| Fall                                     | Behandlung                                            |
| ---------------------------------------- | ----------------------------------------------------- |
| **Session `terminated_safety`**          | Sofort 403, kein LLM-Call                             |
| **3+ Safety-Incidents in Fenster**       | Session-Termination + dedup guard                     |
| **Raum closed/paused**                   | ERROR 403 via routing.ts                              |
| **Asymmetrie in Private**                | Prompt-Warnung: keine Symmetrie-Formeln               |
| **Deep-Process ohne Self-Clarification** | Halte in PRIVATE_INTAKE, eskaliere nicht zu PREPARE   |
| **Shared-Eskalation 3+ in 4 Messages**   | Exit sofort (Frame-unabhängig)                        |
| **Bilingual Memory nur mediator_only**   | RLS schützt Sichtbarkeit (nicht beide sehen Privates) |
| **Memory-Loading Fehler**                | Fail-open: Mediation ohne Memory (kein Crash)         |

---

## 11. Beziehungs-Presets (relationship-presets.ts)

Jeder Relationship-Type hat:

```typescript
{
  intensityModifier: number;  // Score-Gewicht
  minPrivateMessages: number; // Mindest-Turns vor Transition
  deepProcessHoldThreshold: number;
  referralThreshold: IntensityLevel;
  privateWordLimit: number;
  allowedSharedModes: TransitionMode[];
}
```

**Beispiel (work)**:

- `intensityModifier: 1.2` (Asymmetrie-anfälliger)
- `minPrivateMessages: 3`
- `referralThreshold: 'high'`
- `allowedSharedModes: ['LIVE_SHARED', 'ASYNC_SHARED']`

---

## ADR-Bezüge

- **ADR-001** (Private → Shared Transition): situation-gate + stage-routing Logik
- **ADR-002** (Safety Architecture): index.ts termination checks
- **ADR-003** (Bilingual Mediation): buildBilingualPrompts + runBilingualFlow
- **ADR-004** (Conflict Frames): situation-gate.ts CONFLICT_FRAME_BY_TYPE
- **ADR-005** (Exit Gate R1): shared-exit-gate.ts three-stage architecture
- **ADR-006** (Memory R6): memory.ts buildMemoryOverlay, loadSessionMemory

---

**Letzte Aktualisierung**: 2026-03-25 | **Prompt-Siegel**: Geschlossen
