# ADR-001: Async-as-Default ab mittlerer Intensität

**Status:** Akzeptiert
**Datum:** 2026-03-25

## Kontext

Der Dritte unterstützt zwei Mediationsmodi: LIVE_SHARED (synchrone, echtzeit-Mediation) und ASYNC_SHARED (asynchrone Phasen mit Verarbeitungszeit). Synchrone Live-Mediation funktioniert nur bei niedrig-intensiven Konflikten. Bei mittlerer bis hoher Intensität benötigen Menschen Zeit, um ihre Gedanken zu ordnen, emotionale Reaktionen zu moderieren und ihre echten Bedürfnisse zu formulieren.

Ohne Verarbeitungszeit führt synchroner Druck zu:

- Reaktiven, nicht reflektierten Antworten
- Eskalation statt Verständigung
- Mechanischen Zusammenfassungen, die nicht echte Gefühle widerspiegeln

**Betroffene Code-Stelle:**

- `situation-gate.ts` (lines 26+): `ASYMMETRY_PATTERNS` definiert Power-Imbalance und Sicherheitssignale
- `types.ts` (line 53): `TransitionMode = 'LIVE_SHARED' | 'ASYNC_SHARED' | 'SAFE_FRAME_REFERRAL'`
- `stage-routing.ts`: Aufnahme von Intensitätsmetriken zur Router-Entscheidung

## Entscheidung

Wenn die erkannte IntensityLevel >= 'medium' ist, leitet der Dritte automatisch in ASYNC_SHARED-Modus statt in LIVE_SHARED.

- **Low:** LIVE_SHARED (unmittelbare Antwort)
- **Medium+:** ASYNC_SHARED (mit Verarbeitungspausen zwischen den Runden)

Diese Entscheidung wird in der TransitionDecision getroffen, nicht erst nach dem Konflikt manifesting.

## Konsequenzen

### Positiv

- Menschen haben Zeit, ihre echten Bedürfnisse zu identifizieren
- Weniger Reaktivität, mehr Klarheit
- Bessere Chancen auf substantielle Durchbrüche
- Schafft psychologischen "Raum" für vulnerable Themen (Vertrauensbruch, Scham)

### Negativ

- Längere Gesamtdauer des Mediationsprozesses
- Nutzer erwartet möglicherweise sofortige Lösungen
- Weitere Infrastruktur für Messaging-Queues nötig
- Asynchrone Dynamiken können auch zu Frustration führen, wenn Nutzer wartet

## Betroffene Dateien

- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/types.ts` (IntensityLevel, TransitionMode)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/situation-gate.ts` (Transition-Logik)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/stage-routing.ts` (Router-Integration)
