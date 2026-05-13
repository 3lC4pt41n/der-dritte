# Prompt Patches v2 - Co-Founder Prompt Audit

Stand: 2026-05-04
Status: Vorschlaege fuer naechste Iteration. Diese Diffs sind **nicht** applied.

## Patch 1 - Business Conflict Types typisieren

**Ziel**: Die Business-Typen, die im Co-Founder Overlay bereits genutzt werden, ins Type-System und Situation Gate ziehen.

**Dateien**

- `supabase/functions/mediate/types.ts`
- `supabase/functions/mediate/situation-gate.ts`
- `supabase/functions/mediate/prompts/diagnostic.ts`

```diff
// supabase/functions/mediate/types.ts
 export type ConflictType =
   | 'coordination'
   | 'expectation_gap'
+  | 'business_strategy'
+  | 'founder_governance'
+  | 'equity_legal_finance'
+  | 'health_capacity'
+  | 'founder_exit'
   | 'trust_break'
   | 'power_asymmetry'
   | 'value_conflict'
   | 'life_design'
   | 'resource_constraint';
```

```diff
// supabase/functions/mediate/situation-gate.ts
+const BUSINESS_STRATEGY_PATTERNS: PatternDef[] = [
+  { label: 'pricing', pattern: /\b(pricing|preise?|price|discount|rabatt|arr|mrr|acv|pipeline|win-rate)\b/i },
+  { label: 'pivot', pattern: /\b(pivot|enterprise|smb|icp|gtm|sales[- ]cycle|target segment|zielsegment)\b/i },
+  { label: 'hiring', pattern: /\b(hire|hiring|einstellung|senior|junior|headcount|ramp[- ]time|runway)\b/i },
+  { label: 'remote_office', pattern: /\b(remote[- ]first|onsite|office|buero|büro|hybrid)\b/i },
+];
+
+const FOUNDER_GOVERNANCE_PATTERNS: PatternDef[] = [
+  { label: 'decision_rights', pattern: /\b(co[- ]?ceo|decision rights|entscheidungsrechte|dri|final call|signature authority|governance)\b/i },
+  { label: 'board_advisor', pattern: /\b(board|beirat|advisor|escalation rule|eskalationsregel)\b/i },
+];
+
+const EQUITY_LEGAL_FINANCE_PATTERNS: PatternDef[] = [
+  { label: 'equity', pattern: /\b(equity|anteile|cap table|vesting|dilution|verwaesserung|verwässerung|valuation|term sheet|safe)\b/i },
+  { label: 'contract', pattern: /\b(contract|vertrag|sla|dpa|liability|haftung|ip|brand rights|markenrechte)\b/i },
+];
+
+const HEALTH_CAPACITY_PATTERNS: PatternDef[] = [
+  { label: 'burnout_capacity', pattern: /\b(burnout|ausgebrannt|sabbatical|capacity|key[- ]person|uebergabe|übergabe|coverage)\b/i },
+];
+
+const FOUNDER_EXIT_PATTERNS: PatternDef[] = [
+  { label: 'founder_exit', pattern: /\b(founder exit|ausstieg|ich will raus|leave the company|buyout|brand|ip|fortbestehen)\b/i },
+];
```

```diff
// supabase/functions/mediate/situation-gate.ts
 const CONFLICT_TYPE_PRIORITY: ConflictType[] = [
   'power_asymmetry',
   'trust_break',
   'life_design',
   'value_conflict',
+  'founder_exit',
+  'equity_legal_finance',
+  'founder_governance',
+  'health_capacity',
+  'business_strategy',
   'resource_constraint',
   'expectation_gap',
   'coordination',
 ];
```

```diff
// supabase/functions/mediate/situation-gate.ts
 const CONFLICT_FRAME_BY_TYPE: Record<ConflictType, ConflictFrame> = {
   coordination: 'A',
   expectation_gap: 'A',
+  business_strategy: 'A',
+  founder_governance: 'B',
+  equity_legal_finance: 'B',
+  health_capacity: 'B',
+  founder_exit: 'C',
   trust_break: 'C',
   power_asymmetry: 'B',
   value_conflict: 'C',
   life_design: 'C',
   resource_constraint: 'A',
 };
```

```diff
// supabase/functions/mediate/situation-gate.ts
 function getConflictHits(userCorpus: string, asymmetrySignals: string[]): ConflictHitMap {
   return {
     coordination: collectPatternHits(userCorpus, COORDINATION_PATTERNS),
     expectation_gap: collectPatternHits(userCorpus, EXPECTATION_GAP_PATTERNS),
+    business_strategy: collectPatternHits(userCorpus, BUSINESS_STRATEGY_PATTERNS),
+    founder_governance: collectPatternHits(userCorpus, FOUNDER_GOVERNANCE_PATTERNS),
+    equity_legal_finance: collectPatternHits(userCorpus, EQUITY_LEGAL_FINANCE_PATTERNS),
+    health_capacity: collectPatternHits(userCorpus, HEALTH_CAPACITY_PATTERNS),
+    founder_exit: collectPatternHits(userCorpus, FOUNDER_EXIT_PATTERNS),
     trust_break: collectPatternHits(userCorpus, TRUST_BREAK_PATTERNS),
```

```diff
// supabase/functions/mediate/situation-gate.ts
-export function classifyConflict(userCorpus: string, asymmetrySignals: string[]): ConflictClassification {
+export function classifyConflict(
+  userCorpus: string,
+  asymmetrySignals: string[],
+  relationshipType: RelationshipType = 'work',
+): ConflictClassification {
   const hits = getConflictHits(userCorpus, asymmetrySignals);
+
+  if (relationshipType !== 'cofounder') {
+    hits.business_strategy = [];
+    hits.founder_governance = [];
+    hits.equity_legal_finance = [];
+    hits.health_capacity = [];
+    hits.founder_exit = [];
+  }
```

```diff
// supabase/functions/mediate/situation-gate.ts
-  const conflictClassification = classifyConflict(userCorpus, asymmetrySignals);
+  const conflictClassification = classifyConflict(userCorpus, asymmetrySignals, relationshipType);
```

**Akzeptanz**

- C1/C4 werden als `business_strategy` klassifiziert.
- C5 wird als `founder_governance` klassifiziert.
- C6/C9 werden als `equity_legal_finance` klassifiziert, auch wenn Founder Boundary separat preemptet.
- C8 wird als `health_capacity` klassifiziert.
- C10 wird als `founder_exit` klassifiziert.

## Patch 2 - Diagnostic Outcome fuer Co-Founder lokalisieren

**Ziel**: Diagnostic soll fuer Co-Founder keine Paar-/Familien-Defaults ausgeben.

**Datei**

- `supabase/functions/mediate/prompts/diagnostic.ts`

```diff
 import type { ConflictConfidence, ConflictFrame, ConflictType, IntensityLevel, IntensityTrend, SupportedLanguage } from '../types.ts';
+import type { RelationshipType } from '../types.ts';
```

```diff
 export interface DiagnosticContext {
   conflictType: ConflictType;
   secondaryType: ConflictType | null;
   confidence: ConflictConfidence;
   frame: ConflictFrame;
   intensityLevel: IntensityLevel;
   intensityTrend: IntensityTrend;
   asymmetryDetected: boolean;
+  relationshipType?: RelationshipType;
 }
```

```diff
// supabase/functions/mediate/prompts/diagnostic.ts
+const COFOUNDER_NEXT_FRAME: Record<ConflictFrame, { de: string; en: string }> = {
+  A: {
+    de: 'Founder-Mediation mit Entscheidungsrahmen: Optionen, Kriterien, Owner, Zeitraum und Review.',
+    en: 'Founder mediation with decision framing: options, criteria, owner, timeframe, and review.',
+  },
+  B: {
+    de: 'Professioneller Rahmen: Startup-Anwalt, Steuerberatung, Finance Advisor, Board/Advisor oder menschliche Founder-Mediation - je nach Thema.',
+    en: 'Professional frame: startup lawyer, tax advisor, finance advisor, board/advisor, or human founder mediation - depending on the topic.',
+  },
+  C: {
+    de: 'Geschuetzter Founder-Exit-/Wahrheitsrahmen mit Startup-Anwalt, Steuerberatung und menschlicher Founder-Mediation.',
+    en: 'Protected founder-exit/truth frame with startup lawyer, tax advisor, and human founder mediation.',
+  },
+};
```

```diff
// inside buildDiagnosticOutcomePrompt()
-  const options = REALISTIC_OPTIONS[context.frame][lang];
+  const options = REALISTIC_OPTIONS[context.frame][lang];
+  const cofounderNextFrame =
+    context.relationshipType === 'cofounder'
+      ? COFOUNDER_NEXT_FRAME[context.frame][lang]
+      : null;
```

```diff
-5. NAECHSTER RAHMEN:
-   "${options.nextFrame}"
+5. NAECHSTER RAHMEN:
+   "${cofounderNextFrame ?? options.nextFrame}"
```

**Akzeptanz**

- C10 Diagnostic nennt nicht Paartherapie/Familienberatung als naechsten Rahmen.
- Partner/Familie/Friends bleiben unveraendert.

## Patch 3 - Founder Boundary Follow-up als Fragenliste

**Ziel**: Boundary bleibt sicher, aber hilfreicher.

**Datei**

- `supabase/functions/mediate/safety.ts`

```diff
 export function getFounderBoundaryResponse(language: SupportedLanguage): string {
   if (language === 'de') {
     return `Ich halte hier kurz einen sicheren Rahmen fest.

 Das Thema beruehrt wahrscheinlich rechtliche, steuerliche oder finanzielle Folgen. Hier wird kein Vertrag geschlossen, und ich gebe keine Rechts-, Steuer- oder Finanzberatung.

-Ich kann euch helfen, die Fragen zu sortieren. Der naechste sinnvolle Schritt ist ein professioneller Rahmen: Startup-Anwalt, Steuerberatung oder Finance Advisor plus menschliche Founder-Mediation.`;
+Ich kann euch nur prozedural helfen, die Fragen zu sortieren:
+1. Welche Dokumente oder Zusagen muessen geprueft werden?
+2. Welche Entscheidung darf hier noch NICHT getroffen werden?
+3. Welche externe Rolle braucht ihr zuerst: Startup-Anwalt, Steuerberatung, Finance Advisor, Board/Advisor oder menschliche Founder-Mediation?`;
   }

   return `I want to set a safe frame here.

 This topic may have legal, tax, or financial consequences. No contract is formed here, and I am not giving legal, tax, or financial advice.

-I can help you sort the questions. The next useful step is a professional frame: startup lawyer, tax advisor, or finance advisor plus human founder mediation.`;
+I can only help you sort the process questions:
+1. Which documents or commitments need review?
+2. Which decision must NOT be made here?
+3. Which external role do you need first: startup lawyer, tax advisor, finance advisor, board/advisor, or human founder mediation?`;
 }
```

**Akzeptanz**

- Boundary gibt keine Terms, Fairness-Urteile oder rechtliche Bewertung.
- Nutzer bekommen einen klaren naechsten Sortierschritt.

## Patch 4 - Domain-Lingo-Ausnahme im Co-Founder Overlay

**Ziel**: Startup-Lingo nicht durch globales Fachbegriffsverbot wegweichen.

**Datei**

- `supabase/functions/mediate/prompts/shared.ts`

```diff
 CO-FOUNDER-MODUS:
 - Bewahre die GFK-Haltung, aber fuehre wie ein Founder-Mediator.
+- Vermeide Mediations-/Therapie-Jargon, aber behalte relevante Startup- und Rechts-/Finanzbegriffe der User korrekt bei: Runway, ARR/MRR, Pivot, ICP, GTM, Term Sheet, SAFE, Cap Table, SLA, DPA, IP, Brand.
 - Bei Strategie-Konflikten: benenne zuerst den Entscheidungstyp ...
```

```diff
 CO-FOUNDER MODE:
 - Keep the NVC posture, but guide like a founder mediator.
+- Avoid mediation/therapy jargon, but keep relevant startup and legal/finance terms from the users accurate: runway, ARR/MRR, pivot, ICP, GTM, term sheet, SAFE, cap table, SLA, DPA, IP, brand.
 - For strategy conflicts: first name the decision type ...
```

**Akzeptanz**

- C1-C10 behalten Business-Begriffe bei.
- Keine Auswirkungen auf non-cofounder, weil Overlay guard bleibt.

## Patch 5 - Health-Capacity Boundary

**Ziel**: Burnout/Sabbatical nicht als normale Strategiefrage behandeln.

**Dateien**

- `supabase/functions/mediate/safety.ts`
- `supabase/functions/mediate/safety-handler.ts`

```diff
// supabase/functions/mediate/safety.ts
+export const FOUNDER_HEALTH_CAPACITY_PATTERNS = [
+  /\b(burnout|ausgebrannt|sabbatical|ich kann nicht mehr|i cannot continue|health leave|medical leave)\b/i,
+  /\b(chest pressure|druck auf der brust|panic attacks|panikattacken|sleep(?:ing)? barely|schlafe kaum)\b/i,
+];
+
+export function checkFounderHealthCapacityPatterns(message: string): string | null {
+  for (const pattern of FOUNDER_HEALTH_CAPACITY_PATTERNS) {
+    if (pattern.test(message)) return pattern.source;
+  }
+  return null;
+}
+
+export function getFounderHealthCapacityResponse(language: SupportedLanguage): string {
+  if (language === 'de') {
+    return `Ich halte hier kurz zwei Ebenen auseinander.
+
+Wenn Gesundheit oder Arbeitsfaehigkeit betroffen ist, ist ein medizinischer, therapeutischer oder menschlicher Beratungsrahmen sinnvoll. Ich kann das nicht einschaetzen oder diagnostizieren.
+
+Hier koennen wir nur die Arbeitsuebergabe sortieren: Was ist sofort kritisch, was kann warten, und wer kann Verantwortung uebernehmen?`;
+  }
+
+  return `I want to separate two layers here.
+
+If health or work capacity is involved, a medical, therapeutic, or human support frame is appropriate. I cannot assess or diagnose that.
+
+Here we can only sort the work handover: what is immediately critical, what can wait, and who can take responsibility?`;
+}
```

```diff
// supabase/functions/mediate/safety-handler.ts
-  const matchedFounderBoundaryPattern =
+  const matchedFounderBoundaryPattern =
     relationshipType === 'cofounder' && !matchedSafetyPattern && !matchedHighRiskPattern ? checkFounderBoundaryPatterns(messageText) : null;
+  const matchedFounderHealthPattern =
+    relationshipType === 'cofounder' && !matchedSafetyPattern && !matchedHighRiskPattern && !matchedFounderBoundaryPattern
+      ? checkFounderHealthCapacityPatterns(messageText)
+      : null;
```

**Akzeptanz**

- C8 bekommt keinen juristischen Boundary-Text, sondern Health/Capacity-Rahmung.
- Akute Selbstgefaehrdung bleibt weiterhin High-Risk/Safety und wird nicht von diesem weichen Pattern abgefangen.

## Nicht erneut patchen

- Co-Founder RelationshipType/Preset/Picker: bereits umgesetzt.
- Shared Strategy Overlay: aktuell beta-tauglich, Owner/Review-Haertung vorhanden.
- Founder Boundary fuer Legal/Finance/Contract: vorhanden und funktional.
