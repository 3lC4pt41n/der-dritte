# ADR-003: Deep-Process-Hold statt sofortiger Verdichtung

**Status:** Akzeptiert
**Datum:** 2026-03-25

## Kontext

Der Dritte erkennt „deep-process" Signale: Vertrauensbruch, Scham, Intimität, Machtdynamiken. Diese Themen erfordern intensive Erkundung (PRIVATE_INTAKE), bevor eine Zusammenfassung für den gemeinsamen Raum sinnvoll ist.

Frühere Architektur: sobald `deep_process_active: true`, sofort nach 2-3 private Nachrichten zu PRIVATE_PREPARE_SHARED übergehen und eine Zusammenfassung verdichten.

**Problem:** Verdichtete Essences klingen mechanisch, wenn die emotionale Komplexität nicht vollständig durchgearbeitet wurde. Ein „Vertrauensbruch" in 3 Sätzen zusammengefasst kann re-traumatisieren, wenn die verletzt Person nicht ihre ganze Geschichte erzählt hat.

**Code-Beweise:**

- `stage-routing.ts` (line 21): `hasDeepProcessSignals()` exportiert
- `types.ts` (lines 86-93): `IntensityAssessment` mit `deep_process_active: boolean`
- `situation-gate.ts` (lines 26+): Pattern-Matching für trust_break, shame, sexualized_dynamics

## Entscheidung

Wenn `deep_process_active: true` UND `privateUserMessageCount < 4`:

- Bleiben in PRIVATE_INTAKE
- Keine Transition zu PRIVATE_PREPARE_SHARED
- Mindestens 4 User-Nachrichten sammeln, um hinreichende Tiefe zu sichern

Pseudocode:

```
if (deepProcessActive && messageCount < minDeepProcessMessages) {
  stayInMode(PRIVATE_INTAKE)
  skipTransition()
} else if (deepProcessActive && messageCount >= 4) {
  transitionTo(PRIVATE_PREPARE_SHARED)
}
```

## Konsequenzen

### Positiv

- Verhindert oberflächliche, verletzende Zusammenfassungen
- Menschen können ihre volle Geschichte erzählen
- Größere Wahrscheinlichkeit echter Heilung
- Mediator-Essences werden substanzieller und weniger "template-like"

### Negativ

- Längere private Phase (mehrere Runden)
- Nutzer könnte die Verzögerung als Desinteresse interpretieren
- Schwierig zu kommunizieren: "Wir halten inne, um wirklich zu verstehen"
- Schwachstelle: wie definiert man "4 Nachrichten"? (User vs. Mediator counts?)

## Betroffene Dateien

- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/stage-routing.ts` (shouldNudgeReadiness(), hasSelfClarificationSignals())
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/situation-gate.ts` (deepProcessSignals Pattern)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/types.ts` (IntensityAssessment.deep_process_active)
