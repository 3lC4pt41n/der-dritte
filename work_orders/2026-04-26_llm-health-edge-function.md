# Work Order — `llm-health` Edge Function implementieren

**Datum**: 2026-04-26
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: ✅ Done — umgesetzt durch Codex am 2026-04-26, Commit `cd9c696`
**Phase**: pre-Phase-3 (Beta) — kein Phase-1-Blocker, aber Beta-Voraussetzung
**Priorität**: P2 (Beta-Setup, nicht Launch-Blocker)

---

## 0. Kontext

`supabase/functions/llm-health/` existierte als leerer Ordner seit 2026-03-18. CLAUDE.md listete sie als deployed Edge Function — sie hatte aber keinen Code. Dieser Work Order schließt die Lücke mit einer **lightweight** Health-Check-Function: ein einfacher GET-Endpoint, der den LLM-Provider live antippt und Status + Latenz zurückgibt.

Cron-Triggering (wer ruft die Function alle X Minuten auf?) ist **separater Schritt**, NICHT Teil dieser Work Order. Codex liefert den Endpoint; Tim entscheidet später, ob das per Sentry Cron, Pingdom, UptimeRobot, oder GitHub Actions Cron gepollt wird.

---

## 1. Goal

GET-Endpoint `/llm-health` der:

1. Den konfigurierten LLM-Provider mit minimalem Test-Prompt anpingt.
2. Latenz misst.
3. Errors strukturiert kategorisiert (Auth, Timeout, Rate-Limit, 5xx).
4. JSON-Status zurückgibt — geeignet für externe Monitoring-Tools.

**Nicht** Goal: Modell-Qualität testen, Reasoning-Korrektheit prüfen, Output validieren. Nur "kommt eine Response zurück, in welcher Latenz, mit welchem Status".

---

## 2. Implementation

### 2.1 Endpoint-Verhalten

- **Method**: GET (kein Auth, kein Body)
- **Pfad**: `/llm-health` (Supabase-default)
- **Optional Query**: `?include_model=true` → Modell-Name in Response inkludieren

### 2.2 Health-Check-Logik

```typescript
// Pseudo-Code
const start = performance.now();
const response = await fetch(LLM_API_URL, {
  method: 'POST',
  headers: { Authorization: `Bearer ${LLM_API_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    model: LLM_MODEL,
    input: [{ role: 'user', content: 'ping' }],
    max_output_tokens: 10,
    reasoning: { effort: 'none' }, // minimal cost
  }),
  signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
});
const latency_ms = Math.round(performance.now() - start);
```

- **Timeout**: `HEALTH_TIMEOUT_MS = 10_000` (10s — länger als Default LLM-Timeout, damit auch Slow-Provider-Cases sichtbar werden)
- **Reasoning-Effort**: `'none'` — günstigste Variante, reine Connectivity-Prüfung
- **`max_output_tokens`: 10** — minimale Kosten

### 2.3 Response-Format

**200 OK (gesund)**:

```json
{
  "status": "ok",
  "latency_ms": 432,
  "model": "gpt-5.4",
  "timestamp": "2026-04-26T17:30:00.000Z"
}
```

**503 Service Unavailable (LLM-Fehler)**:

```json
{
  "status": "error",
  "error_class": "auth_error" | "timeout" | "rate_limit" | "upstream_5xx" | "network" | "unknown",
  "latency_ms": 10000,
  "http_status": 401,
  "timestamp": "2026-04-26T17:30:00.000Z"
}
```

**500 Internal Error (Function selbst kaputt, z.B. fehlende ENV)**:

```json
{
  "status": "config_error",
  "error_class": "missing_env",
  "missing": ["LLM_API_KEY"],
  "timestamp": "..."
}
```

### 2.4 Error-Klassifikation

| HTTP / Fehler                     | `error_class`  |
| --------------------------------- | -------------- |
| `AbortError` / Timeout            | `timeout`      |
| HTTP 401, 403                     | `auth_error`   |
| HTTP 429                          | `rate_limit`   |
| HTTP 500-599                      | `upstream_5xx` |
| `TypeError`, Fetch-Network-Fehler | `network`      |
| Sonstiges                         | `unknown`      |

### 2.5 Sentry-Integration

- **Erfolg**: kein Sentry-Event (Noise vermeiden).
- **Fehler**: `captureException(err, { functionName: 'llm-health', error_class: ... })` über `_shared/sentry.ts`.
- **Nur bei `status: "error"`**: zusätzlich Sentry-Breadcrumb mit `latency_ms` für Trend-Analyse.

### 2.6 Caching (NICHT)

Keine In-Memory- oder Edge-Caches. Jeder GET ist ein echter Live-Check. Wenn Tim später einen Cache will (z.B. "Status max 30s alt"), kommt das in einem Folge-Work-Order.

---

## 3. Testing

Neue Test-Datei: `supabase/functions/llm-health/__tests__/health.test.ts`

Pflicht-Tests (Mock-fetch):

1. **Happy Path**: 200 OK von Provider → `status: "ok"`, `latency_ms` plausibel.
2. **Auth Error**: 401 → `status: "error"`, `error_class: "auth_error"`.
3. **Timeout**: AbortError → `status: "error"`, `error_class: "timeout"`.
4. **Rate Limit**: 429 → `status: "error"`, `error_class: "rate_limit"`.
5. **Missing ENV**: `LLM_API_KEY` undefined → `status: "config_error"`, HTTP 500.

---

## 4. Deployment

- Wird automatisch via `.github/workflows/supabase-deploy.yml` deployed (Trigger: Push auf `main` mit Pfad `supabase/**`).
- Nach Deploy: Tim ruft die URL einmalig auf, verifiziert 200 OK.
- URL wird in CLAUDE.md (Edge Functions Liste) bestätigt.

---

## 5. Acceptance Criteria

- [ ] `supabase/functions/llm-health/index.ts` existiert und exportiert `serve(...)` Handler
- [ ] GET-Request liefert `status: "ok"` mit `latency_ms` und `model`
- [ ] Alle 5 Test-Cases in `__tests__/health.test.ts` passen
- [ ] Sentry-Capture bei Fehlern, kein Sentry bei Success
- [ ] Deployment via CI grün
- [ ] CLAUDE.md "Bekannte Schulden": Eintrag `llm-health Phantom` entfernen, in Aktive-Sprint-Liste oder regulärer Function-Liste markieren

---

## 6. Out of Scope

- Cron-Triggering (Pingdom, GitHub Actions, Supabase Cron) — separater Folge-Work-Order
- Multi-Provider-Health-Check (Claude/Anthropic) — nach Phase 5 Multi-Provider-Roadmap
- Aggregation/Persistierung der Latency-Trends — gehört zu Mediation-Turn-Logs-Work-Order
- Cost-Tracking pro Health-Check — vernachlässigbar (`max_output_tokens: 10`, ~$0.0001/call)
- UI-Status-Page — Phase 5

---

## 7. Definition of Done

PR mit Code, Tests grün, deployed auf Production-Supabase, einmalig manuell von Tim verifiziert. Keine Native-Review-Pflicht (kein User-Content). Direkt-Merge zulässig.
