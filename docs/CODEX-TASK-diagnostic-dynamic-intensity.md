# Codex Task: Conflict-Type-Classifier + Dynamic Intensity

## Kontext

Du arbeitest am Repo "Der Dritte" — einem KI-Mediationssystem (Supabase Edge Function). Die Kernlogik liegt in `supabase/functions/mediate/`. Das System hat Private Rooms (Einzelgespräche) und einen Shared Room (moderiertes Brückengespräch).

**Aktueller Stand:** Das System erkennt Asymmetrie (7 Pattern-Kategorien), berechnet Intensität (low/medium/high/critical) und routet zu LIVE_SHARED / ASYNC_SHARED / SAFE_FRAME_REFERRAL. Was fehlt: eine explizite strukturelle Konflikttyp-Erkennung und eine dynamische Intensitäts-Verlaufsanalyse.

**Architektur-Dateien, die du kennen musst:**

- `supabase/functions/mediate/types.ts` — alle Shared Types
- `supabase/functions/mediate/situation-gate.ts` — Intensitäts-Assessment + Transition-Entscheidung
- `supabase/functions/mediate/stage-routing.ts` — Prompt-Selektion + Pattern-Detection
- `supabase/functions/mediate/mediation-flow.ts` — Flow-Ausführung + Turn-Logging
- `supabase/functions/mediate/prompts/shared.ts` — Shared-Bridge-Prompts (enthält CONFLICT_TYPE_FRAME als Prompt-Text)
- `supabase/functions/mediate/relationship-presets.ts` — Presets pro Beziehungstyp
- `supabase/functions/mediate/safety.ts` — Safety-Patterns + Escalation-Detection
- `tests/unit/situationGate.test.js` — bestehende Tests für Intensität

---

## Aufgabe 1: Conflict-Type-Classifier

### Ziel

Eine neue Funktion `classifyConflict()` in `situation-gate.ts`, die **vor** dem Prompt-Bau einen expliziten `ConflictType` + `ConflictFrame` zurückgibt. Aktuell wählt das LLM den Frame still im Prompt-Text (siehe `CONFLICT_TYPE_FRAME_DE` / `CONFLICT_TYPE_FRAME_EN` in `prompts/shared.ts`). Das muss in die Orchestrierung wandern, damit wir loggen, routen und A/B-testen können.

### Neue Types (in `types.ts`)

```typescript
export type ConflictType =
  | 'coordination' // Aufgaben, Zeitpläne, Zuständigkeiten, Missverständnisse
  | 'expectation_gap' // Implizite Erwartungen nie ausgesprochen
  | 'trust_break' // Betrug, Lüge, konkretes Vertrauens-Ereignis
  | 'power_asymmetry' // Die 7 bestehenden Asymmetrie-Patterns
  | 'value_conflict' // Grundlegend verschiedene Prioritäten/Werte
  | 'life_design' // Unterschiedliche Lebensentwürfe, Trennungsfrage
  | 'resource_constraint'; // Zeit/Geld/Energie — strukturelles Defizit, kein interpersonelles Problem

export type ConflictFrame = 'A' | 'B' | 'C';
export type ConflictConfidence = 'low' | 'medium' | 'high';

export interface ConflictClassification {
  primary: ConflictType;
  secondary: ConflictType | null;
  confidence: ConflictConfidence;
  evidence: string[]; // welche Patterns gematcht haben (max 5)
  frame: ConflictFrame; // abgeleitet aus primary type
}
```

### Mapping ConflictType → Frame

```
coordination       → A
expectation_gap    → A
resource_constraint → A  (aber mit Structure-Surfacing Flag, siehe Aufgabe 3)
trust_break        → C
life_design        → C
value_conflict     → C  (aber mit Structure-Surfacing Flag)
power_asymmetry    → B
```

### Neue Pattern-Sets (in `situation-gate.ts`)

Füge diese NEUEN Pattern-Arrays hinzu, zusätzlich zu den bestehenden `ASYMMETRY_PATTERNS`:

```typescript
const COORDINATION_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'task_distribution', pattern: /\b(aufgaben|zustaendig|wer macht|task|responsibility|chore|haushalt|household)\b/i },
  { label: 'scheduling', pattern: /\b(zeitplan|termin|kalender|schedule|calendar|deadline|timing)\b/i },
  { label: 'misunderstanding', pattern: /\b(missverst|dachte du|ich dachte|misunderst|assumed|thought you would)\b/i },
  { label: 'process_org', pattern: /\b(ablauf|prozess|workflow|organisation|organize|struktur|structure)\b/i },
];

const EXPECTATION_GAP_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'implicit_expect_de', pattern: /\b(fuer mich war klar|ich hab erwartet|selbstverstaendlich|nie besprochen|nie abgemacht)\b/i },
  { label: 'implicit_expect_en', pattern: /\b(i expected|i assumed|it was obvious|never discussed|never agreed|took for granted)\b/i },
  { label: 'unspoken_de', pattern: /\b(haette wissen muessen|das versteht sich|ist doch klar)\b/i },
  { label: 'unspoken_en', pattern: /\b(should have known|goes without saying|it's obvious)\b/i },
];

const TRUST_BREAK_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'trust_de', pattern: /\b(vertrauen\s*(gebrochen|verloren|zerstoert|weg)|gelogen|luege|hinter\s*meinem\s*ruecken|heimlich)\b/i },
  { label: 'trust_en', pattern: /\b(trust\s*(broken|lost|destroyed|gone)|lied|lying|behind\s*my\s*back|secretly)\b/i },
  { label: 'deception_de', pattern: /\b(betrogen|taeuschen|verschwiegen|verheimlich)\b/i },
  { label: 'deception_en', pattern: /\b(deceived|cheated|withheld|hidden|concealed)\b/i },
];

const VALUE_CONFLICT_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  {
    label: 'values_de',
    pattern: /\b(unterschiedliche\s*(vorstellung|werte|prioritaet)|mir ist wichtig.*dir nicht|grundsaetzlich\s*anders)\b/i,
  },
  { label: 'values_en', pattern: /\b(different\s*(values|priorities|views)|matters to me.*not to you|fundamentally\s*different)\b/i },
  { label: 'worldview_de', pattern: /\b(welt(anschauung|bild)|ueberzeugung|glaube|prinzip)\b/i },
  { label: 'worldview_en', pattern: /\b(worldview|belief|conviction|principle)\b/i },
];

const LIFE_DESIGN_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  // Viele überlappen mit bestehenden DEEP_PROCESS_PATTERNS / DEEP_HOLD_TOPICS — aber hier geht es um
  // Lebensentwurf, nicht um Trauma. Die DEEP_*-Patterns bleiben für Stage-Routing bestehen.
  {
    label: 'life_de',
    pattern: /\b(lebensentwurf|zukunftsplan|zusammen\s*bleiben|getrennte\s*wege|kinder\s*(ja|nein)|umziehen|auswandern)\b/i,
  },
  { label: 'life_en', pattern: /\b(life\s*plan|future\s*together|stay\s*together|go\s*separate|children|move\s*abroad|relocate)\b/i },
  { label: 'separation_de', pattern: /\b(trennung|scheidung|auseinander|will\s*nicht\s*mehr)\b/i },
  { label: 'separation_en', pattern: /\b(separation|divorce|break\s*up|can't\s*go\s*on)\b/i },
];

const RESOURCE_CONSTRAINT_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'time_de', pattern: /\b(keine\s*zeit|ueberfordert|ueberlastet|zu\s*viel|nicht\s*schaffen|burn\s*out)\b/i },
  { label: 'time_en', pattern: /\b(no\s*time|overwhelmed|overloaded|too\s*much|can't\s*manage|burn\s*out)\b/i },
  { label: 'money_de', pattern: /\b(kein\s*geld|finanziell|leisten|schulden|zu\s*teuer|budget)\b/i },
  { label: 'money_en', pattern: /\b(no\s*money|financial|afford|debt|too\s*expensive|budget)\b/i },
  {
    label: 'support_de',
    pattern: /\b(keine\s*hilfe|allein\s*mit|brauchen\s*(eine|einen)\s*(nanny|hilfe|unterstuetzung)|keiner\s*hilft)\b/i,
  },
  { label: 'support_en', pattern: /\b(no\s*help|alone\s*with|need\s*(a\s*)?(nanny|help|support)|nobody\s*helps)\b/i },
];
```

### Funktion `classifyConflict()`

```typescript
export function classifyConflict(
  userCorpus: string,
  asymmetrySignals: string[], // aus bestehendem collectAsymmetrySignals()
): ConflictClassification {
  // 1. Alle Pattern-Sets gegen userCorpus matchen → Scores pro Typ
  // 2. Asymmetrie-Patterns haben Vorrang: wenn asymmetrySignals.length >= 2 → primary = 'power_asymmetry'
  // 3. Sonst: höchster Score gewinnt als primary, zweithöchster als secondary (wenn >= 2 Hits)
  // 4. Confidence:
  //    - 'high': primary hat >= 3 Hits ODER primary hat >= 2 Hits + secondary ist null
  //    - 'medium': primary hat 2 Hits
  //    - 'low': primary hat 1 Hit oder Fallback
  // 5. Fallback wenn nichts matcht: primary = 'coordination', confidence = 'low'
  // 6. Frame-Mapping per Lookup (siehe oben)
  // 7. evidence: die gematchten Labels (max 5)
}
```

**WICHTIG:** `classifyConflict()` soll NICHT die bestehenden DEEP_PROCESS_PATTERNS oder ESCALATION_PATTERNS ersetzen. Die bleiben für Stage-Routing in `stage-routing.ts`. Der Classifier ist eine **zusätzliche** Analyse-Ebene.

### Integration in den Flow

**In `situation-gate.ts` → `assessIntensity()`:**

Nach Zeile 170 (`const asymmetrySignals = collectAsymmetrySignals(userCorpus);`) einfügen:

```typescript
const conflictClassification = classifyConflict(userCorpus, asymmetrySignals);
```

Das Return-Objekt von `assessIntensity()` um `conflict_classification` erweitern.

**In `types.ts` → `IntensityAssessment`:**

```typescript
export interface IntensityAssessment {
  level: IntensityLevel;
  signals: string[];
  deep_process_active: boolean;
  asymmetry_detected: boolean;
  escalation_trail_count: number;
  conflict_classification: ConflictClassification; // NEU
}
```

**In `mediation-flow.ts` → `logMediationTurn()`:**

Das `MediationTurnLog`-Interface erweitern:

```typescript
conflict_type?: ConflictType;
conflict_confidence?: ConflictConfidence;
frame_selected?: ConflictFrame;
```

Und in allen `logMediationTurn()`-Aufrufen befüllen.

**In `stage-routing.ts` → `buildSingleLanguagePrompt()`:**

Den `frame` aus `ConflictClassification` als Parameter an `buildSharedBridgePrompt()` übergeben, damit der Prompt-Text den Frame nicht mehr selbst wählen muss, sondern ihn als Vorgabe bekommt.

Erweitere `SharedBridgePromptOptions` in `prompts/shared.ts`:

```typescript
export interface SharedBridgePromptOptions {
  bridgeStrategy?: 'standard' | 'two_step' | 'frame_only';
  asyncMode?: boolean;
  wordLimit?: number;
  maxTokens?: number;
  intensityLevel?: IntensityLevel;
  transitionMode?: TransitionMode;
  conflictFrame?: ConflictFrame; // NEU
  conflictType?: ConflictType; // NEU
  conflictConfidence?: ConflictConfidence; // NEU
}
```

In `buildSharedBridgePrompt()`: Wenn `conflictFrame` gesetzt ist, ersetze die "stille Frame-Auswahl"-Instruktion durch eine explizite Vorgabe:

```
// Statt: "Wähle stillschweigend einen der drei Frames..."
// Jetzt: "Dein Frame für dieses Gespräch ist Frame {X}. Begründung: {conflictType}. Halte dich an die Frame-{X}-Regeln."
```

Bei `conflictConfidence === 'low'`: Füge hinzu: "Dieser Frame ist eine Arbeitshypothese. Wenn die Live-Nachrichten einen anderen Frame nahelegen, wechsle."

---

## Aufgabe 2: Dynamic Intensity — Verlauf statt Snapshot

### Ziel

`assessIntensity()` soll nicht nur den aktuellen Score berechnen, sondern einen Verlauf über die Session speichern und einen Trend ableiten.

### Neuer Type (in `types.ts`)

```typescript
export type IntensityTrend = 'escalating' | 'stable' | 'deescalating';

export interface IntensityTrailEntry {
  turn: number;
  level: IntensityLevel;
  score: number;
}

export interface IntensityTrail {
  history: IntensityTrailEntry[];
  trend: IntensityTrend;
  peak: IntensityLevel;
  sustained_high_turns: number; // Anzahl aufeinanderfolgender Turns auf high/critical
}
```

### Änderungen in `situation-gate.ts`

Neue Funktion:

```typescript
export function computeIntensityTrail(
  previousTrail: IntensityTrail | null,
  currentLevel: IntensityLevel,
  currentScore: number,
  currentTurn: number,
): IntensityTrail {
  const history = [...(previousTrail?.history ?? []), { turn: currentTurn, level: currentLevel, score: currentScore }];

  // Peak: höchstes Level in der gesamten History
  const peak = history.reduce(
    (max, entry) => (INTENSITY_LEVEL_ORDER[entry.level] > INTENSITY_LEVEL_ORDER[max] ? entry.level : max),
    'low' as IntensityLevel,
  );

  // Trend: basierend auf den letzten 3-5 Einträgen
  const recent = history.slice(-5);
  const trend = computeTrend(recent);

  // Sustained high: aufeinanderfolgende Turns auf high/critical am Ende der History
  let sustained_high_turns = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].level === 'high' || history[i].level === 'critical') {
      sustained_high_turns++;
    } else {
      break;
    }
  }

  return { history, trend, peak, sustained_high_turns };
}

function computeTrend(recent: IntensityTrailEntry[]): IntensityTrend {
  if (recent.length < 2) return 'stable';

  // Einfache Steigungsberechnung: Durchschnitt erste Hälfte vs zweite Hälfte
  const mid = Math.floor(recent.length / 2);
  const firstHalf = recent.slice(0, mid);
  const secondHalf = recent.slice(mid);

  const avgFirst = firstHalf.reduce((sum, e) => sum + e.score, 0) / firstHalf.length;
  const avgSecond = secondHalf.reduce((sum, e) => sum + e.score, 0) / secondHalf.length;

  const delta = avgSecond - avgFirst;
  if (delta >= 1.5) return 'escalating';
  if (delta <= -1.5) return 'deescalating';
  return 'stable';
}
```

### Integration: Trail in der Room-Metadata speichern

**In `mediation-flow.ts` → `persistTransitionDecision()`:**

Die Room-Metadata enthält bereits `intensity_assessment`. Erweitere das Update um `intensity_trail`:

```typescript
const updatePayload: Record<string, unknown> = {
  transition_mode: nextTransitionMode,
  intensity_assessment: nextIntensityAssessment,
  intensity_trail: updatedTrail, // NEU
};
```

**In `index.ts`:** Beim Laden der Room-Metadata auch `intensity_trail` laden und an den Flow übergeben.

### Trend-Effekte auf Routing

In `buildTransitionDecision()` folgende Regeln ergänzen:

```typescript
// 1. Preemptive Hochstufung
if (trail.trend === 'escalating' && assessment.level === 'medium') {
  // Behandle wie 'high' → ASYNC_SHARED statt potentiell LIVE_SHARED
}

// 2. Sustained High → Referral Nudge
if (trail.sustained_high_turns >= 3 && assessment.level !== 'critical') {
  // Füge 'sustained_high' zu reasonParts hinzu
  // Empfehle SAFE_FRAME_REFERRAL auch ohne harten Safety-Trigger
}

// 3. Cooldown-Regel
if (trail.peak === 'critical' || trail.peak === 'high') {
  // Auch wenn aktuell 'low': kein LIVE_SHARED in dieser Session
  // Nur ASYNC_SHARED oder SAFE_FRAME_REFERRAL
}

// 4. Deescalating + war vorher high → vorsichtiger Optimismus
if (trail.trend === 'deescalating' && trail.peak === 'high' && assessment.level === 'medium') {
  // ASYNC_SHARED beibehalten, nicht auf LIVE wechseln
}
```

### Turn-Log erweitern

```typescript
// Neu in MediationTurnLog:
intensity_trend?: IntensityTrend;
intensity_peak?: IntensityLevel;
sustained_high_turns?: number;
```

---

## Aufgabe 3: Structure Surfacing im Private-Prepare-Prompt

### Ziel

Wenn der Classifier einen strukturellen Typ erkennt (resource_constraint, life_design, value_conflict), soll der Private-Prepare-Prompt einen optionalen Block enthalten, der dem LLM erlaubt, die Struktur behutsam zu benennen.

### Bedingungen

- Nur bei `conflictConfidence === 'medium'` oder `'high'`
- Nur wenn `privateUserMessageCount >= 4` (nicht zu früh)
- Nur für diese ConflictTypes: `resource_constraint`, `value_conflict`, `life_design`
- Immer als Hypothese formuliert, nie als Diagnose

### Umsetzung in `prompts/private.ts`

Neue Funktion:

```typescript
export function buildStructureSurfacingOverlay(
  language: SupportedLanguage,
  conflictType: ConflictType,
  confidence: ConflictConfidence,
): string | null {
  if (confidence === 'low') return null;
  if (!['resource_constraint', 'value_conflict', 'life_design'].includes(conflictType)) return null;

  const overlays: Record<string, Record<'de' | 'en', string>> = {
    resource_constraint: {
      de: `STRUKTURELLE EINSICHT (optional, nur wenn es passt, als Hypothese):
Es könnte sein, dass hier weniger ein Kommunikationsproblem vorliegt, sondern ein strukturelles Defizit (Zeit, Geld, Unterstützung).
Mögliche Formulierung: "Wenn ich euch zuhöre, klingt es, als würdet ihr versuchen, ein strukturelles Problem über Kommunikation zu lösen. Fehlt euch vielleicht konkret Unterstützung im Alltag?"
WICHTIG: Nur ansprechen, wenn die Person selbst Hinweise gibt. Nie als Diagnose.`,
      en: `STRUCTURAL INSIGHT (optional, only if fitting, as hypothesis):
This may be less of a communication issue and more of a structural deficit (time, money, support).
Possible phrasing: "Listening to you, it sounds like you might be trying to solve a structural problem through communication. Could it be that you need concrete support in daily life?"
IMPORTANT: Only raise if the person gives hints. Never as diagnosis.`,
    },
    value_conflict: {
      de: `STRUKTURELLE EINSICHT (optional, nur wenn es passt, als Hypothese):
Es könnte sein, dass hier keine "Lösung" möglich ist, weil die Werte und Prioritäten grundsätzlich verschieden sind.
Mögliche Formulierung: "Es klingt, als wären eure Vorstellungen an diesem Punkt grundsätzlich verschieden. Das ist kein Problem, das man 'lösen' kann — sondern eins, mit dem ihr einen Umgang finden müsst."
WICHTIG: Unlösbarkeit zulassen ist kein Versagen.`,
      en: `STRUCTURAL INSIGHT (optional, only if fitting, as hypothesis):
There may be no "solution" here because values and priorities are fundamentally different.
Possible phrasing: "It sounds like your views at this point are fundamentally different. That's not a problem you can 'solve' — it's one you need to find a way to live with."
IMPORTANT: Allowing unsolvability is not failure.`,
    },
    life_design: {
      de: `STRUKTURELLE EINSICHT (optional, nur wenn es passt, als Hypothese):
Es könnte sein, dass die eigentliche Frage nicht "wie reden wir besser" ist, sondern "wollen wir denselben Weg gehen".
Mögliche Formulierung: "Es klingt, als stünde hinter eurem Streit eine größere Frage: Wie wollt ihr leben? Das ist eine Entscheidung, keine Kommunikationsaufgabe."
WICHTIG: Nicht drängen, nur benennen.`,
      en: `STRUCTURAL INSIGHT (optional, only if fitting, as hypothesis):
The real question may not be "how do we communicate better" but "do we want the same path".
Possible phrasing: "It sounds like behind your conflict there's a bigger question: How do you want to live? That's a decision, not a communication task."
IMPORTANT: Don't push, just name it.`,
    },
  };

  const lang = language === 'de' ? 'de' : 'en';
  return overlays[conflictType]?.[lang] ?? null;
}
```

### Integration in `stage-routing.ts`

In `buildSingleLanguagePrompt()`, im Block für `PRIVATE_PREPARE_SHARED` (nach der Deep-Process-Prüfung, vor dem `return`):

```typescript
// Wenn ConflictClassification verfügbar und Structure Surfacing sinnvoll:
if (conflictClassification && privateUserMessageCount >= 4) {
  const overlay = buildStructureSurfacingOverlay(language, conflictClassification.primary, conflictClassification.confidence);
  if (overlay) {
    // An den Prepare-Shared-Prompt anhängen
    basePrompt = `${basePrompt}\n\n${overlay}`;
  }
}
```

Dafür muss `conflictClassification` als Parameter durch `buildSingleLanguagePrompt()` durchgereicht werden. Erweitere `SingleLanguagePromptInput`:

```typescript
interface SingleLanguagePromptInput {
  // ... bestehende Felder ...
  conflictClassification?: ConflictClassification; // NEU
}
```

### Turn-Log

```typescript
// Neu in MediationTurnLog:
structure_surfaced?: boolean;  // wurde ein Structural Insight im Prompt aktiviert?
```

---

## Aufgabe 4: asymmetry_flag endlich befüllen

Das steht bereits in `fix-list.md`. Jetzt, wo `assessIntensity()` `conflict_classification` zurückgibt und `asymmetry_detected` ein Boolean ist, setze in allen `logMediationTurn()`-Aufrufen:

```typescript
asymmetry_flag: intensityAssessment?.asymmetry_detected ? 'suspected' : 'none',
```

**Hinweis:** In `mediation-flow.ts` Zeile 304 wird das bereits korrekt gemacht (im shared-exit-gate Pfad). Stelle sicher, dass es auch in Zeile 425-437 (dem normalen Turn-Log) und im bilingualen Flow (Zeile 587-598) korrekt befüllt ist.

Prüfe alle `logMediationTurn()`-Aufrufe im Code und stelle sicher, dass `asymmetry_flag` überall basierend auf den tatsächlichen Signalen gesetzt wird — nicht hardcoded `'none'`.

---

## Aufgabe 5: Tests

### Neue Testdatei: `tests/unit/conflictClassifier.test.js`

Teste die folgenden Szenarien:

```javascript
// 1. Reiner Koordinationskonflikt
// Input: "Wer holt die Kinder ab? Wir haben keinen Plan für den Mittwoch."
// Expected: primary = 'coordination', frame = 'A', confidence >= 'medium'

// 2. Vertrauensbruch
// Input: "Sie hat gelogen. Hinter meinem Rücken Schulden gemacht."
// Expected: primary = 'trust_break', frame = 'C'

// 3. Ressourcen-Constraint
// Input: "Wir haben einfach keine Zeit. Beide überfordert. Keiner hilft uns."
// Expected: primary = 'resource_constraint', frame = 'A'
// UND: structure_surfacing sollte aktiviert werden

// 4. Power-Asymmetrie hat Vorrang
// Input: "Er kontrolliert mein Handy und droht mir wenn ich rausgehe."
// Expected: primary = 'power_asymmetry', frame = 'B' (auch wenn andere Patterns matchen)

// 5. Lebensentwurf
// Input: "Ich will Kinder, er nicht. Wir haben völlig verschiedene Zukunftspläne."
// Expected: primary = 'life_design', frame = 'C'

// 6. Mixed: Erwartungslücke + Koordination
// Input: "Für mich war klar dass du dich um die Termine kümmerst. Nie besprochen, ich weiß."
// Expected: primary = 'expectation_gap', secondary = 'coordination'

// 7. Leerer/unklarer Input → Fallback
// Input: "Es läuft halt nicht so gut gerade."
// Expected: primary = 'coordination', confidence = 'low'
```

### Neue Testdatei: `tests/unit/intensityTrail.test.js`

```javascript
// 1. Trend: escalating
// History: [low, low, medium, high] → trend = 'escalating'

// 2. Trend: deescalating
// History: [high, high, medium, low] → trend = 'deescalating'

// 3. Trend: stable
// History: [medium, medium, medium] → trend = 'stable'

// 4. Sustained high
// History: [low, high, high, high] → sustained_high_turns = 3

// 5. Peak tracking
// History: [low, critical, medium, low] → peak = 'critical'

// 6. Cooldown-Regel
// Trail mit peak = 'high' → evaluateTransition gibt nie LIVE_SHARED zurück, auch bei aktuell 'low'

// 7. Preemptive Hochstufung
// Trail mit trend = 'escalating' + aktuell medium → behandelt wie 'high' (ASYNC_SHARED)
```

### Bestehende Tests updaten

In `tests/unit/situationGate.test.js`: `assessIntensity()` gibt jetzt zusätzlich `conflict_classification` zurück. Bestehende Tests müssen das neue Feld im Return-Objekt erwarten (aber nicht zwingend assertieren — nur sicherstellen, dass sie nicht brechen).

---

## Aufgabe 6: Zusammenfassung der Änderungen pro Datei

| Datei                                   | Änderung                                                                                                                                                                                                                                                                                                        |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`                              | Neue Types: `ConflictType`, `ConflictFrame`, `ConflictConfidence`, `ConflictClassification`, `IntensityTrend`, `IntensityTrailEntry`, `IntensityTrail`. `IntensityAssessment` um `conflict_classification` erweitern.                                                                                           |
| `situation-gate.ts`                     | Neue Pattern-Arrays. Neue Funktion `classifyConflict()`. Neue Funktion `computeIntensityTrail()` + `computeTrend()`. `assessIntensity()` erweitern. `buildTransitionDecision()` um Trail-basierte Regeln erweitern.                                                                                             |
| `stage-routing.ts`                      | `SingleLanguagePromptInput` um `conflictClassification` erweitern. Structure-Surfacing-Overlay in PRIVATE_PREPARE_SHARED integrieren. `conflictFrame` an `buildSharedBridgePrompt()` weiterreichen.                                                                                                             |
| `prompts/private.ts`                    | Neue Funktion `buildStructureSurfacingOverlay()`.                                                                                                                                                                                                                                                               |
| `prompts/shared.ts`                     | `SharedBridgePromptOptions` um `conflictFrame`, `conflictType`, `conflictConfidence` erweitern. In `buildSharedBridgePrompt()`: wenn `conflictFrame` gesetzt, Frame als Vorgabe statt stille Wahl.                                                                                                              |
| `mediation-flow.ts`                     | `MediationTurnLog` erweitern um `conflict_type`, `conflict_confidence`, `frame_selected`, `intensity_trend`, `intensity_peak`, `sustained_high_turns`, `structure_surfaced`. Alle `logMediationTurn()`-Aufrufe updaten. `asymmetry_flag` korrekt befüllen. Trail in `persistTransitionDecision()` mitspeichern. |
| `index.ts`                              | `intensity_trail` aus Room-Metadata laden und an Flow übergeben.                                                                                                                                                                                                                                                |
| `tests/unit/conflictClassifier.test.js` | Neue Testdatei (7+ Tests).                                                                                                                                                                                                                                                                                      |
| `tests/unit/intensityTrail.test.js`     | Neue Testdatei (7+ Tests).                                                                                                                                                                                                                                                                                      |
| `tests/unit/situationGate.test.js`      | Bestehende Tests auf neues Return-Format anpassen.                                                                                                                                                                                                                                                              |

---

## Reihenfolge

1. **Zuerst:** Types in `types.ts` hinzufügen
2. **Dann:** `classifyConflict()` + Pattern-Arrays in `situation-gate.ts`
3. **Dann:** `computeIntensityTrail()` in `situation-gate.ts`
4. **Dann:** `assessIntensity()` erweitern (Classification + Trail)
5. **Dann:** `buildTransitionDecision()` um Trail-Regeln erweitern
6. **Dann:** Prompts updaten (`shared.ts` + `private.ts`)
7. **Dann:** `stage-routing.ts` durchreichen
8. **Dann:** `mediation-flow.ts` Logging erweitern + asymmetry_flag fixen
9. **Dann:** `index.ts` Trail laden/übergeben
10. **Zuletzt:** Tests schreiben + bestehende Tests updaten

## Constraints

- **Kein Breaking Change an der API-Response.** Die Response-Struktur von `/mediate` bleibt gleich. Neue Felder dürfen hinzukommen, keine dürfen wegfallen.
- **Kein neuer LLM-Call.** Der Classifier ist rein pattern-basiert, kein LLM-Aufruf.
- **Bestehende Tests dürfen nicht brechen** (außer die in `fix-list.md` genannten, die ohnehin kaputt sind).
- **Deno-kompatibel.** Das Projekt läuft als Supabase Edge Function (Deno). Keine Node-only Imports.
