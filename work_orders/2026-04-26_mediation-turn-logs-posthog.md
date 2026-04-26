# Work Order — Mediation-Turn-Logs in PostHog (server-side)

**Datum**: 2026-04-26
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: ✅ Done — umgesetzt durch Codex am 2026-04-26, Commit `d4d4cbc`
**Phase**: pre-Phase-3 (Beta) — Voraussetzung für brauchbare Beta-Diagnose
**Priorität**: P1 (Beta-Blocker)

---

## 0. Kontext

`logMediationTurn` (in `supabase/functions/mediate/mediation-flow.ts`) wird 4× pro Mediations-Call aufgerufen und schreibt strukturierte Daten via `console.info(`[mediation-turn-log] ${JSON.stringify(log)}`)`. Diese Logs landen ausschließlich in **Supabase Edge Function Logs** — kurze Retention, schwer durchsuchbar, keine Aggregation. Vor Beta unbrauchbar für Live-Diagnose ("Wieviele Sessions hatten heute `safety_flag: distress_pause`?", "Welche Modi haben höchste `intensity_peak`?").

Lösung: zusätzlicher `captureEvent`-Call (server-side PostHog) bei jedem `logMediationTurn`. Bestehender Console-Log bleibt unangetastet (Backup für Edge-Logs).

---

## 1. Goal

Bei jedem `logMediationTurn`-Aufruf wird zusätzlich ein PostHog-Event `mediation_turn` mit allen `MediationTurnLog`-Feldern als Properties gefired. Fire-and-forget, KEIN blocking auf den Mediator-Flow.

---

## 2. Implementation

### 2.1 Bestehende Helper

`_shared/posthog.ts` exportiert bereits `captureEvent({ distinctId, event, properties })` — fire-and-forget, no-op wenn `POSTHOG_API_KEY` fehlt. Code-Inspektion ergab: kein zusätzlicher Helper nötig.

### 2.2 Erweiterung von `logMediationTurn`

Aktuell (`mediation-flow.ts` Z. 76-80):

```typescript
const mediationTurnLogger = console.info.bind(console);

export function logMediationTurn(log: MediationTurnLog): void {
  mediationTurnLogger(`[mediation-turn-log] ${JSON.stringify(log)}`);
}
```

Erweitert:

```typescript
import { captureEvent } from '../_shared/posthog.ts';

const mediationTurnLogger = console.info.bind(console);

export function logMediationTurn(log: MediationTurnLog, distinctId: string): void {
  // Backup-Pfad: bleibt für Supabase Edge Logs
  mediationTurnLogger(`[mediation-turn-log] ${JSON.stringify(log)}`);
  // Strukturierter Pfad: PostHog (fire-and-forget)
  captureEvent({
    distinctId,
    event: 'mediation_turn',
    properties: { ...log, source: 'edge_mediate' },
  });
}
```

### 2.3 Distinct-ID-Strategie

PostHog-Events brauchen einen `distinctId`. Optionen, geordnet nach Präferenz:

1. **`user.id`** — wenn verfügbar in dem Code-Pfad (regulärer Mediate-Flow). Lässt sich mit Frontend-PostHog-Identity matchen → durchgängiges Funnel-Tracking.
2. **`room_id`** — wenn `user.id` nicht durchgereicht ist. Akzeptabel als Session-Marker.
3. **Anonymous fallback** — `'edge-anonymous'`. Nur als letzter Notnagel.

Codex prüft jeden der 4 `logMediationTurn`-Callsites (`mediation-flow.ts` Z. 569, 803, 942, 1102) und reicht den verfügbaren `distinctId` durch.

### 2.4 Field-Anpassungen

`MediationTurnLog` wird **unverändert** als PostHog-Properties durchgereicht. PostHog akzeptiert nested objects nicht ideal — alle Top-Level-Felder bleiben Top-Level. Wenn ein Feld ein Array ist (z.B. `intensity_signals: string[]`), bleibt es als Array — PostHog rendert das in der UI als JSON-Snippet, akzeptabel für Diagnose.

### 2.5 Property-Konventionen

- Alle bestehenden Felder von `MediationTurnLog` ohne Rename
- Zusätzlich: `source: 'edge_mediate'` (für Filterung, falls später weitere Quellen Events fired)
- Optional: `$timestamp` wird automatisch von PostHog gesetzt — kein manueller Eintrag nötig
- KEINE PII in Properties (kein `messageText`, kein User-Email — Compliance-relevant für PostHog-EU)

---

## 3. Testing

### 3.1 Erweiterung bestehender Tests

`supabase/functions/mediate/__tests__/` hat bisher keinen expliziten Logging-Test. Codex erstellt:

`__tests__/mediation-turn-log.test.ts`:

1. **Mock `captureEvent`**: `Deno.test`-Suite mit Spy auf den Import. Verify, dass bei `logMediationTurn` exakt 1 PostHog-Event mit `event: 'mediation_turn'` und passenden Properties gefired wird.
2. **Fire-and-forget**: Verify, dass auch wenn `captureEvent` einen Fehler wirft (Network-Error simuliert), `logMediationTurn` nicht throwed.
3. **Distinct-ID-Fallback**: Verify, dass `distinctId='edge-anonymous'` verwendet wird, wenn nichts durchgereicht ist (depends auf gewählte Strategie).
4. **Backup-Pfad bleibt**: Console-Output (`[mediation-turn-log]`-Prefix) wird weiterhin geschrieben.

### 3.2 Bestehende Tests nicht brechen

`safety-failsafe.test.ts`, `barrier-regression.test.ts`, etc. dürfen **nicht** brechen. Codex validiert lokal mit `deno test --allow-read --allow-env supabase/functions/mediate/__tests__/`.

---

## 4. PostHog-Setup (Tim-Aufgabe, nicht Codex)

Nach dem Codex-Merge richtet Tim in PostHog manuell ein:

- **Event-Definition**: `mediation_turn` als Custom Event registrieren
- **Saved Insights**: 3 Charts vorbereiten:
  1. Turns/Tag (Trend)
  2. Safety-Flag-Verteilung (Pie-Chart über `safety_flag`)
  3. Intensity-Peak-Histogramm
- **Dashboard**: "Der Dritte — Mediation Health" mit obigen 3 Charts

Nicht in dieser Work Order — Tim post-Merge.

---

## 5. Acceptance Criteria

- [ ] `mediation-flow.ts` `logMediationTurn` ruft zusätzlich `captureEvent` auf
- [ ] Alle 4 Callsites geben einen sinnvollen `distinctId` durch
- [ ] Neue Test-Datei `__tests__/mediation-turn-log.test.ts` mit 4 Test-Cases grün
- [ ] Bestehende Tests bleiben grün
- [ ] Keine PII in den Properties
- [ ] PR-Beschreibung enthält Diff-Summary + Hinweis auf Tim-Followup für PostHog-UI-Setup
- [ ] CLAUDE.md "Bekannte Schulden": Eintrag `Mediation-Turn-Logs nicht aggregiert` entfernen oder als done markieren

---

## 6. Out of Scope

- Frontend-PostHog-Events (gibt es schon, separater Pfad)
- Sentry-Integration für Turn-Logs (Sentry bleibt nur für Exceptions)
- Logflare/Logtail/Axiom-Variante (PostHog reicht — Tim hat keinen separaten Log-Sink)
- PII-Pipe wie `messageText` — explizit ausgeschlossen aus Compliance-Gründen
- Retention/Archivierung — PostHog regelt das standardmäßig (1 Jahr default in EU)

---

## 7. Definition of Done

PR gemerged, deployed, in PostHog Live-View kommen `mediation_turn`-Events an (Tim verifiziert manuell mit eigenem Test-Account in der App). Beta-Voraussetzung erfüllt.

---

## 8. Folge-Work-Order

Nach Erfolg dieser Work Order folgt eine kleine Codex-Aufgabe:

- **PostHog → CLAUDE.md / docs/operations**: Doku ergänzen wie das Event-Schema aussieht und wo es in PostHog zu finden ist. ~15 Min.
