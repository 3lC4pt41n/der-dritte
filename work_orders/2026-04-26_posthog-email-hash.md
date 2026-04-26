# Work Order — PostHog: Email-Hash statt Klartext-Email

**Datum**: 2026-04-26
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: ✅ Done — umgesetzt durch Codex am 2026-04-26
**Phase**: pre-Phase-3 (Beta) — empfohlen vor Beta-Start, Privacy-Policy-Vorbereitung
**Priorität**: P2 (kein technischer Beta-Blocker, aber Compliance-Hebel — vereinfacht Privacy Policy in 1.2)

---

## 0. Kontext

`App.tsx` Z.67 + Z.114 ruft `identifyUser(session.user.id, { email: session.user.email ?? '' })` auf. PostHog-EU speichert die Klartext-Email als User-Trait. Befund aus LAUNCH_DIAGNOSE 1.1 Analytics:

> "Privacy-Policy-Pflicht: PostHog + Email-Speicherung muss explizit dokumentiert sein in 1.2 Compliance. Alternative: nur Hash der Email als trait, dann PostHog hat kein Klartext."

Diese Work Order entscheidet sich für den Hash-Weg. Begründung:

**Pro Hash**:

- Keine Klartext-PII bei einem Drittanbieter (PostHog) → einfachere Privacy Policy, weniger DSGVO-Risiko bei einem PostHog-Breach
- Persona-Identifizierung in PostHog bleibt funktional (Hash ist deterministisch, gleicher User → gleicher Hash)
- DSGVO-Datenexport vereinfacht (Email selbst ist in Supabase, PostHog hat nur Hash)

**Contra Hash (Tradeoff bewusst akzeptiert)**:

- Customer-Support-Lookup wird schwerer: Wenn ein User per Email schreibt, kann PostHog-Persona nicht direkt gefunden werden — man muss erst die Email hashen, dann in PostHog suchen. Lösung: kleines internes Helper-Skript oder Admin-Tool.
- Re-Identifikation einer Persona aus PostHog → Klartext-Email ist nicht möglich. Kein Reverse-Lookup. Akzeptiert.

---

## 1. Goal

`identify`-Aufrufe in `App.tsx` so umstellen, dass die Email als **SHA-256-Hash** an PostHog geht, nicht als Klartext.

---

## 2. Implementation

### 2.1 Hash-Helper anlegen

Neue Datei: `src/lib/identityHash.ts`

```typescript
import * as Crypto from 'expo-crypto';

/**
 * Hash an email address for use as a PostHog user trait.
 *
 * Uses SHA-256 with a fixed app-scope salt. Deterministic — the same email
 * always produces the same hash, so PostHog persona identity is preserved.
 *
 * Why hashed instead of plaintext: avoids storing PII at a third-party analytics
 * vendor. Customer-support lookups require running the same hash function on
 * the looked-up email and searching PostHog by hash.
 */
const SALT = 'der-dritte-posthog-v1';

export async function hashEmailForAnalytics(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return '';

  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${SALT}:${normalized}`);

  // Return short prefix for PostHog UI readability (still unique enough)
  // Full hash bleibt im Property — Prefix nur als Anzeige-Hint
  return digest;
}
```

**Begründung Salt**: verhindert Rainbow-Table-Lookup, falls jemand einen PostHog-Export erbeutet und versucht, gängige Emails zu reversen.

`expo-crypto` ist bereits dependency (`package.json` `expo-crypto: ~55.0.9`).

### 2.2 `App.tsx` umstellen

Beide identify-Calls (Z.67 + Z.114) anpassen:

**Vorher**:

```typescript
identifyUser(session.user.id, { email: session.user.email ?? '' });
```

**Nachher**:

```typescript
const emailHash = session.user.email ? await hashEmailForAnalytics(session.user.email) : '';
identifyUser(session.user.id, { email_hash: emailHash });
```

**WICHTIG**: Das Property heißt jetzt `email_hash`, nicht `email`. Damit ist klar dokumentiert, was drinsteht.

Der ursprüngliche Auth-State-Change-Pfad ist nicht async — Codex muss den umstellen oder Hash synchron-cachen. `expo-crypto` digest ist async. Pragmatischer Pfad: `useEffect` mit async-IIFE oder eigene `identifyWithEmailHash`-Helper-Function.

### 2.3 Migration bestehender PostHog-Daten

PostHog speichert die existierende `email`-Property auf den bestehenden Personas. Optionen:

- **Variante A (sauber)**: PostHog-API-Skript einmalig laufen lassen, `email`-Property auf allen bestehenden Personas auf `null` setzen. Tim-Aufgabe oder Codex-Folge-Skript.
- **Variante B (lazy)**: alte `email`-Properties bleiben auf bestehenden Personas. Neue Identifies setzen `email_hash`. Mit der Zeit veraltet die `email`-Property.
- **Variante C (Tim-Aufgabe)**: PostHog hat einen "Bulk Delete Property"-Button im Settings — damit `email` Property bei allen Personas löschen.

Default: **Variante C** (Tim-Aufgabe nach Codex-Merge). Ist UI-Klick, kein Codex-Auftrag.

### 2.4 Privacy-Policy-Implikation (Tim-Aufgabe nach Merge)

Privacy Policy Phase 1.2 Compliance: PostHog wird als Drittanbieter mit Verarbeitung von **gehashten Identitäts-Markern** dokumentiert, nicht mit Klartext-Email. Das macht den DSGVO-Abschnitt deutlich kürzer.

---

## 3. Testing

Neue Test-Datei: `tests/unit/identityHash.test.ts`

1. **Determinismus**: `hashEmailForAnalytics('foo@bar.de')` zweimal aufgerufen → gleicher Hash.
2. **Case-/Whitespace-Normalisierung**: `'  Foo@BAR.de  '` und `'foo@bar.de'` → gleicher Hash.
3. **Empty Input**: `hashEmailForAnalytics('')` → leerer String, kein Crash.
4. **Salt-Effekt**: Hash ist nicht trivial = nicht direkt SHA256 von Email-Klartext.
5. **Hash-Format**: 64 Hex-Chars (SHA-256).

---

## 4. Acceptance Criteria

- [x] `src/lib/identityHash.ts` existiert mit `hashEmailForAnalytics`-Export
- [x] `App.tsx` beide identify-Calls umgestellt auf `email_hash` (nicht `email`)
- [x] Async-Pfad sauber (kein dropped Promise, kein await-Race)
- [x] 5 Test-Cases in `tests/unit/identityHash.test.ts` grün
- [x] Commit-Hinweis dokumentiert: bestehende PostHog `email`-Properties bei Tim manuell löschen (UI-Aufgabe)

---

## 5. Out of Scope

- Migration bestehender PostHog-Personas (separater Tim-Aufgabe / Codex-Folge-Skript wenn nötig)
- Änderung an `traits` für anderes als Email (es gibt keine — nur Email wird heute durchgereicht)
- Backend-side identify (Edge-Functions schicken `distinctId` als `user.id` oder `room_id`, kein Email — bleibt unverändert)

---

## 6. Definition of Done

PR auf main, Tests grün, deployed via EAS-Update zum nächsten Release. Tim verifiziert in PostHog-Live-View: neue `identify`-Events haben `email_hash` und kein `email`. Tim löscht in PostHog UI die alten `email`-Properties auf bestehenden Personas (Bulk-Action).
