# Work Order — RevenueCat-Webhook: Sandbox-Filter

**Datum**: 2026-04-26
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: ✅ Done — umgesetzt durch Codex am 2026-04-26
**Phase**: pre-Phase-3 (Beta) — empfohlen vor TestFlight-Phase
**Priorität**: P1 (Beta-Blocker, weil TestFlight-Käufe sonst reale Tokens minten)
**⚠️ Konflikt-Hinweis**: Diese Work Order **und** `2026-04-26_webhook-refund-handling.md` editieren beide `supabase/functions/revenuecat-webhook/index.ts`. **Sequenziell** ausführen oder beide in einem Branch konsolidieren — sonst Merge-Konflikt-Risiko.

---

## 0. Kontext

`supabase/functions/revenuecat-webhook/index.ts` liest `event.environment` und schreibt es in Token-Transaction-Metadata (Z. 249, 297), filtert aber nicht. Konsequenz: TestFlight-Sandbox-Käufe und Google-Test-Lizenz-Käufe gehen durch denselben Webhook-Pfad wie Production-Käufe und minten **reale Tokens** im Production-Wallet.

Für Beta (TestFlight ab Phase 3) ist das ein konkretes Problem: Tims eigene Beta-Tester kriegen "echte" Tokens für Sandbox-Käufe. Das verzerrt:

- Token-Wallet-Statistiken
- PostHog-Conversion-Events
- RevenueCat-Dashboard-Mix von Test-/Real-Daten

---

## 1. Goal

Sandbox-Events früh skippen — **außer** wenn explizit per ENV erlaubt (für Tims eigene End-to-End-Tests gegen Staging/Test-Supabase).

---

## 2. Implementation

### 2.1 ENV-Flag

Neue ENV-Variable: `ALLOW_SANDBOX_WEBHOOK` (default: nicht gesetzt = false).

- **Production-Supabase**: nicht setzen → Sandbox-Events werden geskipped.
- **Staging/Test-Supabase**: `ALLOW_SANDBOX_WEBHOOK=true` → Sandbox-Events werden verarbeitet.
- **Lokal/Codex-Test**: per Test-Setup gesetzt.

### 2.2 Skip-Logik

In `index.ts` nach der User-/Product-Validierung (Z. 358-368), aber **vor** dem switch (Z. 374), einfügen:

```typescript
// Sandbox guard: only allow if explicitly enabled (e.g. on staging projects).
const allowSandbox = Deno.env.get('ALLOW_SANDBOX_WEBHOOK') === 'true';
if (event.environment === 'SANDBOX' && !allowSandbox) {
  console.log(`[webhook] Sandbox event skipped: ${event.type} | product=${event.product_id} | user=${userId}`);
  return jsonResp({ ok: true, skipped: true, reason: 'sandbox', environment: event.environment });
}
```

**Position bewusst gewählt**: nach Auth + User-Validation, damit:

- Auth-Verstöße auch im Sandbox-Pfad gemeldet werden (Sicherheits-Telemetrie).
- Unknown-User/Unknown-Product-Skips bleiben separat unterscheidbar.
- Skip-Reason `'sandbox'` ist klar von `'unresolvable_user'` und `'unknown_product'` getrennt.

### 2.3 Response-Format

200 OK mit Skip-Indikator:

```json
{ "ok": true, "skipped": true, "reason": "sandbox", "environment": "SANDBOX" }
```

RevenueCat erwartet 200 → kein Retry-Loop. Kein 4xx/5xx, weil das aus RC-Sicht einen Fehler signalisieren würde.

### 2.4 Logging

Sandbox-Skips als regulärer `console.log`, nicht `warn`/`error` — sind erwartetes Verhalten in Production.

---

## 3. Testing

Neue Tests in `supabase/functions/revenuecat-webhook/__tests__/sandbox-filter.test.ts`:

1. **Sandbox-Event ohne ALLOW**: `event.environment = 'SANDBOX'`, ENV nicht gesetzt → 200, `skipped: true, reason: 'sandbox'`. Keine `add_tokens_internal`-Calls.
2. **Sandbox-Event mit `ALLOW_SANDBOX_WEBHOOK=true`**: 200 OK, normale Verarbeitung läuft (z.B. Tokens werden gemintet).
3. **Production-Event (`environment = 'PRODUCTION'`)**: ENV nicht gesetzt → läuft normal durch. Keine Auswirkung.
4. **Production-Event mit `ALLOW_SANDBOX_WEBHOOK=true`**: läuft auch normal — der Flag erlaubt zusätzlich Sandbox, blockt aber nicht Production.
5. **Sandbox-Event mit unknown product**: durchläuft Sandbox-Skip oder unknown-product-Skip (Reihenfolge im Code beachten — Sandbox-Skip kommt nach Product-Resolution, also `unknown_product` würde zuerst greifen). Codex stellt sicher, dass das Verhalten dokumentiert ist.

---

## 4. Doku-Update

In `docs/operations/` (oder als README im `revenuecat-webhook/` Verzeichnis) dokumentieren:

- Welche ENV-Variablen der Webhook braucht (`REVENUECAT_WEBHOOK_SECRET`, `ALLOW_SANDBOX_WEBHOOK`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`).
- Production-Setup-Checklist: `REVENUECAT_WEBHOOK_SECRET` MUSS gesetzt sein, `ALLOW_SANDBOX_WEBHOOK` darf NICHT gesetzt sein.
- Staging-Setup-Checklist: beide Varianten möglich, je nach Test-Bedarf.

---

## 5. Acceptance Criteria

- [x] Sandbox-Skip-Block früh im Handler (nach User-/Product-Resolution, vor switch)
- [x] `ALLOW_SANDBOX_WEBHOOK` ENV liest sich korrekt (string === 'true')
- [x] Response-Format konsistent zu existierenden Skip-Pfaden (`{ ok: true, skipped: true, reason: '...' }`)
- [x] Alle 5 Test-Cases grün
- [x] Production-Setup-Hinweis dokumentiert (`ALLOW_SANDBOX_WEBHOOK` nicht setzen!)
- [x] CLAUDE.md "Bekannte Schulden": kein offener Eintrag `Sandbox-Events nicht gefiltert` vorhanden
- [x] Doku in `docs/operations/` aktualisiert

---

## 6. Out of Scope

- Trennung von Production-Apple-Sandbox vs. Production-Google-Sandbox (RevenueCat sendet `event.environment` einheitlich)
- Per-Product-Sandbox-Filter (zu komplex, kein Use-Case heute)
- Webhook-IP-Whitelisting (separater Härtungs-Schritt, wenn überhaupt — RC hat keine fixen Egress-IPs)

---

## 7. Definition of Done

PR auf `main`, Tests grün, deployed. Tim verifiziert in Supabase Production-Settings, dass `ALLOW_SANDBOX_WEBHOOK` NICHT gesetzt ist. TestFlight-Sandbox-Käufe minten danach keine Tokens mehr.

---

## 8. Risiko-Hinweis (Tim-Aufgabe)

**Vor Deploy**: prüfen ob aktuell noch laufende Beta-Tester (falls vorhanden) Sandbox-Käufe getätigt haben, die jetzt rückwirkend NICHT mehr verarbeitet werden würden. Diese sind ohnehin Pre-Beta, ein Reset des Token-Wallets (oder manuelle Bereinigung der `token_transactions`-Tabelle) ist die saubere Variante.
