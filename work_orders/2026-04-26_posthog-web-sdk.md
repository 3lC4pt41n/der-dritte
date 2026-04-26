# Work Order — PostHog Web-SDK + Navigation-Bug fixen

**Datum**: 2026-04-26 (zweite Bug-Schicht, entdeckt nach Codex' Web-Deploy-Fix `8717697`)
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: ✅ Done — umgesetzt durch Codex am 2026-04-26, Live-PostHog-Verifikation nach Deploy noch offen
**Phase**: pre-Phase-3 (Beta) — **P0 Pre-Beta-Blocker, zweite Schicht**
**Priorität**: P0 — ohne diesen Fix bleibt Frontend-Tracking auch mit ENV-Setup tot

---

## 0. Kontext (Cowork-Browser-Automation 2026-04-26 nach Codex `8717697`)

Cowork hat https://app.derdritte.app/Home neu geladen (hard reload nach Web-Deploy mit gefixten Secrets) und durch Klicks Test-Events provozieren wollen. **Network-Capture mit Filter `posthog`** zeigt:

- **GENAU 1 Request**: `OPTIONS https://eu.i.posthog.com/batch/` → 200
- **0 POSTs** an `eu.i.posthog.com/batch/` oder `/capture/` — auch nach **30 Sekunden** Wartezeit

Plus **Console-Errors** beim Page-Load:

```
useNavigationState error: Couldn't get the navigation state. Is your component inside a navigator?
useNavigation error: Couldn't find a navigation object. Is your component inside NavigationContainer?
```

Das `[Analytics] No API key – tracking disabled`-Log ist NICHT zu sehen — sprich `EXPO_PUBLIC_POSTHOG_API_KEY` ist im Web-Build vorhanden, PostHog-Init scheitert nicht an fehlendem Key.

## 0.1 Codex-Nacharbeit 2026-04-26

Codex hat H-W1 bestätigt und gefixt:

- Web nutzt jetzt `posthog-js` (`1.180.0`, bewusst gepinnt) statt `posthog-react-native`.
- Native iOS/Android nutzt weiter `posthog-react-native`.
- `src/lib/analytics.ts` kapselt beide SDKs hinter der bestehenden API (`track`, `identify`, `resetAnalytics`, Feature-Flags).
- `App.tsx` importiert/rendert den `PostHogProvider` nicht mehr; die App nutzt die zentralen Analytics-Wrapper direkt.

Codex hat H-W2 als Folge des React-Native-Providers identifiziert:

- `posthog-react-native/dist/PostHogProvider.js` rendert bei aktivem Screen-Autocapture einen `PostHogNavigationHook`.
- Dieser ruft `useNavigationState()` / `useNavigation()` auf.
- In der App lag der Provider außen um `AppNavigator`; damit lief der Hook außerhalb des `NavigationContainer` und erzeugte exakt die Cowork-Console-Errors.
- Source-Map-Diagnose war dafür nicht mehr nötig, weil der unminified Package-Code den Caller direkt belegt.

Zusätzlich wurde `PaywallScreen` von `useNavigation()` auf die Stack-`navigation`-Prop umgestellt. `paywall_dismissed` hängt damit nicht mehr an einem zusätzlichen Navigation-Hook.

Lokale Verifikation:

- `npm run typecheck` ✅
- `npm run test:posthog-frontend` ✅
- `npm run lint` ✅
- `npm run build:check` ✅
- `npx expo export --platform web --output-dir /tmp/der-dritte-web-export` ✅
- Web-Bundle-Check: keine `PostHogProvider`-/Navigation-Hook-Error-Marker im exportierten Web-Bundle ✅

---

## 1. Diagnose-Hypothesen

### H-W1: posthog-react-native ist auf Web nicht voll funktional

`posthog-react-native ^4.37.6` (in `package.json`) ist primär für native React Native gebaut. Der Web-Pfad macht zwar Init (siehst du am Preflight-OPTIONS), aber die Batch-Logik scheint nicht zu greifen. Das ist ein bekannter Issue-Bereich beim PostHog-React-Native-SDK.

**Verifikation**: Codex prüft im Browser-DevTools `window.posthog` oder vergleichbare globals. Schaut in der `posthog-react-native`-Source für `Platform.OS === 'web'`-Pfade.

**Lösung-Vorschlag**: **Conditional-Import-Pattern** wie bei `react-native-purchases` (in `src/lib/purchases.ts` Z.32-44):

- Native (iOS/Android): weiter `posthog-react-native`
- Web: separater Import von `posthog-js` (offizielles JS-SDK, voll Web-funktional)

Beide SDKs haben kompatible APIs (`identify`, `capture`, `getFeatureFlag` etc.), so dass `src/lib/analytics.ts` mit Platform-Switch sauber bleibt.

Alternative: nur `posthog-js` einsetzen (auch auf Native möglich, aber weniger optimiert). Oder: complete migration weg von `posthog-react-native`. Tim entscheidet.

### H-W2: Navigation-Errors brechen paywall_dismissed

Die zwei Console-Errors zeigen: eine Komponente nutzt `useNavigation`/`useNavigationState` **außerhalb** des `NavigationContainer`. Die Stack-Traces zeigen:

```
at https://app.derdritte.app/_expo/static/js/web/index-2d4a997cf28e4dbab9ef5942eb2507c4.js:1285:429
at v (...)
at co (...)
```

Das ist minified Code — Codex muss in Source-Maps den Caller identifizieren. Wahrscheinliche Kandidaten:

- `App.tsx` Hook-Aufruf vor `NavigationContainer`-Mount
- Eine globale Komponente außerhalb des Navigators (z.B. Onboarding, Auth-Modal, Sentry-ErrorBoundary)

**Konsequenz**: Wenn die Navigation-Errors einen Render-Throw machen, könnte das auch andere Effects in betroffenen Komponenten verhindern. Speziell `paywall_dismissed` (Codex-Implementation in PaywallScreen mit `navigation.addListener('beforeRemove')`) könnte still failen.

**Lösung**: Navigation-Hook-Aufrufe identifizieren und in den `NavigationContainer`-Subtree verschieben, oder mit Try-Catch/Conditional umrahmen.

---

## 2. Konkreter Fix-Plan

### 2.1 PostHog Web-SDK (H-W1)

**Default-Approach**: Conditional Import.

`package.json` ergänzen:

```json
"dependencies": {
  ...
  "posthog-js": "^1.180.0",
  "posthog-react-native": "^4.37.6"
}
```

`src/lib/analytics.ts` umbauen analog zu `purchases.ts`:

```typescript
import { Platform } from 'react-native';

let _client: any = null;

export function initAnalytics(): void {
  const apiKey = process.env.EXPO_PUBLIC_POSTHOG_API_KEY;
  if (!apiKey) {
    if (__DEV__) console.log('[Analytics] No API key – tracking disabled');
    return;
  }

  const host = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com';

  if (Platform.OS === 'web') {
    // Web: posthog-js (full web SDK, batched, retry, etc.)
    const posthog = require('posthog-js').default;
    posthog.init(apiKey, { api_host: host, person_profiles: 'identified_only' });
    _client = posthog;
  } else {
    // Native: posthog-react-native
    const PostHog = require('posthog-react-native').default;
    _client = new PostHog(apiKey, { host });
  }
}

// track(), identify(), reset(), getFeatureFlag(), isFeatureEnabled() — alle wrapper, prüfen _client und API-Differenzen
```

**Wichtig**: API-Differenzen zwischen den zwei SDKs:

- `posthog-js`: `posthog.capture(eventName, properties)` ↔ `posthog-react-native`: `client.capture({ event, properties, distinctId })`
- `posthog-js`: `posthog.identify(distinctId, traits)` ↔ `posthog-react-native`: `client.identify(distinctId, traits)`

Codex muss den Wrapper sauber machen, damit `track()` / `identify()` Aufrufe in `App.tsx`, `useChatRoom.ts`, etc. unverändert bleiben.

### 2.2 Navigation-Bug (H-W2)

Schritt 1: **Source-Maps aktivieren** für minified Bundle:

- `npx expo export --platform web --output-dir dist --source-maps` oder via Build-Config
- Codex liest die Map, findet den Caller der `useNavigation`-Errors

Schritt 2: **Caller identifizieren und fixen**:

- Wenn es `App.tsx` ist (Hook außerhalb `NavigationContainer`): in einen Child-Component verschieben.
- Wenn es eine Modal-Komponente ist (z.B. `ConfirmActionModal`, `MemoryConsentModal`): `useNavigation()` mit `useNavigation<...>()` oder `useNavigationContainerRef` nutzen, oder in `useEffect` mit Guard.

Schritt 3: **`paywall_dismissed`-Implementation absichern**:

```typescript
// PaywallScreen.tsx
let navigation: ReturnType<typeof useNavigation> | null = null;
try {
  navigation = useNavigation();
} catch {
  navigation = null;
}

useEffect(() => {
  if (!navigation) return;
  const unsub = navigation.addListener('beforeRemove', () => { ... });
  return unsub;
}, [navigation]);
```

Auch wenn Navigation-Errors gefixt sind: Try-Catch macht den Track-Pfad robust.

### 2.3 Verifikation post-Fix

1. Codex pusht Fix, web-deploy.yml triggert auto, Cloudflare deployed.
2. Cowork lädt https://app.derdritte.app neu (hard reload).
3. Cowork klickt "Nachrichten kaufen" → wartet 30s.
4. Network-Tab: muss POST an `eu.i.posthog.com/batch/` zeigen, nicht nur OPTIONS.
5. PostHog Activity-Log: muss `paywall_viewed` mit Library `web` zeigen.
6. Console muss frei von `useNavigation`-Errors sein.

---

## 3. Acceptance Criteria

- [x] `posthog-js` als dependency hinzugefügt (`1.180.0` gepinnt)
- [x] `src/lib/analytics.ts` mit Platform-Switch (Native vs Web), bestehende API (`track`, `identify`, etc.) unverändert
- [x] Navigation-Errors aus der Console gefixt (Caller identifiziert: `posthog-react-native` Provider-Autocapture außerhalb `NavigationContainer`)
- [x] `paywall_dismissed`-Implementation robust gemacht (`PaywallScreen` nutzt Stack-`navigation`-Prop statt `useNavigation`-Hook)
- [ ] Web-Smoke-Test: nach Klick durch Web-App kommen Track-Events innerhalb 30s in PostHog Activity an
- [ ] Cowork-Browser-Automation kann Frontend-Events triggern und PostHog zeigt sie
- [x] CLAUDE.md "Bekannte Schulden": kein offener Eintrag zu Frontend-PostHog-Tracking vorhanden

---

## 4. Out of Scope

- Native iOS/Android-Tracking-Verifikation: separater Tim-Test post-Fix mit neuem EAS-Build
- Migration aller bestehenden PostHog-Identitäten: bestehende Personas haben evtl. Mix aus alten und neuen Library-Markern, Toleranz akzeptiert
- Komplette Migration weg von `posthog-react-native`: nur falls nötig, aktuell Conditional Import als Default-Lösung

---

## 5. Risiko-Hinweis

Wenn die `useNavigation`-Errors nicht in Codex' Codebase liegen (sondern in einer Library-Komponente), kann der Fix eine neue Lib-Version brauchen. Codex dokumentiert dann den Caller und gibt Tim eine Entscheidung: Lib-Update vs. Workaround.

---

## 6. Definition of Done

POST an `eu.i.posthog.com/batch/` mit Status 200 nach Cowork-Test-Klick. PostHog Activity-Log zeigt das Event mit Library-Marker (z.B. `web`, `posthog-js`, `der-dritte-web` o.ä.). Erst DANACH ist Funnel-Setup-Work-Order (`2026-04-26_posthog-funnel-setup.md`) wieder ausführbar.
