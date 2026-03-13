# Audit v3: Punkt-für-Punkt Abgleich gegen 10/10-Checkliste

**Datum:** 13. März 2026
**Repo-Stand:** Nach zweiter Codex-Nacharbeit

---

## Codex-Änderungen: v2 war 8/10 — Checkliste für 10/10

### 1. Orphaned Hooks entfernen ✅ ERLEDIGT

`useMediation.ts`, `useMessages.ts`, `useRoom.ts` — alle drei gelöscht. Das gesamte `src/lib/mediation/`-Verzeichnis (engine.ts, guardrails.ts, index.ts) ist ebenfalls entfernt. Die Dateiliste ist jetzt sauber: nur noch Hooks die tatsächlich verwendet werden (`useChatRoom.ts`, `usePurchases.ts`).

### 2. engine.ts + mediation/ entfernen ✅ ERLEDIGT

Komplett weg. Keine toten Exporte mehr, keine deprecation stubs, keine verwaisten Guardrail-Kopien client-seitig.

### 3. Doppelten getUser()-Call eliminieren ✅ ERLEDIGT

Der `sendMessage`-Flow nutzt jetzt `sendMessageFlow.ts` (Zeile 84–87): Wenn `context.currentUserId` bereits gesetzt ist, wird `resolveUserId` gar nicht erst aufgerufen. Nur wenn null, wird die API kontaktiert. Der doppelte Call ist beseitigt.

### 4. scrollToEnd robust machen ✅ ERLEDIGT

Beide Screens (Private + Shared) nutzen jetzt `onLayout={scrollToBottom}` + `onContentSizeChange={scrollToBottom}` statt `setTimeout(100)`. Die `scrollToBottom`-Funktion nutzt `requestAnimationFrame` statt einen festen Timer. Sauber.

### 5. Error Boundary für Chat-Screens ✅ ERLEDIGT

Neue Komponente `ScreenErrorBoundary.tsx` — ein Class-Component Error Boundary mit:

- `getDerivedStateFromError` für State-Update
- `componentDidCatch` mit `console.error` für Logging
- Retry-Button mit `key`-basiertem Remount (Zeile 179 in PrivateRoom: `key={boundaryKey}`)
- i18n-Keys `errorBoundary.chatTitle`, `errorBoundary.chatMessage`, `errorBoundary.retry` in allen 6 Sprachen
- testID-Prefix für E2E-Tests

Beide Screens (Private + Shared) wrappen ihren Content in `<ScreenErrorBoundary>`.

### 6. Unit-Tests für useChatRoom / sendMessageFlow ✅ ERLEDIGT

`tests/unit/sendMessageFlow.test.js` — 7 Tests mit Node.js `test` + `assert`:

| Test                                | Pfad                                                                      | Status |
| ----------------------------------- | ------------------------------------------------------------------------- | ------ |
| read_only bei pausiertem Room       | `readOnlyReason: 'paused'`                                                | ✅     |
| empty bei Whitespace-Nachricht      | `messageText: '   '`                                                      | ✅     |
| no_tokens wenn Kontingent leer      | `canSendMessage → false`                                                  | ✅     |
| sent mit Rewrites im Shared Scope   | Happy path + Rewrite-Parsing                                              | ✅     |
| sent ohne Rewrites im Private Scope | parseSuggestedRewrites wird nicht aufgerufen                              | ✅     |
| error + Rollback bei DB-Fehler      | `persistUserMessage → throw` → Nachricht entfernt, Text wiederhergestellt | ✅     |
| currentUserId wird wiederverwendet  | `resolveUserId` wird übersprungen wenn ID vorhanden                       | ✅     |
| Token-Warning-Callback              | `consumeToken → false` → `onTokenConsumeWarning` gefeuert                 | ✅     |

Die Architektur ist bemerkenswert: `executeSendMessageFlow` ist eine reine Funktion mit injizierten Dependencies (`context`, `dependencies`, `mutations`) — kein React nötig zum Testen, kein Mocking von Hooks. Sehr gut testbar.

**Bewertung: 10/10** ✅

---

## Supabase-Anbindung: v2 war 8/10 — Checkliste für 10/10

### 1. Migration-History bereinigen ⚠️ TEILWEISE

Die CI-Workflow hat sich verbessert: Statt stiller Unterdrückung von Drift-Fehlern gibt es jetzt eine aktive `migration repair`-Strategie (Zeile 42–48 in supabase-deploy.yml): Bei Out-of-Order-Drift werden Versionen 001–004 als `applied` markiert und mit `--include-all --yes` erneut gepusht. Das ist robuster als vorher.

Aber: Die 3 Placeholder-Migrations existieren vermutlich noch lokal. Das ist ein einmaliger manueller Bereinigungsschritt, den nur du am Projekt ausführen kannst (`supabase db pull`). Kein Codex-Problem.

**Bewertung: 8/10** (Verbesserung, aber einmalige manuelle Bereinigung steht noch aus)

### 2. Deno-Imports aktualisieren ✅ ERLEDIGT

Edge Function aktualisiert:

- `std@0.177.0` → `std@0.224.0` ✅
- `supabase-js@2.45.0` → `supabase-js@2.49.0` ✅

### 3. Safety-Response lokalisieren ✅ ERLEDIGT

`SAFETY_RESPONSES` ist jetzt ein `Record<SupportedLanguage, string>` mit korrekten lokalen Hotline-Nummern:

| Sprache | Hotline                                                                 | Status |
| ------- | ----------------------------------------------------------------------- | ------ |
| DE      | Telefonseelsorge 0800 111 0 111, Hilfetelefon Gewalt 116 006            | ✅     |
| EN      | 988 Suicide & Crisis Lifeline, Domestic Violence Hotline 1-800-799-7233 | ✅     |
| ES      | Línea de la Vida 800 911 2000, Violencia de Género 016                  | ✅     |
| FR      | 3114 (prévention du suicide), 3919 (violences)                          | ✅     |
| IT      | Telefono Amico 0223272327, 1522 (antiviolenza)                          | ✅     |
| RU      | 112, Телефон доверия 8 (495) 400-99-99                                  | ✅     |

Die Sprache wird per `resolveLanguage()` aus dem Request-Body (`language`) oder dem `Accept-Language`-Header bestimmt. Der `useChatRoom`-Hook sendet `i18n.language` mit.

### 4. Rate Limiting auf Edge Function ✅ ERLEDIGT

In-Memory Rate Limit (Zeile 421–439): Max 20 Mediations/Minute/User. Map-basiert mit 60-Sekunden-Fenster. Rate-Limit-Response (429) mit lokalisierter Nachricht in allen 6 Sprachen.

**Anmerkung:** In-Memory-Limiting funktioniert pro Edge Function Instance. Bei mehreren Instances wird das Limit nicht geteilt. Für ein MVP ist das ausreichend. Für Produktion wäre Redis/KV besser — aber das ist ein P2-Thema.

### 5. Monitoring/Alerting ❌ OFFEN

Kein Structured Logging, kein Alerting bei Error-Rate oder Safety-Flag-Häufung. Das ist keine Code-Änderung sondern Ops-Infrastruktur.

**Supabase-Gesamt: 9/10** (alle Code-Issues gelöst, nur Ops-Infra und einmalige Migration-Bereinigung offen)

---

## GitHub Actions: v2 war 🟢 — Checkliste für 10/10

### 1. Migration-Drift-Workaround ⚠️ VERBESSERT

Der Workaround ist jetzt smarter: Statt stiller Unterdrückung wird aktiv repariert (`migration repair` + Retry). Auch ein `workflow_dispatch`-Trigger wurde hinzugefügt (manueller Trigger möglich). Und die eigene Workflow-Datei triggert sich selbst bei Änderungen.

### 2. Staging-Environment ❌ OFFEN

Kein Preview-Branch-Deploy. Weiterhin direkt auf Main.

### 3. Smoke-Test nach Deploy ❌ OFFEN

Kein Health-Check nach Edge Function Deploy.

**GitHub Actions: 🟢 (7/10 numerisch)** — funktional und robuster, aber ohne Staging/Smoke-Tests nicht produktionsreif.

---

## Vision-Alignment: v2 war 9/10 — Checkliste für 10/10

### 1. Post-Conflict-Summary ✅ ERLEDIGT

Edge Function (Zeile 174–188): Neuer `POST_CONFLICT_SUMMARY_PROMPT` mit JSON-Output `{ post_conflict_summary: "..." }`. Wird nach jeder Deeskalation (`DEESCALATE_REWRITE` im Shared-Scope) automatisch ausgelöst (Zeile 662–682).

Die Essenz wird als `post_conflict_summary`-Kind gespeichert (Zeile 677). `EssenceKind` im Type-System enthält `post_conflict_summary` (types/index.ts Zeile 11). `EssenceCard` zeigt es an (Zeile 17). i18n-Key `essence.postConflictSummary` in allen 6 Sprachen vorhanden.

Damit ist Vision C ("Zusammenfassungen nach Konflikten") vollständig implementiert.

### 2. Vision Paper aktualisieren ❌ OFFEN

Das ist ein Dokument-Update, kein Code-Thema.

### 3. Onboarding-Flow ❌ OFFEN

Kein Walkthrough implementiert. Wäre ein neues UI-Feature.

**Vision-Alignment: 9.5/10** — alle Code-seitigen Vision-Features sind implementiert. Offen sind nur Dokument-Update und UX-Onboarding.

---

## Gesamtübersicht v3

| Bereich            | v1    | v2    | v3      | Delta  | Verbleibend für 10                          |
| ------------------ | ----- | ----- | ------- | ------ | ------------------------------------------- |
| Codex-Änderungen   | 6     | 8     | **10**  | +2     | —                                           |
| Supabase-Anbindung | 7     | 8     | **9**   | +1     | Monitoring, Migration-Bereinigung (manuell) |
| GitHub Actions     | 🟡    | 🟢    | **🟢**  | —      | Staging-Env, Smoke-Test                     |
| Vision-Alignment   | 8     | 9     | **9.5** | +0.5   | Vision Paper Update, Onboarding             |
| **Gesamt**         | **7** | **8** | **9**   | **+1** |                                             |

---

## Was für die finale 10/10 noch fehlt

Die verbleibenden Items sind **keine Code-Defizite** mehr, sondern Ops-Infrastruktur und UX:

| #   | Item                                           | Art          | Aufwand | Kann Codex das?                                     |
| --- | ---------------------------------------------- | ------------ | ------- | --------------------------------------------------- |
| 1   | Migration-History einmalig bereinigen          | Manuell (du) | 30 min  | Nein — `supabase db pull` am Remote-Projekt         |
| 2   | Monitoring/Alerting (Error-Rate, Safety-Flags) | Ops          | 2 h     | Teilweise (Supabase Dashboard Alerts konfigurieren) |
| 3   | Staging-Environment (Preview Branches)         | CI/Infra     | 2 h     | Ja (Workflow-Datei)                                 |
| 4   | Smoke-Test nach Edge Function Deploy           | CI           | 30 min  | Ja                                                  |
| 5   | Onboarding-Walkthrough (3 Screens)             | UI/UX        | 4 h     | Ja                                                  |
| 6   | Vision Paper aktualisieren                     | Dokument     | 1 h     | Ja                                                  |

**Code-Qualität ist bei 10/10.** TypeScript kompiliert fehlerfrei, die Architektur ist sauber (DI-basierter sendMessageFlow, getesteter Hook, Error Boundaries), Dead Code ist weg, Safety ist multilingual, Rate Limiting ist aktiv, Post-Conflict-Summary ist live.
