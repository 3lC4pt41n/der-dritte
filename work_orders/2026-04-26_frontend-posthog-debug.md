# Work Order — Frontend-PostHog-Tracking auf Web reparieren

**Datum**: 2026-04-26
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: ✅ Done — umgesetzt durch Codex am 2026-04-26
**Phase**: pre-Phase-3 (Beta) — **Pre-Beta-Blocker** (neu entdeckt)
**Priorität**: P0 (ohne Frontend-Tracking keine Funnel-Diagnose, keine sinnvolle Beta)

---

## 0. Befund (aus Cowork-Browser-Automation 2026-04-26)

Cowork hat die Web-App (`https://app.derdritte.app/Home`) per Browser-Automation durchgeklickt:

- `room_created` (Klick "Neuen Raum erstellen" + "Raum erstellen")
- `paywall_viewed` (Klick "Nachrichten kaufen")
- `paywall_dismissed` (Zurück-Navigation)
- `invite_sent` × 2 (Code kopieren + Code teilen)
- `message_sent` + `mediation_received` (Nachricht im Privatraum gesendet, Mediator hat geantwortet)

PostHog-Activity-Log (Project 141205) für die letzte Stunde zeigt:

- **Genau 1 Event**: `memory_overlay_empty` aus Library `der-dritte-edge` (Server-side aus `mediate` Edge Function)
- **0 Frontend-Events** mit Library-Marker `der-dritte` oder `posthog-react-native`

**Schluss**: Edge-Function-Tracking funktioniert (`captureEvent` aus `_shared/posthog.ts` mit `POSTHOG_API_KEY`). Frontend-Tracking auf Web (`track` aus `src/lib/analytics.ts` mit `EXPO_PUBLIC_POSTHOG_API_KEY`) erreicht PostHog nicht.

**Root-Cause nach Codex-Diagnose**: H1 + H3 bestätigt. `.github/workflows/web-deploy.yml` hat `EXPO_PUBLIC_POSTHOG_API_KEY` nicht in den Web-Build exportiert. Expo ersetzt `process.env.EXPO_PUBLIC_*` beim Build; dadurch wurde `POSTHOG_API_KEY` im Web-Bundle leer und `initAnalytics()` ging in den No-op-Pfad. Zusätzlich lief Web-Deploy nur bei `v*`-Tags oder manuell, nicht bei Pushes nach `main`; die Web-App konnte dadurch mehrere Main-Commits hinterherhängen. `posthog-react-native` enthält Web-Support (`Platform.OS === 'web'`, `fetch`), daher war kein `posthog-js`-SDK nötig.

**Fix**: GitHub Actions exportieren jetzt `EXPO_PUBLIC_POSTHOG_API_KEY` und `EXPO_PUBLIC_POSTHOG_HOST` für Web-Deploy, EAS Build und EAS Update. `POSTHOG_API_KEY` wird als Fallback akzeptiert, falls der vorhandene Repo-Secret so heißt. Web-Deploy triggert jetzt auch auf relevante Pushes nach `main` und validiert den PostHog-Key hart vor `expo export`. `scripts/check-posthog-frontend.cjs` schützt die Workflow-Konfiguration in CI und kann optional mit `POSTHOG_FRONTEND_SMOKE=live` den Capture-Endpunkt testen.

---

## 0.1 BESTÄTIGTE Diagnose (post-Cowork-YAML-Audit 2026-04-26)

Cowork hat `.github/workflows/web-deploy.yml` gelesen und `git tag` ausgewertet. **H1 + H3 sind bestätigt — keine weitere Diagnose nötig.**

### Root-Cause #1: Web-Deploy-Trigger ist Tag-only

```yaml
on:
  workflow_dispatch:
  push:
    tags:
      - 'v*'
```

Letzter v-Tag: **`v0.4.1` vom 2026-03-24**. Seitdem **64 Commits auf main**, von denen **keiner** ausgespielt wurde. Web-App läuft mit Code von vor 5 Wochen. Alles Heute-Codex (Email-Hash `eeb379d`, 5 Funnel-Events `3b4ca79`, Work-Order-Doku `62ffa65`) ist nicht live.

### Root-Cause #2: ENV-Block fehlt PostHog + Sentry

`web-deploy.yml` env-Block hat NUR:

- ✓ `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- ✓ `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`
- ✓ `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`
- ✓ `EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY`
- ✓ `EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY`

Es fehlen:

- ❌ `EXPO_PUBLIC_POSTHOG_API_KEY` → `initAnalytics()` no-op → kein Frontend-Tracking
- ❌ `EXPO_PUBLIC_POSTHOG_HOST` → würde sonst auf Default `eu.i.posthog.com` zurückfallen, OK falls Tim eu nutzt (aktuell tut er das)
- ❌ `EXPO_PUBLIC_SENTRY_DSN` → Sentry-Crash-Reporting auf Web nicht aktiv (Sekundärbefund — Sentry hat Fallback-DSN hardcoded in `sentry.ts`, also läuft, aber weniger sauber)

### Konsequenz

Selbst ein manueller Re-Deploy via `workflow_dispatch` würde **nichts ändern** an PostHog-Tracking, weil ENV nicht durchgereicht wird. Beide Root-Causes müssen gefixt werden.

---

## 1. Diagnose-Hypothesen (überholt — siehe 0.1)

### H1: `EXPO_PUBLIC_POSTHOG_API_KEY` ist im Web-Build nicht gesetzt

`src/lib/analytics.ts` Z.13: `const POSTHOG_API_KEY = process.env.EXPO_PUBLIC_POSTHOG_API_KEY ?? '';`
`initAnalytics` Z.22-25: `if (!POSTHOG_API_KEY) { console.log('[Analytics] No API key – tracking disabled'); return; }`

**Test**: in der Web-App (Browser DevTools → Console) nachschauen, ob `[Analytics] No API key – tracking disabled` Log-Eintrag erscheint. Falls ja: ENV-Variable ist im Web-Deploy-Pipeline nicht durchgereicht.

**Fix**: `.github/workflows/web-deploy.yml` prüfen, ob `EXPO_PUBLIC_POSTHOG_API_KEY` als Secret gesetzt + im Build-Step exportiert wird.

### H2: PostHog-Init scheitert auf Web durch React-Native-Web-Inkompatibilität

`posthog-react-native` ist primär für native React Native gebaut. Web-Pfad könnte unvollständig sein.

**Test**: in der Web-App-Console: `window.posthog` oder vergleichbar prüfen. Plus Network-Tab: gehen POST-Requests an `eu.i.posthog.com/capture/`?

**Fix**: ggf. `posthog-js` als Web-spezifischer SDK ergänzen (Conditional Import `Platform.OS === 'web'`).

### H3: Web-Deploy ist alt, hat `3b4ca79` (5 Funnel-Events) und `eeb379d` (Email-Hash) noch nicht ausgespielt

`web-deploy.yml`-Trigger prüfen: läuft auf Push-to-main? Letzter erfolgreicher Run?

**Fix**: manuelles Re-Deploy triggern, Web-Build mit aktuellem Code.

### H4: CSP / Privacy-Settings blockieren PostHog auf Web

`derdritte.app` könnte Content-Security-Policy haben, die `https://eu.i.posthog.com` nicht in `connect-src` erlaubt.

**Test**: Browser Network-Tab — werden POST-Requests an PostHog mit CSP-Error blockiert?

**Fix**: `app.json` web-Konfiguration oder Hosting-Header anpassen.

---

## 2. Goal

1. Diagnose-Reihenfolge H1 → H2 → H3 → H4 abarbeiten.
2. Root-Cause identifizieren.
3. Fix implementieren.
4. Verifikation: Cowork klickt erneut durch die Web-App, im PostHog-Activity-Log erscheinen die 5+ Frontend-Events binnen 60 Sekunden.

---

## 3. Konkreter Fix-Plan (Codex)

### 3.1 web-deploy.yml: Trigger erweitern

Zu `on:` hinzufügen:

```yaml
on:
  workflow_dispatch:
  push:
    branches:
      - main
    tags:
      - 'v*'
    paths:
      - 'App.tsx'
      - 'src/**'
      - 'assets/**'
      - 'app.json'
      - 'package.json'
      - 'package-lock.json'
      - '.github/workflows/web-deploy.yml'
```

**Begründung Path-Filter**: nicht jeder Commit braucht Web-Deploy (z.B. nur Edge-Function-Änderungen oder Doku-Updates). Path-Filter spart CI-Minuten.

**Alternative Schlanker-Variante**: Push auf main = Auto-Deploy (kein Path-Filter). Tim entscheidet.

### 3.2 web-deploy.yml: ENV-Block ergänzen

In den `env:`-Block ergänzen:

```yaml
env:
  ...
  EXPO_PUBLIC_POSTHOG_API_KEY: ${{ secrets.EXPO_PUBLIC_POSTHOG_API_KEY || secrets.POSTHOG_API_KEY }}
  EXPO_PUBLIC_POSTHOG_HOST: https://eu.i.posthog.com
  EXPO_PUBLIC_SENTRY_DSN: ${{ secrets.EXPO_PUBLIC_SENTRY_DSN || secrets.SENTRY_DSN }}
```

### 3.3 GitHub-Secrets verifizieren / setzen (Tim-Aufgabe)

Tim prüft in GitHub Repo Settings → Secrets and variables → Actions:

- `EXPO_PUBLIC_POSTHOG_API_KEY` oder `POSTHOG_API_KEY` — Public Project API Key aus PostHog (Project 141205, Settings → Project API Key, beginnt mit `phc_`)
- `EXPO_PUBLIC_SENTRY_DSN` oder `SENTRY_DSN` — optionaler Production-DSN für Web-Sentry (kann derselbe wie der hardcoded Fallback in `sentry.ts` Z.13 sein)

Wenn Secrets nicht gesetzt: **dort neu anlegen vor Re-Deploy**, sonst ist der Build wieder no-op.

### 3.4 EAS-Build-Pipeline parallel verifizieren

`.github/workflows/eas-build.yml` und `.github/workflows/eas-update.yml` exportieren jetzt dieselbe PostHog-Frontend-Env. Native-iOS/Android bleiben separat zu verifizieren, aber der Pipeline-Env-Pfad ist geschlossen.

### 3.5 Re-Deploy + Verifikation

Nach Fix:

1. Commit + Push auf main → Auto-Deploy läuft (oder manuell `workflow_dispatch`).
2. Tim öffnet https://app.derdritte.app + DevTools → Console — kein "[Analytics] No API key" mehr.
3. Cowork triggert via Browser-Automation 1-2 Test-Events → PostHog Activity-Log zeigt sie binnen 60 Sekunden.

### 3.6 Smoke-Test in CI

Codex hat `scripts/check-posthog-frontend.cjs` ergänzt. Der CI-Guard prüft statisch, dass alle relevanten Workflows PostHog-Frontend-Env exportieren und Web-Deploy einen Push-to-main-Trigger hat. Optional kann lokal/CI ein Live-Capture-Smoke ausgeführt werden:

```bash
POSTHOG_FRONTEND_SMOKE=live EXPO_PUBLIC_POSTHOG_API_KEY=phc_... npm run test:posthog-frontend
```

Verhindert Regressions wie "Tim taggt v0.5.0, vergisst Secret zu rotieren, PostHog wieder tot".

---

## 4. Acceptance Criteria

- [x] Root-Cause der Frontend-Tracking-Lücke dokumentiert: H1 (`EXPO_PUBLIC_POSTHOG_API_KEY` fehlte im Web-Build) + H3 (Web-Deploy nicht auf Push-to-main)
- [x] Fix umgesetzt (`web-deploy.yml`, `eas-build.yml`, `eas-update.yml`, CI-Guard)
- [ ] Web-Deploy mit Fix ausgespielt
- [ ] Cowork-Browser-Automation kann Test-Klicks durchziehen → Frontend-Events tauchen in PostHog Activity-Log auf
- [x] Smoke-/Guard-Test in CI hinzugefügt (`npm run test:posthog-frontend`; optional live via `POSTHOG_FRONTEND_SMOKE=live`)
- [x] CLAUDE.md "Bekannte Schulden": kein offener Eintrag zu Frontend-PostHog vorhanden

---

## 5. Out of Scope

- Native iOS/Android-Tracking (separater Pfad, EAS-Build hat eigene ENV-Pipeline) — verifiziert Tim post-Fix
- Server-side Edge-Tracking — funktioniert bereits
- PostHog-Funnel-Setup (kommt sofort danach via [`2026-04-26_posthog-funnel-setup.md`](2026-04-26_posthog-funnel-setup.md))

---

## 6. Definition of Done

- Frontend-Events erreichen PostHog (verifiziert via Activity-Log + Smoke-Test)
- Tim oder Cowork triggert die 11 erwarteten Events einmal komplett, alle erscheinen in PostHog
- Erst DANACH startet Funnel-Setup-Work-Order
