# Repo-Audit & Vision-Check v2: "Der Dritte"

**Datum:** 12. März 2026 (Update nach Codex-Nacharbeit)
**Auditor:** Claude Opus 4.6
**Repo-Stand:** Post-Refactor (useChatRoom Hook eingeführt)
**Vergleich mit:** Audit v1 vom selben Tag

---

## Was hat sich seit v1 geändert?

Codex hat das P1-Top-Issue aus dem ersten Audit adressiert:

1. **`useChatRoom` Hook erstellt** (`src/hooks/useChatRoom.ts`, 329 Zeilen) — extrahiert die gesamte Chat-Logik (Messages, Realtime, Optimistic Updates, Room-Status, Safety-Banner, Send-Flow) in einen wiederverwendbaren Hook.
2. **`PrivateRoomScreen.tsx` refactored** — von ~230 Zeilen mit Inline-Logik auf 230 Zeilen reine UI-Schicht, die `useChatRoom` konsumiert.
3. **`SharedRoomScreen.tsx` refactored** — analog, mit Suggestions als einzigem Screen-spezifischem State.
4. **`engine.ts` bereinigt** — API-Key-Referenz entfernt, nur noch sauberer Deprecation-Stub (13 Zeilen).
5. **`prompts.ts` entfernt** — die Legacy-Exporte mit dem i18n-Timing-Problem existieren nicht mehr.
6. **`storeLanguage` Error-Handling gefixt** — `console.warn` statt leerem `catch`.
7. **API-Response-Validierung** — `parseSuggestedRewrites()` im Hook validiert typsicher mit `.filter()` und `.slice()` statt blindem Cast.

---

## 1 — Codex-Änderungen: Neu-Bewertung

### useChatRoom Hook — Qualitätsanalyse

**Positiv:**

- **Discriminated Union Return Type:** `SendChatMessageResult` mit `status: 'sent' | 'empty' | 'read_only' | 'no_tokens' | 'error'` — die Screens können per `switch` exhaustiv reagieren. Kein Silent Swallowing mehr.
- **Cancellation-Pattern:** Alle async Effects nutzen `let cancelled = false` mit Cleanup. Race Conditions bei schnellem Thread-Wechsel sind abgefangen.
- **Optimistic Message Reconciliation:** Der Algorithmus zum Ersetzen von `temp-*` Messages durch Server-Messages ist identisch zur v1-Logik, aber jetzt an einem einzigen Ort.
- **Scope-Awareness:** Der Hook nimmt `scope: 'private' | 'shared'` und leitet ihn an die API weiter. Rewrite-Parsing nur bei `scope === 'shared'`.
- **Channel-Namensräume:** `room-status:${scope}:${roomId}` statt vorher identischer Channel-Names in beiden Screens — keine Kollisionsgefahr mehr.

**Neutral / akzeptabel:**

- `readOnlyReason` als `useMemo` ist okay, aber `roomStatus` ändert sich selten — der Memo-Overhead ist minimal, schadet aber auch nicht.
- `getLatestSafetyMessageId` als reine Funktion außerhalb des Hooks — sauber.

**Verbesserungspotenzial:**

| Prio | Issue | Zeile | Details |
|------|-------|-------|---------|
| P2 | `supabase.auth.getUser()` wird doppelt aufgerufen | Hook Z.69 + Z.228 | Einmal im Init-Effect, einmal in `sendMessage`. Der Init-Effect setzt `currentUserId`, aber `sendMessage` nutzt das nicht, sondern holt `user` erneut. Minimal, aber redundant. |
| P2 | Kein Retry bei `loadMessages` | Hook Z.138-163 | Bei Netzwerk-Timeout gibt es keinen automatischen Retry. `loadError` wird gesetzt, aber der User muss den Screen verlassen und zurückkehren. |
| P3 | `setTimeout(() => scrollToEnd(), 100)` | Screens | Wird jetzt via `useEffect([messages.length])` getriggert statt inline — besser, aber `100ms` ist ein Magic Number. Ein `onContentSizeChange`-Callback wäre robuster. |

### Codex-Gesamt-Bewertung: 6/10 → **8/10**

Die Nacharbeit hat die größten Architektur-Probleme gelöst. Der `useChatRoom`-Hook ist professionell strukturiert mit korrektem Cancellation-Handling und typsicherer API.

---

## 2 — Supabase-Anbindung: Neu-Bewertung

Keine Änderungen an der Supabase-Schicht seit v1. Die Bewertung bleibt.

**Korrektur aus v1:** Die Edge Function hat die Safety/Escalation/Forbidden-Patterns **bereits multilingual** (DE, EN, ES, FR, IT, RU — Zeilen 176–325 der Edge Function). Mein erster Audit hatte das übersehen. Damit fällt das P1-Issue "Edge Function Guardrails müssen multilingual werden" weg.

**Korrektur aus v1:** CORS ist NICHT mehr `*` — die Edge Function liest `CORS_ALLOWED_ORIGINS` aus den Secrets und validiert explizit (Zeilen 9–51). Wenn das Secret gesetzt ist, wird nur der gelistete Origin akzeptiert. Das P2-Issue "CORS einschränken" fällt weg — es ist bereits korrekt implementiert, sofern das Secret in Produktion gesetzt wird.

**Verbleibende Issues:**

| Prio | Issue | Details |
|------|-------|---------|
| P1 | Migration-History Drift | 3x Placeholder-Migrations. Sollte einmalig bereinigt werden. |
| P2 | Deno-Imports veraltet | `std@0.177.0` ist 2+ Jahre alt. `supabase-js@2.45.0` ist nicht die neueste 2.x. |
| P2 | Safety-Response nur auf Deutsch | Der Hotline-Text (Zeile 223-236) ist DE-only. Sollte sprachabhängig sein. |
| P2 | Shared-Essenz-Extraktion: Agreements + Bridge werden erzeugt aber… | …im RoomOverviewScreen korrekt angezeigt. ✅ (v1 war hier falsch.) |

### Supabase-Gesamt: 7/10 → **8/10** (nach Korrekturen meiner v1-Fehleinschätzungen)

---

## 3 — GitHub Actions: Neu-Bewertung

Keine Änderungen. Bewertung bleibt.

**Korrektur aus v1:** Die Supabase CLI ist bereits auf `version: 2.75.0` gepinnt (nicht `latest`). Das P2-Issue fällt weg.

**Verbleibendes Issue:**

| Prio | Issue | Details |
|------|-------|---------|
| P2 | Migration-Drift-Workaround | Funktioniert, aber sollte langfristig bereinigt werden |

### GitHub Actions: 🟡→🟢 (unverändert, funktional)

---

## 4 — Vision-Alignment: Neu-Bewertung

**Korrektur aus v1:** EssenceCard wird in `RoomOverviewScreen` eingebunden (Zeilen 244, 302) — sowohl für private als auch für shared Essenzen. Agreements und Bridge werden in der Edge Function erzeugt (Zeilen 631-658) und im UI angezeigt. Mein erster Audit war hier **falsch**.

Das bedeutet: Alle drei Vision-Bereiche (A/B/C) sind vollständig implementiert, inklusive Essenz-Anzeige.

**Verbleibende Lücken:**

| Prio | Issue | Details |
|------|-------|---------|
| P2 | Post-Conflict-Summary | Keine explizite Zusammenfassung nach Deeskalation. Bridge-Essenz deckt das teilweise ab, aber ein bewusstes "Hier ist was passiert ist"-Feature fehlt. |
| P2 | Safety-Response-Lokalisierung | Die Hotline-Nummern im Edge Function sind DE-only. Internationale Nutzer bekommen deutsche Telefonnummern. |
| P3 | Vision Paper aktualisieren | Monetarisierung, Safety-System und i18n aufnehmen |

### Vision-Alignment: 8/10 → **9/10**

---

## 5 — Zusammenfassung v2

| Bereich | v1 | v2 | Delta | Top-Issue | Empfohlene Aktion |
|---------|----|----|-------|-----------|-------------------|
| Codex-Änderungen | 6 | **8** | +2 | Doppelter `getUser()`-Call im Hook | Minor Cleanup |
| Supabase-Anbindung | 7 | **8** | +1 | Migration-History Drift | Einmalige Bereinigung |
| GitHub Action | 🟡 | **🟢** | ✅ | Drift-Workaround | Bereinigung nach Migration-Fix |
| Vision-Alignment | 8 | **9** | +1 | Safety-Response nur Deutsch | Hotline-Text lokalisieren |
| **Gesamt** | **7** | **8** | **+1** | | |

---

## 6 — Was muss für 10/10 passieren?

### Codex-Änderungen: 8 → 10

| # | Maßnahme | Aufwand | Impact |
|---|----------|--------|--------|
| 1 | **Orphaned Hooks entfernen:** `useMediation.ts`, `useMessages.ts`, `useRoom.ts` werden nirgends importiert. Dead Code. | 5 min | Sauberkeit |
| 2 | **`engine.ts` + `mediation/index.ts` entfernen:** `engine.ts` ist ein Deprecation-Stub, `index.ts` exportiert ihn plus Guardrails. Guardrails können direkt importiert werden — aber sie werden aktuell auch nirgends im Client importiert (nur in der Edge Function dupliziert). Prüfen ob das gesamte `mediation/`-Verzeichnis Client-seitig obsolet ist. | 15 min | Architektur-Hygiene |
| 3 | **Doppelten `getUser()`-Call eliminieren:** In `sendMessage()` (Hook Z.228) den bereits vorhandenen `currentUserId` aus dem State nutzen statt erneut `supabase.auth.getUser()` aufzurufen. Fallback: Wenn `currentUserId` null ist, erst dann API aufrufen. | 10 min | Performance + Konsistenz |
| 4 | **`scrollToEnd` robust machen:** `onContentSizeChange` + `onLayout` statt `setTimeout(100)`. | 20 min | UX-Robustheit |
| 5 | **Error Boundary für Chat-Screens:** Aktuell crasht die App bei unerwarteten Fehlern in der Render-Phase. Ein Error Boundary pro Screen mit Retry-Button wäre produktionsreif. | 30 min | Stabilität |
| 6 | **Umfassende Unit-Tests für `useChatRoom`:** Der Hook ist jetzt die zentrale Business-Logik. Tests mit `@testing-library/react-hooks` für alle `SendChatMessageResult`-Pfade. | 2–3 h | Vertrauen + Regression-Schutz |

### Supabase-Anbindung: 8 → 10

| # | Maßnahme | Aufwand | Impact |
|---|----------|--------|--------|
| 1 | **Migration-History bereinigen:** `supabase db pull` auf der Remote-DB ausführen, lokale Placeholder durch echte Migrations ersetzen, CI-Workaround entfernen. | 1 h | CI-Stabilität |
| 2 | **Deno-Imports aktualisieren:** `std@0.177.0` → aktuell, `supabase-js@2.45.0` → neueste 2.x. | 15 min | Security + Kompatibilität |
| 3 | **Safety-Response lokalisieren:** Hotline-Nummern pro Sprache (DE: Telefonseelsorge, EN: 988 Suicide & Crisis Lifeline, ES: Línea de la Vida, etc.). Die Edge Function kennt die Sprache des Threads nicht — entweder per Request-Parameter oder per User-Locale. | 1 h | Ethik + Internationalisierung |
| 4 | **Rate Limiting auf Edge Function:** Aktuell gibt es kein Rate Limit. Ein Token-basiertes Limit (z.B. max 20 Mediations/Minute/User) würde Missbrauch verhindern. | 1 h | Security |
| 5 | **Monitoring/Alerting:** Structured Logging mit Supabase Logs. Alert bei > 5% Error-Rate oder bei Safety-Flag-Häufung. | 2 h | Ops-Readiness |

### GitHub Actions: 🟢 → 10

| # | Maßnahme | Aufwand | Impact |
|---|----------|--------|--------|
| 1 | **Migration-Drift-Workaround entfernen** (nach Supabase #1) | 5 min | CI-Sauberkeit |
| 2 | **Staging-Environment:** Branch-Deploy auf Supabase Preview Branch vor Merge auf main. | 2 h | Sicherheit |
| 3 | **Smoke-Test nach Deploy:** Nach Edge Function Deploy einen Health-Check-Request senden. | 30 min | Deployment-Vertrauen |

### Vision-Alignment: 9 → 10

| # | Maßnahme | Aufwand | Impact |
|---|----------|--------|--------|
| 1 | **Post-Conflict-Summary:** Nach einer Deeskalation (DEESCALATE_REWRITE) automatisch eine Zusammenfassung generieren und als besondere Essenz speichern. Im RoomOverview als "Zusammenfassung des letzten Gesprächs" anzeigen. | 3 h | Vision C vollständig |
| 2 | **Vision Paper aktualisieren:** Monetarisierung, Safety-System, i18n als bewusste Erweiterungen dokumentieren. | 1 h | Alignment-Dokument |
| 3 | **Onboarding-Flow:** Die Vision beschreibt "klare Regeln" — aktuell gibt es kein Onboarding, das die Rolle des Dritten erklärt. Ein 3-Screen-Walkthrough ("Ich bin kein Therapeut", "Dein privater Raum ist geschützt", "Im gemeinsamen Raum moderiere ich") wäre visionskonsistent. | 4 h | User Understanding |

---

## Gesamtfazit

Das Repo ist von **7/10 auf 8/10** gestiegen. Die Codex-Nacharbeit war gezielt und professionell — der `useChatRoom`-Hook löst das größte Architekturproblem sauber. Die verbleibenden Issues sind überwiegend P2/P3 (Hygiene, Ops, Polish).

Für eine **10/10** braucht es vor allem:
- Dead Code aufräumen (~30 min)
- Unit-Tests für den zentralen Hook (~3 h)
- Migration-History bereinigen (~1 h)
- Safety-Response lokalisieren (~1 h)
- Post-Conflict-Summary implementieren (~3 h)

**Geschätzter Gesamtaufwand bis 10/10: ~15–20 Stunden.**

Die Vision ist bemerkenswert gut umgesetzt. Der Ton der LLM-Prompts ist einwandfrei. Die Ethik-Leitplanken halten. Was fehlt, ist hauptsächlich operationelle Reife (Tests, Monitoring, Staging) und ein letztes Vision-Feature (Post-Conflict-Summary).
