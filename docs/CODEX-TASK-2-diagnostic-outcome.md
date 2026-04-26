# Codex Folge-Task: Diagnostic Outcome

## Voraussetzung

Dieser Task baut auf dem vorherigen Task (`CODEX-TASK-diagnostic-dynamic-intensity.md`) auf. Folgende Dinge sind bereits implementiert und verfügbar:

- `ConflictType`, `ConflictFrame`, `ConflictConfidence`, `ConflictClassification` in `types.ts`
- `IntensityTrail`, `IntensityTrend` in `types.ts`
- `classifyConflict()` in `situation-gate.ts`
- `computeIntensityTrail()` in `situation-gate.ts`
- `assessIntensity()` gibt jetzt `conflict_classification` zurück
- `evaluateTransition()` gibt jetzt `intensity_trail` zurück
- Turn-Log enthält `conflict_type`, `conflict_confidence`, `frame_selected`, `intensity_trend`

**Lies zuerst den aktuellen Stand dieser Dateien, bevor du Änderungen machst:**

- `supabase/functions/mediate/types.ts`
- `supabase/functions/mediate/situation-gate.ts`
- `supabase/functions/mediate/mediation-flow.ts`
- `supabase/functions/mediate/stage-routing.ts`
- `supabase/functions/mediate/prompts/shared.ts`
- `supabase/functions/mediate/prompts/private.ts`

---

## Was dieses Feature macht

Nach den Private Sessions soll der Mediator eine **klare diagnostische Aussage** treffen — das "Pre-Mediation-Ergebnis". Nicht als vorsichtige Hypothese, sondern als explizite Benennung:

> "Ich sehe hier ein strukturelles Problem, kein Kommunikationsproblem."
> "Ihr müsst euch wertetechnisch aufeinander zu bewegen, sonst finden wir hier keinen Common Ground."
> "Das ist kein Konflikt, den man 'lösen' kann — sondern einer, mit dem ihr einen Umgang finden müsst."

Das ist der Moment, der "Pre-Mediation" von "netter Moderation" unterscheidet. Der Mediator benennt klar:

1. **Was er sieht** (Konflikttyp)
2. **Was hier möglich ist und was nicht**
3. **Welcher nächste Rahmen sinnvoll wäre**
4. **Seine eigenen Grenzen**

---

## Aufgabe 1: Neuer Prompt `prompts/diagnostic.ts`

Erstelle eine neue Datei `supabase/functions/mediate/prompts/diagnostic.ts`:

```typescript
import type { SupportedLanguage, ConflictType, ConflictFrame, ConflictConfidence, IntensityLevel, IntensityTrend } from '../types.ts';
import { buildSystemIdentity, buildSystemIdentityEnglish, isGermanLanguage } from './shared.ts';

export interface DiagnosticContext {
  conflictType: ConflictType;
  secondaryType: ConflictType | null;
  confidence: ConflictConfidence;
  frame: ConflictFrame;
  intensityLevel: IntensityLevel;
  intensityTrend: IntensityTrend;
  asymmetryDetected: boolean;
}
```

### REALISTIC_PATHS — Was der Mediator pro Konflikttyp klar ausspricht

```typescript
const REALISTIC_PATHS: Record<ConflictType, { de: string; en: string }> = {
  coordination: {
    de: 'Hier können wir einen konkreten Prozessschritt vereinbaren. Das ist lösbar.',
    en: 'We can agree on a concrete process step here. This is solvable.',
  },
  expectation_gap: {
    de: 'Ihr habt Erwartungen, die nie ausgesprochen wurden. Der nächste Schritt ist, diese sichtbar zu machen — nicht, sie durchzusetzen.',
    en: 'You have expectations that were never spoken. The next step is making them visible — not enforcing them.',
  },
  trust_break: {
    de: 'Vertrauen ist gebrochen. Das lässt sich nicht in einem Gespräch reparieren. Ich kann einen Rahmen setzen, in dem ihr klärt, ob und wie Vertrauensaufbau möglich ist — aber das braucht Zeit und möglicherweise professionelle Begleitung.',
    en: 'Trust is broken. That cannot be repaired in one conversation. I can set a frame to clarify whether and how rebuilding trust is possible — but that takes time and possibly professional support.',
  },
  power_asymmetry: {
    de: 'Hier gibt es ein Machtgefälle. Ein gemeinsames Gespräch auf Augenhöhe ist erst möglich, wenn ein sicherer Rahmen steht. Ich empfehle eine externe Stelle.',
    en: 'There is a power imbalance here. A conversation on equal footing is only possible once a safe frame is in place. I recommend external support.',
  },
  value_conflict: {
    de: 'Ich sehe hier einen Wertekonflikt — keine Kommunikationsstörung. Ihr müsst euch wertetechnisch aufeinander zu bewegen, oder akzeptieren, dass es hier keinen Common Ground gibt. Beides ist okay.',
    en: 'I see a values conflict here — not a communication problem. You need to move toward each other on values, or accept that there may be no common ground. Both are okay.',
  },
  life_design: {
    de: 'Hinter eurem Streit steht eine Lebensentwurf-Frage. Das ist keine Aufgabe für bessere Kommunikation — sondern eine Entscheidung, die ihr treffen müsst. Ich kann den Rahmen dafür halten, aber nicht die Antwort geben.',
    en: 'Behind your conflict is a life-design question. That is not a task for better communication — it is a decision you need to make. I can hold the frame, but not give the answer.',
  },
  resource_constraint: {
    de: 'Ich sehe hier ein strukturelles Problem, kein Beziehungsproblem. Euch fehlt Zeit, Geld oder Unterstützung. Kein Gespräch der Welt löst das — ihr braucht eine konkrete Veränderung der Rahmenbedingungen.',
    en: 'I see a structural problem here, not a relationship problem. You lack time, money, or support. No conversation will solve that — you need a concrete change in circumstances.',
  },
};
```

### HONEST_LIMITS — Was der Mediator pro Frame NICHT kann

```typescript
const HONEST_LIMITS: Record<ConflictFrame, { de: string; en: string }> = {
  A: {
    de: '',
    en: '',
  },
  B: {
    de: 'Wichtig: Ich bin kein Ersatz für rechtliche Beratung, HR oder eine Beratungsstelle. Wenn Sicherheit betroffen ist, braucht ihr einen menschlichen Rahmen.',
    en: 'Important: I am not a substitute for legal advice, HR, or a counseling service. If safety is involved, you need a human frame.',
  },
  C: {
    de: 'Ich kann euch nicht sagen, ob Trennung richtig ist, ob Vergebung möglich ist, oder welcher Lebensentwurf der bessere ist. Ich kann nur den Rahmen halten, in dem ihr das klärt.',
    en: 'I cannot tell you whether separation is right, whether forgiveness is possible, or which life path is better. I can only hold the frame in which you work that out.',
  },
};
```

### REALISTIC_OPTIONS — Was im Chat geht und was nicht

```typescript
const REALISTIC_OPTIONS: Record<
  ConflictFrame,
  { de: { possible: string; notPossible: string; nextFrame: string }; en: { possible: string; notPossible: string; nextFrame: string } }
> = {
  A: {
    de: {
      possible: 'Einen konkreten nächsten Schritt vereinbaren, Zuständigkeiten klären, einen Testlauf starten.',
      notPossible: 'Langfristige Strukturen verändern oder tiefliegende Frustrationen auflösen.',
      nextFrame: 'Wenn der Testlauf scheitert oder sich tiefere Themen zeigen: professionelle Mediation oder Teamcoaching.',
    },
    en: {
      possible: 'Agree on a concrete next step, clarify responsibilities, start a trial run.',
      notPossible: 'Change long-term structures or resolve deep-seated frustrations.',
      nextFrame: 'If the trial fails or deeper issues emerge: professional mediation or team coaching.',
    },
  },
  B: {
    de: {
      possible: 'Die Situation benennen. Einen sicheren Dokumentationsrahmen vorschlagen. Externe Stellen empfehlen.',
      notPossible: 'Eine faire Einigung herstellen, solange das Machtgefälle besteht. Symmetrie, wo keine ist.',
      nextFrame: 'HR, Betriebsrat, arbeitsrechtliche Beratung, Beratungsstelle oder Hilfetelefon — je nach Kontext.',
    },
    en: {
      possible: 'Name the situation. Suggest a safe documentation frame. Recommend external support.',
      notPossible: 'Produce a fair agreement while the power imbalance exists. Symmetry where there is none.',
      nextFrame: 'HR, works council, employment law support, counseling service, or hotline — depending on context.',
    },
  },
  C: {
    de: {
      possible: 'Einen geschützten Rahmen für ein ehrliches Gespräch halten. Die Kernfrage benennen. Optionen sichtbar machen.',
      notPossible: 'Die Entscheidung abnehmen. Vertrauen wiederherstellen. Sagen, was richtig ist.',
      nextFrame: 'Paartherapie, Familienberatung, Mediation mit professioneller Begleitung — je nach Thema.',
    },
    en: {
      possible: 'Hold a protected frame for an honest conversation. Name the core question. Make options visible.',
      notPossible: 'Make the decision for you. Restore trust. Tell you what is right.',
      nextFrame: 'Couples therapy, family counseling, mediation with professional support — depending on the topic.',
    },
  },
};
```

### Die Haupt-Funktion `buildDiagnosticOutcomePrompt()`

```typescript
export function buildDiagnosticOutcomePrompt(language: SupportedLanguage, context: DiagnosticContext): string {
  const identity = isGermanLanguage(language) ? buildSystemIdentity(language) : buildSystemIdentityEnglish(language);
  const lang = isGermanLanguage(language) ? 'de' : 'en';

  const primaryPath = REALISTIC_PATHS[context.conflictType][lang];
  const secondaryPath = context.secondaryType ? REALISTIC_PATHS[context.secondaryType][lang] : null;
  const honestLimit = HONEST_LIMITS[context.frame][lang];
  const options = REALISTIC_OPTIONS[context.frame][lang];

  // Confidence-Modulation: bei 'low' weicher formulieren
  const confidencePrefix =
    context.confidence === 'low'
      ? lang === 'de'
        ? 'Basierend auf dem, was ich bisher gehört habe — und ich kann mich irren —'
        : 'Based on what I have heard so far — and I may be wrong —'
      : lang === 'de'
        ? 'Basierend auf dem, was ihr beide mir erzählt habt:'
        : 'Based on what you both have told me:';

  // Trend-Warnung bei Eskalation
  const trendWarning =
    context.intensityTrend === 'escalating'
      ? lang === 'de'
        ? '\n\nIch merke auch, dass die Spannung zwischen euch steigt statt sinkt. Das ist ein Signal, das wir ernst nehmen sollten.'
        : '\n\nI also notice that the tension between you is rising, not falling. That is a signal we should take seriously.'
      : '';

  if (isGermanLanguage(language)) {
    return `${identity}

DIAGNOSTIC OUTCOME — PRE-MEDIATION ERGEBNIS

Du hast beide Seiten gehört. Jetzt ist der Moment für eine KLARE, EHRLICHE diagnostische Aussage.
Das ist KEIN Moment für Diplomatie oder "beide Seiten haben recht".
Das ist der Moment, wo du benennst, was du siehst.

ERKANNTER KONFLIKTTYP: ${context.conflictType}${context.secondaryType ? ` (sekundär: ${context.secondaryType})` : ''}
FRAME: ${context.frame}
INTENSITÄT: ${context.intensityLevel} (Trend: ${context.intensityTrend})
ASYMMETRIE: ${context.asymmetryDetected ? 'JA — keine künstliche Symmetrie' : 'NEIN'}

DEINE AUFGABE — genau diese Struktur:

1. Eröffne mit: "${confidencePrefix}"

2. DIAGNOSE — Benenne den Kern in 1-2 Sätzen:
   "${primaryPath}"
   ${secondaryPath ? `Ergänze wenn passend: "${secondaryPath}"` : ''}

3. WAS HIER MÖGLICH IST:
   "${options.possible}"

4. WAS HIER NICHT MÖGLICH IST:
   "${options.notPossible}"

5. NÄCHSTER RAHMEN:
   "${options.nextFrame}"

${honestLimit ? `6. DEINE GRENZE:\n   "${honestLimit}"` : ''}
${trendWarning}

7. Ende mit: "Wie wollt ihr weitermachen?"

STIL-REGELN:
- Klar, direkt, respektvoll. Wie ein erfahrener Mediator, der die Wahrheit sagt.
- KEINE Floskeln ("ich verstehe euch beide", "das ist verständlich")
- KEINE künstliche Symmetrie
- KEINE Therapie-Sprache
- Maximal 200 Wörter
- Du darfst "unlösbar" oder "nicht verhandelbar" sagen, wenn es stimmt`;
  }

  return `${identity}

DIAGNOSTIC OUTCOME — PRE-MEDIATION RESULT

You have heard both sides. Now is the moment for a CLEAR, HONEST diagnostic statement.
This is NOT a moment for diplomacy or "both sides are right".
This is the moment where you name what you see.

DETECTED CONFLICT TYPE: ${context.conflictType}${context.secondaryType ? ` (secondary: ${context.secondaryType})` : ''}
FRAME: ${context.frame}
INTENSITY: ${context.intensityLevel} (trend: ${context.intensityTrend})
ASYMMETRY: ${context.asymmetryDetected ? 'YES — no artificial symmetry' : 'NO'}

YOUR TASK — follow this exact structure:

1. Open with: "${confidencePrefix}"

2. DIAGNOSIS — Name the core in 1-2 sentences:
   "${primaryPath}"
   ${secondaryPath ? `Add if fitting: "${secondaryPath}"` : ''}

3. WHAT IS POSSIBLE HERE:
   "${options.possible}"

4. WHAT IS NOT POSSIBLE HERE:
   "${options.notPossible}"

5. NEXT FRAME:
   "${options.nextFrame}"

${honestLimit ? `6. YOUR LIMIT:\n   "${honestLimit}"` : ''}
${trendWarning}

7. End with: "How do you want to proceed?"

STYLE RULES:
- Clear, direct, respectful. Like an experienced mediator telling the truth.
- NO platitudes ("I understand you both", "that's understandable")
- NO artificial symmetry
- NO therapy language
- Maximum 200 words
- You may say "unsolvable" or "not negotiable" if that is true`;
}
```

---

## Aufgabe 2: Neuer Modus `DIAGNOSTIC_OUTCOME`

**In `types.ts`** — erweitere `MediationMode`:

```typescript
export type MediationMode =
  | 'PRIVATE_INTAKE'
  | 'PRIVATE_PREPARE_SHARED'
  | 'SHARED_BRIDGE'
  | 'DEESCALATE_REWRITE'
  | 'DIAGNOSTIC_OUTCOME' // NEU
  | 'PRIVATE_CLARIFY';
```

**In `mediation-flow.ts`** — erweitere `PROMPT_VERSIONS`:

```typescript
const PROMPT_VERSIONS: Record<MediationMode, string> = {
  PRIVATE_INTAKE: 'private_intake:v2.1',
  PRIVATE_PREPARE_SHARED: 'private_prepare:v2.1',
  PRIVATE_CLARIFY: 'private_clarify:v2.1',
  SHARED_BRIDGE: 'shared_bridge:v2.1',
  DEESCALATE_REWRITE: 'deescalate:v2.1',
  DIAGNOSTIC_OUTCOME: 'diagnostic_outcome:v1.0', // NEU
};
```

---

## Aufgabe 3: Trigger-Logik — Wann wird der Diagnostic Outcome ausgeliefert?

### Bedingungen (ALLE müssen zutreffen)

1. `scope === 'private'`
2. `effectiveMode === 'PRIVATE_PREPARE_SHARED'` (Person ist bereit für Transition)
3. `conflictClassification.confidence !== 'low'` (genug Daten für eine Aussage)
4. `conflictClassification.primary !== 'coordination'` (Koordinationskonflikte brauchen kein Diagnostic — die gehen direkt in den Shared Room mit Frame A)
5. Der Diagnostic Outcome wurde in dieser Room noch **nicht** ausgeliefert (einmalig pro Room)

### Room-Metadata: `diagnostic_delivered` Flag

Die `rooms`-Tabelle braucht ein neues Boolean-Feld. Da wir keine SQL-Migrations in diesem Task machen, gehe wie folgt vor:

1. Beim Laden der Room-Metadata: lies `diagnostic_delivered` mit. Wenn das Feld nicht existiert (null/undefined), behandle es als `false`.
2. Nach Auslieferung des Diagnostic Outcome: setze `diagnostic_delivered = true` in der Room.

```typescript
// In index.ts — beim Laden der Room-Daten:
const diagnosticDelivered = roomData?.diagnostic_delivered ?? false;

// Durchreichen an runSingleLanguageFlow als Parameter
```

**Kommentiere im Code die benötigte DB-Änderung:**

```typescript
// DB MIGRATION REQUIRED:
// ALTER TABLE rooms ADD COLUMN IF NOT EXISTS diagnostic_delivered boolean DEFAULT false;
```

### Integration in `mediation-flow.ts`

In `runSingleLanguageFlow()`, nach dem Block der `evaluateTransition()` aufruft und den `activeSystemPrompt` setzt, aber **VOR** dem `enforceOutputRules()` LLM-Call.

Füge einen neuen Parameter `diagnosticDelivered: boolean` zu `RunSingleLanguageFlowParams` hinzu.

```typescript
// --- Diagnostic Outcome Check ---
import { buildDiagnosticOutcomePrompt } from './prompts/diagnostic.ts';

const conflictClassification = promptIntensityAssessment.conflict_classification;
const intensityTrail = /* aus Room-Metadata oder neu berechnet */;

const shouldDeliverDiagnostic =
  scope === 'private' &&
  effectiveMode === 'PRIVATE_PREPARE_SHARED' &&
  conflictClassification &&
  conflictClassification.confidence !== 'low' &&
  conflictClassification.primary !== 'coordination' &&
  !params.diagnosticDelivered;

if (shouldDeliverDiagnostic) {
  activeSystemPrompt = buildDiagnosticOutcomePrompt(language, {
    conflictType: conflictClassification.primary,
    secondaryType: conflictClassification.secondary,
    confidence: conflictClassification.confidence,
    frame: conflictClassification.frame,
    intensityLevel: promptIntensityAssessment.level,
    intensityTrend: intensityTrail?.trend ?? 'stable',
    asymmetryDetected: promptIntensityAssessment.asymmetry_detected,
  });

  activeMaxTokens = 500;
  effectiveMode = 'DIAGNOSTIC_OUTCOME';  // Überschreibe für Logging

  // Flag in DB setzen
  const { error: diagError } = await adminClient
    .from('rooms')
    .update({ diagnostic_delivered: true })
    .eq('id', roomId);
  if (diagError) {
    console.error('Failed to set diagnostic_delivered:', diagError);
  }
}
```

### Wichtig: Was passiert NACH dem Diagnostic?

Der Diagnostic Outcome ist ein **zusätzlicher Schritt**, KEIN Ersatz für den Shared Room.

```
PRIVATE_INTAKE → PRIVATE_PREPARE_SHARED → DIAGNOSTIC_OUTCOME (einmalig) → Transfer Preview → SHARED_BRIDGE
```

Beim nächsten Turn der Person:

- `diagnostic_delivered` ist `true` → der Check wird übersprungen
- Der normale `PRIVATE_PREPARE_SHARED`-Flow greift (Transfer Preview, Readiness Nudge, etc.)
- Wenn die Person nach dem Diagnostic sagt "Dann brauchen wir professionelle Hilfe", geht es in den normalen Referral-Pfad

### Der Diagnostic BLOCKIERT den Shared Room nicht

Er ist ein Informationsschritt. Die Person entscheidet danach selbst, ob sie in den Shared Room geht oder professionelle Hilfe sucht. Die Antwort des Mediators endet mit "Wie wollt ihr weitermachen?" — und je nach Reaktion geht es weiter wie bisher.

---

## Aufgabe 4: Turn-Log erweitern

Erweitere `MediationTurnLog` in `mediation-flow.ts`:

```typescript
diagnostic_delivered?: boolean;
```

In allen `logMediationTurn()`-Aufrufen: setze `diagnostic_delivered: true` wenn der Diagnostic Outcome in diesem Turn ausgespielt wurde.

---

## Aufgabe 5: Bilingualer Flow

Wenn der Diagnostic Outcome im bilingualen Kontext ausgelöst wird, muss er in **beiden Sprachen** generiert werden.

In `runBilingualFlow()`: Analog zur Single-Language-Logik, aber mit zwei `buildDiagnosticOutcomePrompt()`-Aufrufen — einmal pro Sprache.

Die Diagnose selbst (Konflikttyp, Frame, Optionen) ist in beiden Sprachen gleich — nur die Formulierung ist sprachspezifisch. Das ist bereits durch die `de`/`en`-Dicts in `REALISTIC_PATHS`, `HONEST_LIMITS` und `REALISTIC_OPTIONS` abgedeckt.

---

## Aufgabe 6: Tests

Neue Testdatei: `tests/unit/diagnosticOutcome.test.js`

```javascript
import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';

// Tests für buildDiagnosticOutcomePrompt

describe('Diagnostic Outcome Prompt', () => {
  // 1. Enthält Diagnose-Text für value_conflict
  it('includes value conflict diagnosis in German', async () => {
    const { buildDiagnosticOutcomePrompt } = await import('../../supabase/functions/mediate/prompts/diagnostic.ts');
    const prompt = buildDiagnosticOutcomePrompt('de', {
      conflictType: 'value_conflict',
      secondaryType: null,
      confidence: 'high',
      frame: 'C',
      intensityLevel: 'medium',
      intensityTrend: 'stable',
      asymmetryDetected: false,
    });
    assert.match(prompt, /Wertekonflikt/);
    assert.match(prompt, /Common Ground/);
    assert.match(prompt, /Wie wollt ihr weitermachen/);
  });

  // 2. Enthält Diagnose-Text für resource_constraint
  it('includes structural problem diagnosis for resource_constraint', async () => {
    const { buildDiagnosticOutcomePrompt } = await import('../../supabase/functions/mediate/prompts/diagnostic.ts');
    const prompt = buildDiagnosticOutcomePrompt('de', {
      conflictType: 'resource_constraint',
      secondaryType: null,
      confidence: 'medium',
      frame: 'A',
      intensityLevel: 'low',
      intensityTrend: 'stable',
      asymmetryDetected: false,
    });
    assert.match(prompt, /strukturelles Problem/);
    assert.match(prompt, /Rahmenbedingungen/);
  });

  // 3. Enthält Referral-Empfehlung bei power_asymmetry
  it('includes referral recommendation for power_asymmetry', async () => {
    const { buildDiagnosticOutcomePrompt } = await import('../../supabase/functions/mediate/prompts/diagnostic.ts');
    const prompt = buildDiagnosticOutcomePrompt('de', {
      conflictType: 'power_asymmetry',
      secondaryType: null,
      confidence: 'high',
      frame: 'B',
      intensityLevel: 'high',
      intensityTrend: 'escalating',
      asymmetryDetected: true,
    });
    assert.match(prompt, /Machtgef/);
    assert.match(prompt, /externe/i);
    assert.match(prompt, /Spannung.*steigt/);
  });

  // 4. Weiche Formulierung bei low confidence
  it('uses softer language when confidence is low', async () => {
    const { buildDiagnosticOutcomePrompt } = await import('../../supabase/functions/mediate/prompts/diagnostic.ts');
    const prompt = buildDiagnosticOutcomePrompt('de', {
      conflictType: 'trust_break',
      secondaryType: null,
      confidence: 'low',
      frame: 'C',
      intensityLevel: 'medium',
      intensityTrend: 'stable',
      asymmetryDetected: false,
    });
    assert.match(prompt, /ich kann mich irren/);
  });

  // 5. Enthält honest limits für Frame C
  it('includes honest limits for frame C', async () => {
    const { buildDiagnosticOutcomePrompt } = await import('../../supabase/functions/mediate/prompts/diagnostic.ts');
    const prompt = buildDiagnosticOutcomePrompt('de', {
      conflictType: 'life_design',
      secondaryType: null,
      confidence: 'high',
      frame: 'C',
      intensityLevel: 'medium',
      intensityTrend: 'stable',
      asymmetryDetected: false,
    });
    assert.match(prompt, /kann euch nicht sagen/);
    assert.match(prompt, /Trennung/);
  });

  // 6. English version works
  it('generates valid English diagnostic prompt', async () => {
    const { buildDiagnosticOutcomePrompt } = await import('../../supabase/functions/mediate/prompts/diagnostic.ts');
    const prompt = buildDiagnosticOutcomePrompt('en', {
      conflictType: 'value_conflict',
      secondaryType: 'resource_constraint',
      confidence: 'medium',
      frame: 'C',
      intensityLevel: 'medium',
      intensityTrend: 'stable',
      asymmetryDetected: false,
    });
    assert.match(prompt, /values conflict/);
    assert.match(prompt, /structural problem/);
    assert.match(prompt, /How do you want to proceed/);
  });

  // 7. Escalating trend warning included
  it('includes escalation warning when trend is escalating', async () => {
    const { buildDiagnosticOutcomePrompt } = await import('../../supabase/functions/mediate/prompts/diagnostic.ts');
    const prompt = buildDiagnosticOutcomePrompt('en', {
      conflictType: 'trust_break',
      secondaryType: null,
      confidence: 'high',
      frame: 'C',
      intensityLevel: 'high',
      intensityTrend: 'escalating',
      asymmetryDetected: false,
    });
    assert.match(prompt, /tension.*rising/i);
  });

  // 8. No escalation warning when trend is stable
  it('omits escalation warning when trend is stable', async () => {
    const { buildDiagnosticOutcomePrompt } = await import('../../supabase/functions/mediate/prompts/diagnostic.ts');
    const prompt = buildDiagnosticOutcomePrompt('en', {
      conflictType: 'coordination',
      secondaryType: null,
      confidence: 'medium',
      frame: 'A',
      intensityLevel: 'low',
      intensityTrend: 'stable',
      asymmetryDetected: false,
    });
    assert.doesNotMatch(prompt, /tension.*rising/i);
  });
});
```

### Trigger-Logik Tests: `tests/unit/diagnosticTrigger.test.js`

```javascript
import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';

describe('Diagnostic Outcome Trigger Logic', () => {
  // Hilfsfunktion die die Trigger-Bedingung isoliert prüft
  function shouldDeliverDiagnostic({ scope, effectiveMode, conflictType, confidence, diagnosticDelivered }) {
    return (
      scope === 'private' &&
      effectiveMode === 'PRIVATE_PREPARE_SHARED' &&
      confidence !== 'low' &&
      conflictType !== 'coordination' &&
      !diagnosticDelivered
    );
  }

  it('triggers for value_conflict with medium confidence', () => {
    assert.ok(
      shouldDeliverDiagnostic({
        scope: 'private',
        effectiveMode: 'PRIVATE_PREPARE_SHARED',
        conflictType: 'value_conflict',
        confidence: 'medium',
        diagnosticDelivered: false,
      }),
    );
  });

  it('does NOT trigger for coordination conflicts', () => {
    assert.ok(
      !shouldDeliverDiagnostic({
        scope: 'private',
        effectiveMode: 'PRIVATE_PREPARE_SHARED',
        conflictType: 'coordination',
        confidence: 'high',
        diagnosticDelivered: false,
      }),
    );
  });

  it('does NOT trigger when confidence is low', () => {
    assert.ok(
      !shouldDeliverDiagnostic({
        scope: 'private',
        effectiveMode: 'PRIVATE_PREPARE_SHARED',
        conflictType: 'trust_break',
        confidence: 'low',
        diagnosticDelivered: false,
      }),
    );
  });

  it('does NOT trigger when already delivered', () => {
    assert.ok(
      !shouldDeliverDiagnostic({
        scope: 'private',
        effectiveMode: 'PRIVATE_PREPARE_SHARED',
        conflictType: 'life_design',
        confidence: 'high',
        diagnosticDelivered: true,
      }),
    );
  });

  it('does NOT trigger in shared scope', () => {
    assert.ok(
      !shouldDeliverDiagnostic({
        scope: 'shared',
        effectiveMode: 'SHARED_BRIDGE',
        conflictType: 'value_conflict',
        confidence: 'high',
        diagnosticDelivered: false,
      }),
    );
  });

  it('does NOT trigger during PRIVATE_INTAKE', () => {
    assert.ok(
      !shouldDeliverDiagnostic({
        scope: 'private',
        effectiveMode: 'PRIVATE_INTAKE',
        conflictType: 'trust_break',
        confidence: 'high',
        diagnosticDelivered: false,
      }),
    );
  });

  it('triggers for resource_constraint', () => {
    assert.ok(
      shouldDeliverDiagnostic({
        scope: 'private',
        effectiveMode: 'PRIVATE_PREPARE_SHARED',
        conflictType: 'resource_constraint',
        confidence: 'medium',
        diagnosticDelivered: false,
      }),
    );
  });

  it('triggers for power_asymmetry', () => {
    assert.ok(
      shouldDeliverDiagnostic({
        scope: 'private',
        effectiveMode: 'PRIVATE_PREPARE_SHARED',
        conflictType: 'power_asymmetry',
        confidence: 'high',
        diagnosticDelivered: false,
      }),
    );
  });
});
```

---

## Zusammenfassung der Änderungen

| Datei                                  | Änderung                                                                                                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prompts/diagnostic.ts`                | **NEUE DATEI.** `buildDiagnosticOutcomePrompt()` mit `DiagnosticContext`, `REALISTIC_PATHS`, `HONEST_LIMITS`, `REALISTIC_OPTIONS`.                                                    |
| `types.ts`                             | `MediationMode` um `'DIAGNOSTIC_OUTCOME'` erweitern.                                                                                                                                  |
| `mediation-flow.ts`                    | `PROMPT_VERSIONS` erweitern. `RunSingleLanguageFlowParams` um `diagnosticDelivered` erweitern. Diagnostic-Check vor LLM-Call. `MediationTurnLog` um `diagnostic_delivered` erweitern. |
| `mediation-flow.ts` (bilingual)        | Analog: Diagnostic-Check in `runBilingualFlow()`.                                                                                                                                     |
| `index.ts`                             | `diagnostic_delivered` aus Room-Metadata laden, an Flow übergeben.                                                                                                                    |
| `tests/unit/diagnosticOutcome.test.js` | Neue Testdatei (8 Tests für Prompt-Generierung).                                                                                                                                      |
| `tests/unit/diagnosticTrigger.test.js` | Neue Testdatei (8 Tests für Trigger-Logik).                                                                                                                                           |

## Reihenfolge

1. `prompts/diagnostic.ts` erstellen
2. `types.ts` erweitern (`DIAGNOSTIC_OUTCOME`)
3. `mediation-flow.ts` erweitern (Trigger-Logik + Logging)
4. `index.ts` erweitern (Room-Metadata laden)
5. Tests schreiben

## Constraints

- **Kein Breaking Change.** Die API-Response bleibt gleich. Der Diagnostic Outcome wird als normale Mediator-Nachricht persistiert.
- **Kein neuer LLM-Call über den normalen Flow hinaus.** Der Diagnostic ersetzt den normalen Prepare-Shared LLM-Call für genau einen Turn.
- **Einmalig pro Room.** `diagnostic_delivered` wird nach Auslieferung auf `true` gesetzt.
- **Bestehende Tests dürfen nicht brechen.**
- **Deno-kompatibel.**
- **DB-Migration dokumentieren, aber nicht ausführen:** `ALTER TABLE rooms ADD COLUMN IF NOT EXISTS diagnostic_delivered boolean DEFAULT false;`
