# Work Order — PostHog Funnel-Setup (Cowork via Browser-Automation)

**Datum**: 2026-04-26 (revised: Cowork-Browser-Automation als Default)
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: **Cowork primär (via Claude-in-Chrome Browser-Automation)** — Tim sekundär (manuelles UI-Klicken) — Codex tertiär (PostHog-API-Skript, nur bei Versionierungs-Bedarf)
**Status**: 📥 Open
**Phase**: pre-Phase-3 (Beta) — Beta-Voraussetzung
**Priorität**: P1 (Beta-Voraussetzung — ohne Funnel-Insights kein brauchbarer Beta-Lernzyklus)

---

## 0. Default: Cowork klickt das in PostHog selbst durch

PostHog-Funnel-Setup ist Click-Through-UI-Arbeit. Cowork hat Browser-Automation-Tools (`mcp__Claude_in_Chrome__navigate`, `find`, `form_input`, `get_page_text`, etc.) — das ist genau wofür sie gebaut sind. Tim ist (zu Recht) faul für UI-Klicken, und Codex via API ist Token-Verschwendung für ein einmaliges Setup.

**Empfehlung**: Cowork macht's, sobald Codex-Work-Order [`2026-04-26_funnel-events-conversion.md`](2026-04-26_funnel-events-conversion.md) gemerged + deployed ist und die 5 neuen Events live in PostHog ankommen.

**Voraussetzungen** (Tim-Aufgabe, ~2 Min):

1. Chrome geöffnet mit aktiver PostHog-Login-Session (https://eu.posthog.com)
2. Claude-in-Chrome ist enabled in Cowork-Settings
3. Tim sagt Cowork: "los, mach die Funnels" — Cowork übernimmt von dort

---

## Variante A: Cowork via Browser-Automation (DEFAULT, empfohlen)

### A.1 Voraussetzung

- 5 neue Events aus Funnel-Events-Work-Order sind live in PostHog (mind. 1 Trigger pro Event sichtbar in Live-Events).
- Tim hat Chrome offen mit PostHog-Login.

### A.2 Vorgehen (Cowork-Skript, mental)

Pro Funnel:

1. `navigate` → `https://eu.posthog.com/insights/new`
2. `find` → "Funnel"-Tab klicken
3. Pro Step: Event-Picker öffnen, Event auswählen, Properties-Filter setzen wenn nötig
4. Time-Window-Slider auf gewünschten Tag-Wert setzen
5. Name eingeben (z.B. `Onboarding-Drop-Off`)
6. "Save" klicken

Nach allen 5: Dashboard "Der Dritte — Mediation Health" anlegen, alle 5 Insights pinnen.

### A.3 Robustheits-Strategie

- PostHog-UI ändert sich gelegentlich. Wenn Cowork einen Selektor nicht findet: Screenshot machen, Tim zeigen, kurz konsultieren, weitermachen.
- Bei Multi-Persona-Funnel (Funnel 2: Two-Sided-Activation) — wenn PostHog UI das nicht direkt hergibt: Cowork dokumentiert die Friction, splittet in zwei Single-Persona-Funnels, vermerkt im Dashboard.
- Cowork bestätigt nach Setup mit Screenshot oder `get_page_text` der Insight-URL, dass jeder Funnel sichtbar gespeichert wurde.

### A.4 Aufwand

10-20 Min Cowork-Browser-Zeit. Tim sitzt daneben, kann eingreifen wenn etwas hakt.

---

## Variante B: Tim klickt selbst (Backup)

Falls Browser-Automation hakt (PostHog-Update, Login-Probleme, Captcha) — Tim macht's per Hand. Die Funnel-Definitionen unten sind copy-paste-bar.

---

## Funnel-Definitionen (gilt für Variante A, B, C — derselbe Inhalt)

PostHog → Insights → New Insight → Funnel

#### Funnel 1: Onboarding

- **Name**: `Onboarding-Drop-Off`
- **Steps**:
  1. `signup_success`
  2. `onboarding_started`
  3. `onboarding_completed`
  4. `room_created`
  5. `message_sent`
- **Time-Window**: 7 Tage
- **Visualization**: Trends + Bar-Chart pro Step

#### Funnel 2: Two-Sided-Activation (Inviter → Invitee)

- **Name**: `Invite-To-Active-Pair`
- **Steps**:
  1. `room_created` (Inviter)
  2. `invite_sent` (Inviter, beliebige Methode)
  3. `room_joined` (Invitee — separate User-Identity)
  4. `message_sent (scope=shared)` (gemeinsamer Mediations-Start)
- **Time-Window**: 14 Tage
- **Properties-Filter**: keine — Match per `room_id`-Property
- **Caveat**: PostHog supports event-property-matching für Funnel-Steps, aber zwei verschiedene Users sind ein Multi-Persona-Funnel — eventuell extra Cohort-Definition nötig. Tim experimentiert in PostHog UI.

#### Funnel 3: Paywall-Conversion

- **Name**: `Paywall-Conversion`
- **Steps**:
  1. `paywall_viewed`
  2. `package_selected`
  3. `purchase_completed`
- **Optional Breakdowns**:
  - `package_id` (welches Paket gewinnt?)
  - `error_code` als Eskalationspfad zu `purchase_failed` (separater Funnel-Branch)
- **Time-Window**: 1 Tag (Paywall-Sessions sind kurz)

#### Funnel 4: Retention (PostHog-native)

- **Name**: `D7-Retention-Mediation-Active`
- **Type**: Retention-Insight (nicht Funnel)
- **Returning Event**: `mediation_received`
- **Cohort-Event**: `signup_success`
- **Periods**: 7 + 14 + 30 days

#### Funnel 5: R6 A/B (Memory)

- **Name**: `R6-Memory-A-B`
- **Type**: Trends mit Breakdown
- **Event**: `mediation_turn` (Edge-Event aus `mediation-flow.ts`)
- **Breakdown**: Feature-Flag `r6_memory_enabled` (PostHog ordnet automatisch zu)
- **Compare**: A-Group vs B-Group: `mediation_turn`-Count, `purchase_completed`-Rate, D7-Retention

### A.3 Dashboard

- **Name**: `Der Dritte — Mediation Health`
- **Insights** (5 obige Funnels) als Widgets pinnen
- **Auto-Refresh**: 1h
- **Permissions**: nur Tim (privat)

### Aufwand-Schätzung

- **Variante A (Cowork-Browser-Automation)**: 10-20 Min Cowork-Zeit, Tim sitzt daneben.
- **Variante B (Tim manuell)**: 15-30 Min Tim. Funnel 2 (Two-Sided) ist der trickigste — wenn Multi-Persona-Funnel-Setup in PostHog zu Friction führt: simple Variante mit nur Inviter-Track (Step 1+2) und separat ein Invitee-Track (Step 3+4) als zwei Insights.
- **Variante C (Codex-API-Skript)**: 1-2h Codex + 15 Min Tim ENV-Setup. Lohnt nur bei Versionierungs-Bedarf.

---

## Variante C (nur wenn explizit gewünscht): Codex schreibt PostHog-API-Skript

### C.1 Wann sinnvoll?

- Wenn Tim Staging + Production parallel pflegen will (Skript läuft pro Environment)
- Wenn Tim ein Team aufbaut und Funnel-Definitionen in Git versioniert haben möchte
- Wenn Funnels regelmäßig wachsen und Drift zwischen Doku und PostHog vermieden werden soll

### C.2 Implementation-Skizze

`scripts/posthog-funnel-setup.ts` (Deno-Script):

```typescript
// Pseudo-Code
const POSTHOG_API_KEY = Deno.env.get('POSTHOG_API_KEY_PERSONAL'); // Personal API Key, nicht Project-Key!
const POSTHOG_PROJECT_ID = Deno.env.get('POSTHOG_PROJECT_ID');
const POSTHOG_HOST = 'https://eu.posthog.com'; // ohne /capture/

const FUNNELS = [
  {
    name: 'Onboarding-Drop-Off',
    insight: 'FUNNELS',
    steps: ['signup_success', 'onboarding_started', 'onboarding_completed', 'room_created', 'message_sent'],
    funnel_window_days: 7,
  },
  // ... 4 weitere Funnels
];

for (const funnel of FUNNELS) {
  await fetch(`${POSTHOG_HOST}/api/projects/${POSTHOG_PROJECT_ID}/insights/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${POSTHOG_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: funnel.name,
      filters: {
        insight: funnel.insight,
        events: funnel.steps.map((event, i) => ({ id: event, order: i, type: 'events' })),
        funnel_window_days: funnel.funnel_window_days,
      },
    }),
  });
}
```

Codex schreibt die vollständige Variante mit Tests, Idempotenz (Update statt Create wenn schon vorhanden), und ENV-Doku.

**Aufwand**: Codex ~1-2h Code + Test-Setup. Tim ~15 Min ENV-Setup + manuelle Verifikation.

### C.3 Wann fragen wir Codex?

Tim entscheidet. Default ist Variante A (Cowork-Browser-Automation). Variante C nur wenn explizit Versionierung/Reproduzierbarkeit nötig.

---

## 1. Acceptance Criteria

### Wenn Variante A (Cowork-Browser-Automation, DEFAULT)

- [ ] Cowork hat 5 Funnels via Browser-Automation in PostHog angelegt
- [ ] Dashboard "Der Dritte — Mediation Health" mit 5 Funnel-Widgets gepinnt
- [ ] Tim macht einmaligen End-to-End-Walkthrough in der App, um Test-Daten zu erzeugen
- [ ] Cowork verifiziert per `get_page_text` oder Screenshot, dass jeder Funnel persistiert ist und Daten zeigt
- [ ] Bei Hängern: Cowork dokumentiert Friction-Punkte, fällt zurück auf Variante B (Tim manuell)

### Wenn Variante B (Tim manuell)

- [ ] 5 Funnels in PostHog UI angelegt mit oben genannten Names + Steps
- [ ] Dashboard "Der Dritte — Mediation Health" angelegt mit 5 Funnel-Widgets
- [ ] Tim macht einmaligen End-to-End-Walkthrough durch die App, um Test-Daten zu erzeugen
- [ ] Funnels zeigen ≥ 1 Trend nach Walkthrough → Setup verifiziert

### Wenn Variante C (Codex via API)

- [ ] `scripts/posthog-funnel-setup.ts` mit allen 5 Funnels
- [ ] ENV-Variablen dokumentiert (`POSTHOG_API_KEY_PERSONAL`, `POSTHOG_PROJECT_ID`)
- [ ] Idempotent (zweiter Lauf erstellt keine Duplikate)
- [ ] Test gegen PostHog-Mock oder Sandbox-Instanz
- [ ] PR-Beschreibung enthält: wie Skript laufen lassen, wann re-running nötig ist

---

## 2. Out of Scope

- Cross-Tool-Connectoren (PostHog → Sentry, PostHog → RevenueCat) — separater Schritt, optional Phase 5
- Custom-Properties-Mapping (z.B. Cohort-Building auf User-Eigenschaften) — kommt nach Beta-Daten
- E-Mail-Reports / Slack-Alerts (PostHog hat das, aber Phase 5)

---

## 3. Definition of Done

Tim sagt "ich seh die 5 Funnels mit Daten". Beta kann starten mit funktionsfähiger Conversion-/Onboarding-/Retention-Diagnose.
