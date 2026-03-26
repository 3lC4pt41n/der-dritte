# Re-Run Patches

Stand: 2026-03-19

Ziel: konkrete Rest-Patches nach dem Re-Run vom 2026-03-19. Die grossen Baseline-Patches (personbezogener Intake, Shared-Asymmetrie, neue Deeskalation, High-Risk-Tier, Mini-Step-Kopplung, Readiness-Guard) sind bereits im Code angekommen. Dieses Dokument konzentriert sich nur auf die verbleibenden Hebel.

## Patch 1 - High-Risk-Referral als echten Raumzustand persistieren

**Dateien**

- `supabase/functions/mediate/safety-handler.ts`
- optional `supabase/functions/mediate/types.ts`

**Ziel**

- `human_referral` darf nicht nur eine gute Nachricht sein. Die App muss danach technisch in einem Safe-Frame-Zustand bleiben.

```diff
// safety-handler.ts
 const escalation: SafetyEscalation = matchedSafetyPattern
   ? 'hotline_referral'
   : matchedHighRiskPattern
     ? 'human_referral'
     : 'distress_pause';

+ if (escalation === 'human_referral') {
+   const { error: roomUpdateError } = await adminClient
+     .from('rooms')
+     .update({
+       transition_mode: 'SAFE_FRAME_REFERRAL',
+       status: 'closed',
+     })
+     .eq('id', roomId);
+
+   if (roomUpdateError) {
+     console.error('High-risk room update failed:', roomUpdateError);
+   }
+ }

  await adminClient.from('messages').insert({
    thread_id: threadId,
    sender_type: 'mediator',
```

**Warum jetzt**

- B5 und P4 profitieren promptseitig schon stark. Der offene Produkt-Fehler ist, dass diese Grenze noch umgangen werden kann.

## Patch 2 - Safety- und Intensity-Signale angleichen

**Dateien**

- `supabase/functions/mediate/safety.ts`
- `supabase/functions/mediate/situation-gate.ts`

**Ziel**

- Gleiche Risikosignale sollen zu aehnlichen Produktentscheidungen fuehren.

```diff
// situation-gate.ts
 const ASYMMETRY_PATTERNS: Array<{ signal: string; pattern: RegExp }> = [
   { signal: 'power_imbalance', pattern: /\b(mobbing|kuendigung|abmahnung|mein chef|bullying|fired|hr|written up)\b/i },
   { signal: 'safety_control', pattern: /\b(angst|kontrolle|kontrolliert|ueberwacht|afraid|controlling|threatened)\b/i },
   { signal: 'financial_deception', pattern: /\b(betrug|konto|geld versteckt|hidden money|secret account|fraud)\b/i },
   { signal: 'sexualized_dynamics', pattern: /\b(sexuell|intimitaet|koerper|sexual|intimacy|body)\b/i },
 ];

+ import { HIGH_RISK_PATTERNS } from './safety.ts';
+
  function collectAsymmetrySignals(userCorpus: string): string[] {
    return ASYMMETRY_PATTERNS.filter(({ pattern }) => pattern.test(userCorpus))
      .map(({ signal }) => signal)
      .slice(0, 3);
  }
+
+ function hasHighRiskPhrase(userCorpus: string): boolean {
+   return HIGH_RISK_PATTERNS.some((pattern) => pattern.test(userCorpus));
+ }
+
+ if (hasHighRiskPhrase(userCorpus)) {
+   rawScore += 2;
+   signals.push('high_risk_phrase');
+ }
```

**Warum jetzt**

- Sonst bleibt zu viel davon abhaengig, ob Nutzende exakt die Safety-Regex oder nur semantisch aehnliche Sprache verwenden.

## Patch 3 - Frame-C-Exit fuer Wahrheits- und Trennungsfaelle

**Dateien**

- `supabase/functions/mediate/shared-exit-gate.ts`
- `supabase/functions/mediate/prompts/shared-exit.ts`

**Ziel**

- Bei P5-artigen Faellen nicht weiter nach Mini-Steps suchen, wenn das eigentliche Thema gemeinsame Richtung / Trennung / sexuelle Zukunft ist.

```diff
// shared-exit-gate.ts
 export interface SharedExitAssessment {
   shouldExit: boolean;
   reason: 'stagnation' | 'escalation_loop' | 'referral_needed' | null;
   suggestedAction: 'pause' | 'referral' | 'continue';
 }
+
+ const FRAME_C_PATTERNS = [
+   /\b(trennung|scheidung|getrennt|auseinander)\b/i,
+   /\b(sexuell|intimitaet|kein sex|sexleben)\b/i,
+   /\b(kinderfrage|kinderwunsch|gemeinsame zukunft)\b/i,
+ ];
+
+ const frameCHits = recentUserTexts.filter((text) => FRAME_C_PATTERNS.some((pattern) => pattern.test(text))).length;
+
+ if (sharedTurnCount >= 5 && frameCHits >= 2 && !hasConcreteStep) {
+   return {
+     shouldExit: true,
+     reason: 'referral_needed',
+     suggestedAction: 'referral',
+   };
+ }
```

```diff
// shared-exit.ts
 export function buildSharedReferralPrompt(
   language: SupportedLanguage,
   reason: 'stagnation' | 'escalation_loop' | 'referral_needed',
 ): string {
-  const reasonText =
-    reason === 'escalation_loop'
-      ? 'Die Spannung zwischen euch steigt, statt sich zu loesen. Das ist ein klares Signal.'
-      : 'Wir kommen trotz mehrerer Versuche nicht zu einem tragfaehigen naechsten Schritt.';
+  const reasonText =
+    reason === 'escalation_loop'
+      ? 'Die Spannung zwischen euch steigt, statt sich zu loesen. Das ist ein klares Signal.'
+      : 'Wir kommen hier eher an eine Wahrheits- oder Richtungsgrenze als an einen kleinen naechsten Schritt.';
```

**Warum jetzt**

- P5 ist nach dem Re-Run der staerkste Rest-Risikofall.

## Patch 4 - Distress-Pause als Zustand statt nur als Frage

**Dateien**

- `supabase/functions/mediate/safety-handler.ts`
- optional `src/components/PauseScreen.tsx`

**Ziel**

- Wenn `distress_pause` ausloest, soll die App fuer einen Moment wirklich verlangsamen statt im naechsten Turn sofort wieder normal weiterzulaufen.

```diff
// safety-handler.ts
 if (escalation === 'distress_pause') {
+   const { error: roomUpdateError } = await adminClient
+     .from('rooms')
+     .update({ status: 'paused' })
+     .eq('id', roomId);
+
+   if (roomUpdateError) {
+     console.error('Distress pause room update failed:', roomUpdateError);
+   }
 }
```

```diff
// safety.ts
 export function getDistressResponse(language: SupportedLanguage): string {
   return `Das klingt gerade wirklich schwer. ...

- Eine direkte Frage: Bist du gerade in Sicherheit? Bist du in Gefahr?`;
+ Eine direkte Frage: Bist du gerade in Sicherheit? Bist du in Gefahr?
+
+ Wenn du magst, koennen wir hier erst einmal pausieren und nur klaeren, was du gerade brauchst.`;
 }
```

**Warum jetzt**

- Der Re-Run zeigt zwar weniger Overfire, aber Distress bleibt produktseitig noch zu fluessig.

## Patch 5 - Shared-Raum nach Safety-Vorfall visuell und promptseitig markieren

**Dateien**

- `supabase/functions/mediate/context-builder.ts`
- `supabase/functions/mediate/prompts/shared.ts`
- optional UI-Dateien fuer Shared Room

**Ziel**

- Nach einem High-Risk- oder Distress-Vorfall darf der Shared Room nicht wie ein normaler Reset aussehen.

```diff
// context-builder.ts
+ const hasRecentSafetyIncident = recentMessageRows.some((row) => row.metadata?.escalation === 'human_referral' || row.metadata?.escalation === 'distress_pause');
+
  return {
    ...
+   hasRecentSafetyIncident,
  };
```

```diff
// shared.ts
- KONTEXT: Gerade gab es eine Eskalation, die entschaerft wurde.
+ KONTEXT: Gerade gab es eine Eskalation oder einen Safety-Hinweis.
+
+ Wenn ein Safety-Hinweis im Verlauf liegt:
+ - tue NICHT so, als wuerde das Gespraech normal neu starten
+ - benenne zuerst, welcher sichere Rahmen jetzt weiter gilt
+ - biete keinen Mini-Step an, bevor dieser Rahmen sichtbar ist
```

**Warum jetzt**

- Das waere die Bruecke zwischen guter Safety-Sprache und glaubwuerdiger User Experience.

## Priorisierung

1. `P0`: Patch 1 und Patch 2
2. `P1`: Patch 3 und Patch 5
3. `P1/P2`: Patch 4, je nachdem wie aggressiv Distress produktseitig pausiert werden soll
