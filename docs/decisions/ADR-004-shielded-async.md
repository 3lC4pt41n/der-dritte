# ADR-004: Shielded Async als Feature innerhalb Async statt eigener Route

**Status:** Akzeptiert
**Datum:** 2026-03-25

## Kontext

„Shielded Async" ist ein Konzept: In ASYNC_SHARED Modus wird die schwächere Partei zusätzlich von hoher Emotionalität geschirmt. Das Mediator-Message wird „de-escalate" reformuliert, Wordings neutralisiert, Kritik in Bedürfnisse übersetzt.

Frühere Alternative: Shielded-Async als **separater TransitionMode**, mit eigenem Router, eigenem Prompt-Builder, eigener Logik.

**Problem:** TransitionModes werden komplexer (LIVE_SHARED, ASYNC_SHARED, SAFE_FRAME_REFERRAL, SHIELDED_ASYNC?). Jeder Mode braucht:

- Eigenes Prompt
- Eigener Router-Logic
- Testen und Fallunterscheidungen

Das vergrößert die Komplexität quadratisch.

**Code-Beweise:**

- `types.ts` (line 53): `TransitionMode = 'LIVE_SHARED' | 'ASYNC_SHARED' | 'SAFE_FRAME_REFERRAL'`
- `stage-routing.ts`: Router-Logik ist bereits komplexity-intensiv (lines 1-150+)
- `prompts/shared.ts` (lines 1-100): Prompt-Builder-Struktur

## Entscheidung

Shielded Async bleibt im ASYNC_SHARED Mode. Das Feature wird als **Filter-Logic im Async-Prompt** implementiert:

```javascript
if (asymmetryDetected && harmedParty) {
  applyDeescalateRewrite(); // neutral, needs-focused reformulation
  limitVocabularyIntensity();
  removeDirectCriticism();
} else {
  useBridgingVocabulary(); // standard async prompting
}
```

### Vorteile dieser Architektur

1. Einfacherer Router: `if (intensity >= medium) ASYNC_SHARED else LIVE_SHARED`
2. Prompt-Logic kontrolliert die Deeskalations-Subtilität
3. Asymmetrie wird als Feature innerhalb eines Modes, nicht als Mode selbst, behandelt
4. Testing ist fokussierter: "Does async-prompt shielding work?" vs. "Does SHIELDED_ASYNC route work?"

## Konsequenzen

### Positiv

- Weniger Modes = weniger Router-Komplexität
- Prompt-Logik ist leichter zu debuggen als Router-Logik
- Bessere Separation of Concerns: Routing entscheidet Timing, Prompting entscheidet Tone
- Asymmetrien sind Features, nicht Modes

### Negativ

- Async-Prompt wird komplexer (mehr Bedingungen)
- Debugging: schwerer zu tracen, welche Filter angewendet wurden
- Prompting-Performance könnte leiden (längere Conditionals im Prompt)
- Weniger explizit in code: nicht sofort klar, dass Shielding stattfindet

## Betroffene Dateien

- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/types.ts` (TransitionMode, TransitionDecision)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/prompts/shared.ts` (buildSharedBridgePrompt, buildDeescalateRewritePrompt)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/stage-routing.ts` (stage-selection logic)
