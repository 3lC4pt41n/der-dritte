# Work Order — 5 fehlende Conversion-Funnel-Events

**Datum**: 2026-04-26
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: ✅ Done — umgesetzt durch Codex am 2026-04-26
**Phase**: pre-Phase-3 (Beta) — Beta-Voraussetzung, weil ohne diese Events Conversion-Drop-Diagnose unmöglich
**Priorität**: P1 (Beta-Blocker für Funnel-Insights)

---

## 0. Kontext

LAUNCH_DIAGNOSE 1.1 Analytics-Befund: aktuell 19 Frontend-Events + 2 Edge-Events = 21 total. Die Funnel-Tiefe reicht NICHT, um Conversion-Drop-Pfade zu diagnostizieren:

- **Onboarding**: nur `onboarding_completed`, kein `onboarding_started` → Drop-off im Onboarding-Flow nicht messbar
- **Invite/Two-Sided-Activation**: nur `room_created` (Inviter-Seite) und `room_joined` (Invitee-Seite), kein `invite_sent` → wir wissen nicht, wie viele Invites verschickt aber nie eingelöst werden
- **Paywall**: nur `paywall_viewed` → `purchase_completed`. Es fehlt `paywall_dismissed` (User schließt ohne Kauf), `package_selected` (User klickt auf ein Paket vor Kauf), `purchase_failed` (Kauf scheitert technisch)

5 neue Events, alle Frontend, mechanisch zu implementieren.

---

## 1. Goal

5 neue Track-Calls hinzufügen mit klaren Properties. Funnel-Diagnose vor Beta möglich.

---

## 2. Implementation

### 2.1 `onboarding_started`

**Code-Stelle**: `src/screens/OnboardingScreen.tsx`

Aktuell hat OnboardingScreen ein `useState(0)` für `currentIndex` (Step-Index). Beim ersten Mount track:

```typescript
import { useEffect } from 'react';
import { track } from '../lib/analytics';

// Innerhalb der Komponente:
useEffect(() => {
  track('onboarding_started');
}, []); // mount-only
```

**Properties**: keine. Reicht als Mount-Marker.

**Funnel-Position**: vor `onboarding_completed`. Beide bilden zusammen den Onboarding-Drop-Off-Funnel.

---

### 2.2 `paywall_dismissed`

**Code-Stelle**: `src/screens/PaywallScreen.tsx`

PaywallScreen hat aktuell `Alert.alert(...)` mit `navigation.goBack()` als Success-Callback (Z.46). Native Back-Button / Swipe-Gesture / `navigation.goBack()` als User-Cancel ist nicht getrackt.

**Pattern**: `useEffect` mit `navigation.addListener('beforeRemove')`. Wenn ScreenView verlassen wird OHNE dass `purchase_completed` getrackt wurde → das ist eine Dismiss.

```typescript
import { useEffect, useRef } from 'react';
import { useNavigation } from '@react-navigation/native';

// In der Komponente:
const purchaseCompletedRef = useRef(false);
const navigation = useNavigation();

// In handlePurchase nach success:
purchaseCompletedRef.current = true;
track('purchase_completed', { package_id: pkg.identifier }); // bestehend

// Listener:
useEffect(() => {
  const unsub = navigation.addListener('beforeRemove', () => {
    if (!purchaseCompletedRef.current) {
      track('paywall_dismissed');
    }
  });
  return unsub;
}, [navigation]);
```

**Properties**: keine zwingend. Optional `time_on_screen_ms` (mit `Date.now()` beim Mount und Dismiss). Codex entscheidet pragmatisch.

**Funnel-Position**: Conversion-Funnel — wer öffnet Paywall, kauft NICHT, verschwindet.

---

### 2.3 `package_selected`

**Code-Stelle**: `src/screens/PaywallScreen.tsx` Z.222 + Z.263

Aktuell: `<TouchableOpacity onPress={() => handlePurchase(pkg)}>`. Direkt VOR `handlePurchase(pkg)` einen Track-Call:

```typescript
const onPressPackage = (pkg: PurchasesPackageType) => {
  track('package_selected', { package_id: pkg.identifier, product_id: pkg.product.identifier });
  handlePurchase(pkg);
};

// im JSX:
<TouchableOpacity onPress={() => onPressPackage(pkg)}>
```

**Properties**: `package_id`, `product_id`.

**Funnel-Position**: zwischen `paywall_viewed` und `purchase_completed`. Erlaubt Pricing-Tier-Analyse: welches Paket wird häufig geklickt aber nicht gekauft (Bezahl-Friction)?

---

### 2.4 `purchase_failed`

**Code-Stelle**: `src/screens/PaywallScreen.tsx` `handlePurchase`-Funktion

`purchases.ts` `purchasePackage` returnt `{ success: false, error: 'cancelled' | <other> }`. `userCancelled === true` ist bereits separat behandelt → **kein Event**, weil bewusste User-Aktion. Bei JEDEM ANDEREN Fehler (Network, Store, Auth, etc.) → `purchase_failed`.

```typescript
const result = await purchasePackage(pkg);
if (result.success) {
  track('purchase_completed', { package_id: pkg.identifier });
  // ... bestehender Success-Pfad
} else if (result.error !== 'cancelled') {
  track('purchase_failed', {
    package_id: pkg.identifier,
    error_code: result.error,
  });
}
```

**Properties**: `package_id`, `error_code` (string aus `purchases.ts` errors).

**Funnel-Position**: Conversion-Drop. Erlaubt Diagnose von technischen Bezahl-Bugs (Store-Issue, Network, RevenueCat-Init-Problem).

---

### 2.5 `invite_sent`

**Code-Stellen**: ZWEI Pfade — Codex muss BEIDE tracken:

**Pfad A**: `src/screens/RoomSetupScreen.tsx`

- Z.62 `Clipboard.setString(formatInviteCodeForDisplay(...))` (Copy-Button)
- Z.70 `Share.share({...})` (Share-Sheet)

**Pfad B**: `src/screens/RoomOverviewScreen.tsx`

- Z.200 `handleCopyInviteCode` (Copy-Button auf Overview)
- Z.206 `handleShareInviteCode` (Share-Sheet auf Overview)

Track-Call mit `method`-Property:

```typescript
// nach Clipboard.setString:
track('invite_sent', { room_id, method: 'copy', source: 'setup_screen' /* oder 'overview' */ });

// nach Share.share resolved:
track('invite_sent', { room_id, method: 'share', source: 'setup_screen' /* oder 'overview' */ });
```

**Properties**: `room_id`, `method: 'copy' | 'share'`, `source: 'setup_screen' | 'overview'`.

**Funnel-Position**: Two-Sided-Activation-Funnel. `room_created (Inviter) → invite_sent → room_joined (Invitee, andere User)`. Erlaubt: "wie viele Invites verlinken zu Beitritten?"

**Caveat**: `Share.share` resolves auch wenn User den Share-Dialog wieder abbricht. Falls präzises Tracking gewünscht: `Share.share().then(result => result.action === 'sharedAction' && track(...))`. Codex pragmatisch entscheiden — für die meisten Funnels reicht "Share-Dialog geöffnet".

---

## 3. Testing

Bestehende Frontend-Test-Infrastruktur ist Maestro (E2E) + Unit-Tests in `tests/unit/`. Track-Calls sind nicht unit-testbar im klassischen Sinne (depends auf PostHog-Client-State).

**Pragmatischer Pfad**:

- Codex schreibt KEINEN automatisierten Test pro Event — wäre Mock-Overkill.
- **Manuelle Verifikation** durch Tim post-Merge: PostHog Live-Events anschauen, durch jeden Pfad einmal klicken (Onboarding-Start, Paywall öffnen + dismissen, Paket auswählen + canceln, Invite kopieren, Invite shared).
- Optional Codex: ein **Smoke-Test** in einem bestehenden Maestro-Flow, der bestätigt, dass die Events fired werden (PostHog hat `__test__`-Mode mit Network-Mocking — overkill für jetzt).

Empfehlung: **manuelle Verifikation post-Merge**.

---

## 4. Acceptance Criteria

- [x] `track('onboarding_started')` in `OnboardingScreen.tsx` Mount-useEffect
- [x] `track('paywall_dismissed')` in `PaywallScreen.tsx` via `beforeRemove`-Listener (nur wenn nicht `purchase_completed`)
- [x] `track('package_selected', { package_id, product_id })` in `PaywallScreen.tsx` vor `handlePurchase`
- [x] `track('purchase_failed', { package_id, error_code })` in `PaywallScreen.tsx` wenn `result.success === false && result.error !== 'cancelled'`
- [x] `track('invite_sent', { room_id, method, source })` in beiden Screens (RoomSetup + RoomOverview), beiden Aktionen (Copy + Share)
- [x] Typecheck + gezielter Lint der geänderten Dateien grün
- [x] Commit-/Finalbeschreibung listet alle 5 neuen Events + Properties + Code-Stellen

---

## 5. Out of Scope

- PostHog-Funnel-UI-Setup (separater Tim-Task / Hybrid-Work-Order)
- Bestehende Events ändern
- Server-side Pendants (z.B. invite_sent in extract-memory) — alle 5 sind Frontend-only
- Email-Hash (separater Work Order `2026-04-26_posthog-email-hash.md`)

---

## 6. Folge-Schritt: PostHog UI-Aufgabe für Tim

Nach Codex-Merge, in PostHog UI:

- 5 Events werden automatisch in PostHog Event-Definitions auftauchen (innerhalb Stunden nach erstem Trigger live)
- Tim verifiziert durch eigenen App-Walkthrough: Onboarding starten → abbrechen → einen anderen Paywall-Pfad triggern, etc.

---

## 7. Definition of Done

PR auf main, manuelle Tim-Verifikation in PostHog Live-View, alle 5 neuen Events sichtbar mit korrekten Properties.
