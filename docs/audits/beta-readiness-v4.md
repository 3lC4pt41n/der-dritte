# Beta-Readiness Audit — "Der Dritte"

**Datum:** 13. März 2026
**Version:** v4 (Unabhängiger Audit mit frischen Augen)
**Auditor:** Claude Opus 4.6
**App-Version:** 0.2.0 (Expo SDK 55)
**Methode:** Zeile-für-Zeile-Analyse des gesamten Repositories

---

## TEIL 1: Bewertung nach Kategorie

---

### Kategorie 1: Code-Qualität & Architektur — **Note: 7/10**

**TypeScript Strictness:**
`tsconfig.json` aktiviert `"strict": true` (Z. 5). `tsconfig.app.json` nutzt `--noEmit` korrekt. Allerdings gibt es keine Evidenz, dass `tsc --noEmit` aktuell fehlerfrei durchläuft — `package.json` hat zwar den Script-Eintrag `"typecheck": "tsc --noEmit -p tsconfig.app.json"`, aber es ist keine CI-Run-Evidenz ohne Fehler vorhanden. Die CI-Datei `.github/workflows/ci.yml` ruft `npm run lint` und `npm run typecheck` auf.

**Dead Code:**

- `server/` Verzeichnis existiert, ist aber komplett leer — sollte entfernt werden.
- `AUDIT-REPORT.md`, `AUDIT-REPORT-v2.md`, `AUDIT-REPORT-v3.md` im Root — drei alte Audit-Reports, die nicht in Production gehören.
- In `supabase/migrations/002_token_system.sql` wird `add_tokens()` definiert (Z. 68-93), die in `003_fixes.sql` (Z. 79) wieder gedroppt wird — korrekt migriert, aber etwas unübersichtlich.
- `supabase/.temp/cli-latest` — temporäre Datei im Repo.
- `react-hooks/exhaustive-deps: 'off'` in `.eslintrc.cjs` (Z. 54) — bewusste Entscheidung, aber ein Risiko für Stale-Closures in Hooks.

**Separation of Concerns:**
Positiv — klare Trennung:

- `src/lib/db/` für Datenbankzugriff (`rooms.ts`, `messages.ts`, `essences.ts`)
- `src/hooks/` für Business-Logik (`useChatRoom.ts`, `usePurchases.ts`)
- `src/hooks/chatRoom/sendMessageFlow.ts` — reine Funktion mit Dependency Injection, **exzellent testbar**
- `src/screens/` für UI-Komponenten
- `src/components/` für wiederverwendbare UI-Elemente

Negativ:

- Die Edge Function `mediate/index.ts` ist mit **2042 Zeilen eine Monolith-Datei**. System-Prompts, Safety-Patterns, LLM-Calls, Essence-Extraction, Rate-Limiting und Translation sind alle in einer einzigen Datei. Nur `threadAccess.ts` wurde herausextrahiert. Für eine Beta akzeptabel, für GA muss das refactored werden.

**Error Handling:**

- `ScreenErrorBoundary.tsx` — Error Boundary mit i18n und Retry-Button vorhanden
- `src/lib/errors.ts` — `getErrorMessage()` Utility für User-facing Fehlermeldungen
- Edge Function: Top-Level try/catch mit lokalisierten Fehlermeldungen in allen 6 Sprachen (Z. 331-446)
- `sendMessageFlow.ts` — ausführliches Error-Handling mit spezifischen Status-Codes

**Naming & Konsistenz:**
Durchgängig konsistent: camelCase für Variablen/Funktionen, PascalCase für Komponenten/Types. SQL-Migrations nutzen snake_case. Kommentare sind durchgehend auf Deutsch (Schema) und Englisch (Code) — akzeptabel.

---

### Kategorie 2: Sicherheit & Datenschutz — **Note: 8/10**

**Supabase RLS — Vollständige Prüfung ALLER Tabellen:**

| Tabelle              | RLS enabled  | Policies                                                                                   | Status |
| -------------------- | ------------ | ------------------------------------------------------------------------------------------ | ------ |
| `profiles`           | ✅ 001 Z.20  | Select (eigenes + Raumteilnehmer via 003), Insert, Update                                  | ✅     |
| `rooms`              | ✅ 001 Z.66  | Select (Teilnehmer), Insert (Ersteller), Update (Ersteller)                                | ✅     |
| `room_participants`  | ✅ 001 Z.83  | Select (Raumteilnehmer), Insert (eigener User)                                             | ✅     |
| `threads`            | ✅ 001 Z.131 | Select (scope-basiert: private nur eigener, shared für beide)                              | ✅     |
| `messages`           | ✅ 001 Z.198 | Select (Thread-scope + target_user_id via 006), Insert (nur user + eigener sender_user_id) | ✅     |
| `essences`           | ✅ 001 Z.274 | Select (Raumteilnehmer + eigene/raumbezogene)                                              | ✅     |
| `user_tokens`        | ✅ 002 Z.19  | Select (eigene), Insert (eigene)                                                           | ✅     |
| `token_transactions` | ✅ 002 Z.56  | Select (eigene)                                                                            | ✅     |
| `safety_incidents`   | ✅ 007 Z.17  | **Keine Client-Policies** (bewusst, nur Server-Side)                                       | ✅     |

**Ergebnis: ALLE 9 Tabellen haben RLS aktiviert. Policies sind korrekt und granular.**

Besonders gut:

- `messages` RLS in 006 (Z. 43-66): `target_user_id`-Filter für Dual-Language sichert, dass bilingualer Mediator nur dem Ziel-User sichtbar ist
- `safety_incidents` hat bewusst keine Client-Policies — nur service_role kann zugreifen

**Secrets Management:**

- `.env` enthält die Supabase-URL und den **Anon Key** — das ist ein _öffentlicher_ Key, also akzeptabel
- `.env` enthält `EXPO_PUBLIC_REVENUECAT_API_KEY=your-revenuecat-public-api-key` — Platzhalter, nicht produktionsreif
- `.gitignore` enthält `.env` und `.env.local` — korrekt
- LLM API Key, Supabase Service Role Key: Werden nur in der Edge Function über `Deno.env.get()` geladen (Z. 1256-1258, 1441-1442) — korrekt, als Supabase Secrets konfiguriert
- **WARNUNG:** Die `.env`-Datei ist im Repository auf der Festplatte vorhanden (nicht gitignored im lokalen Dateisystem). Der Anon Key (`eyJhbG...`) ist sichtbar. Da es sich um einen _public_ Anon Key handelt (so by design in Supabase), ist das kein kritisches Sicherheitsrisiko, aber trotzdem suboptimal.

**Edge Function Hardening:**

- CORS: Origin-Whitelist über `CORS_ALLOWED_ORIGINS` env var (Z. 11-14), mit `Vary: Origin` Header (Z. 61)
- Rate Limiting: In-Memory, 20 req/min/user (Z. 1396-1414) — funktional, aber verliert State bei Cold Start
- Input Validation: `room_id`, `thread_id`, `scope` als Pflichtfelder (Z. 1466-1468), Action-Whitelist (Z. 1470-1471)
- Auth: JWT-Verifizierung über `userClient.auth.getUser()` (Z. 1453-1459)
- Thread Access Control: `isThreadScopeCompatible()` (Z. 1528) — eigene Funktion, Unit-getestet

**Safety System:**

- Regex-Patterns für Suizid, Gewalt in 6 Sprachen (Z. 886-931) — **sehr gut**
- Safety Response mit lokalisierten Krisen-Hotlines (Z. 933-1019)
- Safety Incidents werden in DB geloggt (Z. 1603-1616)
- Webhook-Alert-System mit Timeout (Z. 1075-1129)
- `src/lib/safetyContacts.ts` — dedizierte Hotline-Nummern pro Sprache
- `SafetyBanner.tsx` — UI-Komponente für Safety-Warnungen

**Kritikpunkte:**

- Rate Limiting ist In-Memory (Z. 1396) — bei mehreren Edge Function-Instanzen nicht geteilt. Für Beta OK, für GA sollte Redis/Supabase-basiertes Rate Limiting verwendet werden.
- `LLM_API_KEY` wird mit `!` (non-null assertion) gelesen (Z. 1257) — keine Validierung ob der Key tatsächlich gesetzt ist. Crash bei fehlendem Key.
- CORS bei leerem `CORS_ALLOWED_ORIGINS` erlaubt **alle Origins** (Z. 27-28) — für Entwicklung OK, für Production muss es eingeschränkt werden.

---

### Kategorie 3: Test-Abdeckung — **Note: 6/10**

**Unit Tests:**

- `tests/unit/sendMessageFlow.test.js` — **8 Test-Cases** für den kritischsten Pfad:
  1. `read_only` Status → keine API-Calls
  2. Leere Nachricht → `empty` Status
  3. Kein Token-Balance → `no_tokens` Status
  4. Erfolgreicher Send mit Rewrites
  5. Erfolgreicher Send ohne Rewrites
  6. API-Fehler → Error-Status
  7. `currentUserId` Wiederverwendung
  8. Token-Warning bei niedrigem Balance

Das ist **solide für den Kern-Flow**, aber es fehlen Tests für:

- `useChatRoom.ts` (Realtime-Subscription, Message-Loading)
- `usePurchases.ts` (RevenueCat-Integration)
- `src/lib/db/*.ts` (Datenbank-Helper)
- `src/lib/supabase.ts` (syncProfileLanguage, resolveSupportedLanguage)
- `src/lib/errors.ts`
- `src/i18n/index.ts`

**Edge Function Tests:**

- `threadAccess.test.ts` — 3 Deno-Tests für `isThreadScopeCompatible()`:
  - Shared request requires shared thread
  - Private request maps to participant private thread
  - Private request rejects mismatched participant thread

Es fehlen Tests für:

- Safety Pattern Detection
- Forbidden Output Detection
- Essence Extraction/Parsing
- Rate Limiting Logic
- Translation Flow
- Bilingual Path

**E2E Tests (Maestro):**

- `auth.test.yaml` — Language Selection → Login → Logout
- `core-feature.test.yaml` — Create Room → Invite Code → Join Room Fehler
- `navigation.test.yaml` — Auth Mode Toggle

Abgedeckte Journeys: Auth, Room-Erstellung, Navigation-Basics
**Fehlende Journeys:** Private Chat, Shared Bridge, Mediation-Antwort, Token-Kauf, Dual-Language, Safety-Trigger

**Edge Cases:**

- Netzwerk-Fehler: Nur im `sendMessageFlow.test.js` (API-Error-Case)
- Leere States: Nur leere Nachricht getestet
- Race Conditions: Nicht getestet
- Offline-Verhalten: Nicht getestet

---

### Kategorie 4: Funktionale Vollständigkeit (MVP) — **Note: 8/10**

| Feature                                | Status | Datei-Referenz                                                              |
| -------------------------------------- | ------ | --------------------------------------------------------------------------- |
| Auth (Registrierung, Login, Logout)    | ✅     | `AuthScreen.tsx` (Login/Signup), `HomeScreen.tsx` Z.48 (Logout)             |
| Passwort-Reset                         | ❌     | Nicht implementiert — kein Screen, kein Flow                                |
| Room erstellen                         | ✅     | `RoomSetupScreen.tsx`, `src/lib/db/rooms.ts`                                |
| Room beitreten (via Code)              | ✅     | `JoinRoomScreen.tsx`, `join_room_by_code()` SQL-RPC                         |
| Private Klärung (PRIVATE_CLARIFY)      | ✅     | `PrivateRoomScreen.tsx`, Edge Function Z. 528-559                           |
| Shared Bridge (SHARED_BRIDGE)          | ✅     | `SharedRoomScreen.tsx`, Edge Function Z. 562-668                            |
| Deeskalation (DEESCALATE_REWRITE)      | ✅     | Edge Function Z. 670-686, Escalation Patterns Z. 1131-1207                  |
| Essence-System (needs)                 | ✅     | Edge Function Z. 1840-1848                                                  |
| Essence-System (summary)               | ✅     | Edge Function Z. 1840-1848                                                  |
| Essence-System (hot_topics)            | ✅     | Edge Function Z. 1840-1848                                                  |
| Essence-System (agreements)            | ✅     | Edge Function Z. 1874-1875                                                  |
| Essence-System (bridge)                | ✅     | Edge Function Z. 1878-1879                                                  |
| Essence-System (post_conflict_summary) | ✅     | Edge Function Z. 1886-1906                                                  |
| Token-/Credit-System                   | ✅     | `src/hooks/usePurchases.ts`, `src/lib/purchases.ts`, `002_token_system.sql` |
| Dual-Language Support                  | ✅     | Edge Function Z. 1914-2030 (bilingual path)                                 |
| Message Translation                    | ✅     | Edge Function Z. 1532-1588                                                  |
| Paywall / Subscription                 | ✅     | `PaywallScreen.tsx`, `usePurchases.ts`                                      |
| i18n (de, en, es, fr, it, ru)          | ✅     | `src/i18n/locales/*.json` — alle 6 Sprachen vorhanden                       |
| i18n Edge Function                     | ✅     | Lokalisierte Error Messages, Safety Responses, System Prompts               |
| EssenceCard Anzeige                    | ✅     | `src/components/EssenceCard.tsx`                                            |
| Safety Flagging                        | ✅     | Edge Function Z. 884-1019                                                   |
| Forbidden Output Filter                | ✅     | Edge Function Z. 1211-1251                                                  |

**Fehlend für Beta:**

- **Passwort-Reset** ❌ — kein Screen, kein Flow
- **Room-Status "paused"/"closed"** — Enum existiert in DB, aber kein UI zum Pausieren/Schließen eines Rooms
- **Account-Löschung** — für DSGVO-Pflicht relevant, nicht implementiert

---

### Kategorie 5: UX & Onboarding — **Note: 6/10**

**Onboarding-Flow:**

- `LanguagePickerScreen.tsx` — First-Use Sprachauswahl, wird vor Auth angezeigt (`App.tsx` Z. 9-10)
- Kein Tutorial, keine Erklärung der App-Funktionalität
- Kein "Was ist Der Dritte?"-Screen

**Fehlermeldungen:**

- Lokalisiert: Ja, alle 6 Sprachen in `en.json` etc.
- User-freundlich: `getErrorMessage()` in `src/lib/errors.ts` fängt Supabase-spezifische Fehlermeldungen ab und gibt lokalisierte Texte zurück
- `JoinRoomScreen.tsx` hat spezifische Fehler-Texte je nach Join-Error (Z. ~70-85 in Agent-Output)

**Loading States:**

- `ActivityIndicator` in `AuthScreen.tsx`, `RoomSetupScreen.tsx`, `JoinRoomScreen.tsx`, `PaywallScreen.tsx`
- `App.tsx` zeigt Loading-Spinner während Language-Check

**Empty States:**

- `HomeScreen.tsx` zeigt eine leere Liste wenn keine Rooms vorhanden — **kein leerer Zustand mit Erklärtext**
- `RoomOverviewScreen.tsx` zeigt "Waiting" Status — akzeptabel

**Navigation:**

- `AppNavigator.tsx` — Stack-basiert, logischer Flow: Auth → Home → Room-Setup / Join / Overview → Private/Shared Room
- Kein Tab-Navigator — alles Stack-basiert
- Potenzielle Sackgasse: Von `PaywallScreen` gibt es keinen expliziten "Zurück"-Button (Navigation Header-Back nutzen)

**Accessibility:**

- `testID` auf allen interaktiven Elementen: ✅ (für E2E-Tests, z.B. `testID="auth-email-input"`)
- Keine `accessibilityLabel` oder `accessibilityRole` auf Komponenten — **Screenreader-Support fehlt**
- Keine Dark Mode Unterstützung (`app.json`: `"userInterfaceStyle": "light"`)

---

### Kategorie 6: CI/CD & Deployment — **Note: 8/10**

**GitHub Actions Workflows:**

1. **`ci.yml`** — Vollständiger CI-Pipeline:

   - Lint (`npm run lint`)
   - TypeCheck (`npm run typecheck`)
   - Unit Tests (`npm run test:unit`)
   - Build Validation (`npm run build:check`)
   - E2E Tests (Maestro) — conditional auf `secrets.E2E_ENABLED`
   - Trigger: Push auf `main`, PRs

2. **`lint-pr.yml`** — PR-Title-Linting (Conventional Commits Format)

3. **`supabase-deploy.yml`** — Production-Deploy:

   - Migrations (`supabase db push`)
   - Edge Functions Deploy (`supabase functions deploy mediate`)
   - Trigger: Push auf `main` mit Änderungen in `supabase/`

4. **`supabase-deploy-staging.yml`** — Staging-Deploy:

   - Preflight-Checks und Fallback-Secrets
   - Deploy auf Staging-Projekt
   - Trigger: PRs mit Änderungen in `supabase/`

5. **`dependabot.yml`** — Wöchentliche Dependency-Updates für npm und GitHub Actions

**Staging-Environment:** ✅ Vorhanden (eigener Supabase-Deploy-Workflow)

**Build Validation:**

- `scripts/validate-build.sh` — Prüft .env.example, TypeCheck, Expo Config, Android Bundle Export

**Fehlend:**

- Kein Smoke-Test nach Deploy
- Kein automatischer iOS-Build-Check (nur Android Bundle in validate-build.sh)
- Kein EAS Build in CI (nur lokaler Expo Export)

---

### Kategorie 7: Monitoring & Observability — **Note: 3/10**

**Structured Logging:**

- Edge Function: `console.error()` und `console.warn()` an diversen Stellen (Safety, Essence-Extraction, LLM-Errors)
- Client-Side: Keine strukturierte Logging-Lösung erkennbar

**Error Tracking:**

- **Kein Sentry, kein Crashlytics, kein Error-Tracking-Service integriert** — weder in `package.json` Dependencies noch im Code
- `ScreenErrorBoundary.tsx` fängt Errors in der UI, aber loggt sie nur in die Console

**Alerting:**

- Safety-Incident-Webhook (Z. 1075-1129) ist implementiert, aber `SAFETY_ALERT_WEBHOOK_URL` ist optional und nicht konfiguriert
- Kein Alerting für Error-Rate, API-Latenz, etc.

**Analytics / Telemetrie:**

- **Keine Analytics-Integration** — kein Mixpanel, Amplitude, PostHog, etc.
- Keine Nutzungsmetriken (Active Users, Messages/Day, etc.)

**Performance Monitoring:**

- Keine APM-Integration
- LLM-Response-Zeiten werden nicht geloggt/gemessen
- Kein Tracking der Edge-Function-Latenz

**Dies ist die größte Schwachstelle des Projekts.** Ohne Monitoring fliegt man in der Beta blind.

---

### Kategorie 8: Rechtliches & Compliance — **Note: 2/10**

**Datenschutzerklärung / Privacy Policy:**

- ❌ Nicht vorhanden — weder als Screen in der App noch als verlinktes Dokument

**AGB / Terms of Service:**

- ❌ Nicht vorhanden

**Impressum (DACH-Pflicht):**

- ❌ Nicht vorhanden

**App Store Guidelines Compliance:**

- `app.json` hat `bundleIdentifier` und `package` konfiguriert
- `app.json` Z.14: `"eas": { "projectId": "your-eas-project-id" }` — **Platzhalter, nicht konfiguriert**
- Kein App Store Listing (Screenshots, Description, etc.)
- Apple: KI-generierte Inhalte müssen deklariert werden — kein Hinweis in der App
- Apple: In-App-Purchases über RevenueCat — technisch korrekt
- Google: Datensicherheitsformular muss ausgefüllt werden — keine Vorlage

**DSGVO:**

- Keine Datenverarbeitungsdokumentation
- Kein Datenschutz-Beauftragter benannt
- **Kein Account-Lösch-Mechanismus** — Apple und Google fordern dies für App Store Zulassung
- Profil-Daten werden in Supabase Auth + profiles gespeichert — Löschmöglichkeit nicht implementiert
- LLM-API-Calls senden User-Nachrichten an OpenAI — keine Dokumentation der Datenverarbeitung

**KI-Transparenz:**

- `src/i18n/locales/de.json`: `"ai_disclaimer"` Key existiert — wird in `PrivateRoomScreen.tsx` und `SharedRoomScreen.tsx` angezeigt ✅
- System-Prompt deklariert sich als "gemeinsamer digitaler Freund" — ethisch vertretbar
- Kein Hinweis, welches LLM-Modell konkret verwendet wird

---

## TEIL 2: Beta-Blocker (Go/No-Go)

| #   | Blocker                                                    | Kategorie     | Schwere      | Aufwand | AI-lösbar?                       |
| --- | ---------------------------------------------------------- | ------------- | ------------ | ------- | -------------------------------- |
| 1   | Keine Privacy Policy / Datenschutzerklärung                | Rechtliches   | **Critical** | 4-8h    | Ja (Entwurf) + Anwalt-Review     |
| 2   | Keine AGB / Terms of Service                               | Rechtliches   | **Critical** | 4-8h    | Ja (Entwurf) + Anwalt-Review     |
| 3   | Kein Account-Lösch-Mechanismus (DSGVO + App Store Pflicht) | Rechtliches   | **Critical** | 4-6h    | Ja (Supabase Edge Function + UI) |
| 4   | Kein Error Tracking (Sentry o.ä.)                          | Monitoring    | **High**     | 2-3h    | Ja                               |
| 5   | Kein Passwort-Reset-Flow                                   | Funktional    | **High**     | 2-4h    | Ja                               |
| 6   | `app.json` EAS Project ID ist Platzhalter                  | Deployment    | **High**     | 15min   | Mensch                           |
| 7   | CORS erlaubt alle Origins in Production                    | Sicherheit    | **High**     | 30min   | Mensch (Supabase Secret setzen)  |
| 8   | Kein Impressum (DACH-Pflicht)                              | Rechtliches   | **High**     | 1h      | Teilweise                        |
| 9   | LLM_API_KEY Non-Null-Assertion ohne Validierung            | Sicherheit    | **Medium**   | 15min   | Ja                               |
| 10  | Kein Onboarding/Tutorial für neue User                     | UX            | **Medium**   | 4-8h    | Ja                               |
| 11  | Keine Analytics/Telemetrie                                 | Monitoring    | **Medium**   | 2-4h    | Ja                               |
| 12  | Empty State auf HomeScreen ohne Erklärtext                 | UX            | **Medium**   | 1h      | Ja                               |
| 13  | Kein Accessibility (Screenreader-Labels)                   | UX            | **Medium**   | 4-6h    | Ja                               |
| 14  | Edge Function Monolith (2042 Zeilen)                       | Code-Qualität | **Medium**   | 8-16h   | Teilweise                        |
| 15  | Rate Limiting nur In-Memory                                | Sicherheit    | **Medium**   | 2-4h    | Ja                               |
| 16  | RevenueCat API Key noch Platzhalter in .env                | Funktional    | **High**     | 15min   | Mensch                           |
| 17  | Leeres `server/`-Verzeichnis                               | Code-Qualität | **Low**      | 1min    | Ja                               |

---

## TEIL 3: Pre-Beta Checkliste

### 1. Sofort (vor Beta-Start)

- [ ] **Privacy Policy erstellen und in App verlinken**

  - Wer: Claude/Codex (Entwurf) + Anwalt (Review)
  - Aufwand: 4-8h
  - Dateien: Neuer Screen `PrivacyPolicyScreen.tsx`, Verlinkung in Auth + Settings

- [ ] **AGB / Terms of Service erstellen und in App verlinken**

  - Wer: Claude/Codex (Entwurf) + Anwalt (Review)
  - Aufwand: 4-8h
  - Dateien: Neuer Screen `TermsScreen.tsx`, Verlinkung in Auth + Settings

- [ ] **Account-Lösch-Funktion implementieren**

  - Wer: Codex / Claude
  - Aufwand: 4-6h
  - Dateien: Neue Edge Function oder RPC, UI in Settings/Profil, Supabase-Migration

- [ ] **Passwort-Reset implementieren**

  - Wer: Codex / Claude
  - Aufwand: 2-4h
  - Dateien: `AuthScreen.tsx` (Link hinzufügen), neuer Screen oder Modal, `supabase.auth.resetPasswordForEmail()`

- [ ] **EAS Project ID in `app.json` setzen**

  - Wer: Mensch (Tim)
  - Aufwand: 15 min
  - Dateien: `app.json` Z.17

- [ ] **RevenueCat API Key konfigurieren**

  - Wer: Mensch (Tim)
  - Aufwand: 15 min
  - Dateien: `.env` (RevenueCat Key)

- [ ] **CORS_ALLOWED_ORIGINS in Supabase Secrets setzen**

  - Wer: Mensch (Supabase Dashboard)
  - Aufwand: 30 min
  - Dateien: Keine Code-Änderung, nur Secret setzen

- [ ] **Impressum hinzufügen**
  - Wer: Mensch + Claude
  - Aufwand: 1h
  - Dateien: Neuer Screen oder Footer-Link

### 2. Erste Beta-Woche

- [ ] **Sentry/Error-Tracking integrieren**

  - Wer: Codex / Claude
  - Aufwand: 2-3h
  - Dateien: `package.json`, `App.tsx`, `ScreenErrorBoundary.tsx`

- [ ] **LLM_API_KEY Validierung in Edge Function**

  - Wer: Codex
  - Aufwand: 15 min
  - Dateien: `supabase/functions/mediate/index.ts` Z. 1256-1258

- [ ] **Onboarding-Screen(s) für neue User**

  - Wer: Claude / Codex
  - Aufwand: 4-8h
  - Dateien: Neue Screens, `AppNavigator.tsx`

- [ ] **Empty State auf HomeScreen verbessern**

  - Wer: Codex
  - Aufwand: 1h
  - Dateien: `src/screens/HomeScreen.tsx`

- [ ] **Safety Alert Webhook konfigurieren**

  - Wer: Mensch (Tim)
  - Aufwand: 2-4h
  - Dateien: Supabase Secrets + Webhook-Empfänger einrichten

- [ ] **Analytics-Integration (PostHog, Mixpanel o.ä.)**

  - Wer: Codex / Claude
  - Aufwand: 2-4h
  - Dateien: `package.json`, `App.tsx`, Key Events instrumentieren

- [ ] **Leeres `server/` Verzeichnis entfernen**

  - Wer: Codex
  - Aufwand: 1 min
  - Dateien: `server/`

- [ ] **Alte Audit-Reports aus Root entfernen**
  - Wer: Codex
  - Aufwand: 1 min
  - Dateien: `AUDIT-REPORT.md`, `AUDIT-REPORT-v2.md`, `AUDIT-REPORT-v3.md`

### 3. Vor Public Launch (GA)

- [ ] **Edge Function in Module aufteilen (Refactoring)**

  - Wer: Codex / Claude
  - Aufwand: 8-16h
  - Dateien: `supabase/functions/mediate/index.ts` → mehrere Module

- [ ] **Persistentes Rate Limiting (Redis/DB-basiert)**

  - Wer: Codex
  - Aufwand: 2-4h
  - Dateien: `supabase/functions/mediate/index.ts`

- [ ] **Accessibility Labels für Screenreader**

  - Wer: Codex / Claude
  - Aufwand: 4-6h
  - Dateien: Alle Screen-Dateien

- [ ] **Fehlende Unit Tests ergänzen**

  - Wer: Codex
  - Aufwand: 8-12h
  - Dateien: `tests/unit/` (neue Test-Dateien)

- [ ] **Edge Function Tests erweitern (Safety, Translation, Bilingual)**

  - Wer: Codex
  - Aufwand: 4-6h
  - Dateien: `supabase/functions/mediate/` (neue Test-Dateien)

- [ ] **E2E-Tests für Private Chat, Shared Bridge, Token-Kauf erweitern**

  - Wer: Codex
  - Aufwand: 6-8h
  - Dateien: `tests/e2e/flows/`

- [ ] **DSGVO-Dokumentation (Datenverarbeitung, Auftragsverarbeitung OpenAI)**

  - Wer: Mensch + Anwalt
  - Aufwand: Variable
  - Dateien: Externe Dokumente

- [ ] **Performance Monitoring (LLM-Latenz, API-Latenz)**

  - Wer: Codex
  - Aufwand: 2-4h
  - Dateien: Edge Function + Client

- [ ] **Dark Mode Support**
  - Wer: Codex / Claude
  - Aufwand: 4-8h
  - Dateien: Alle Screen- und Component-Dateien, `app.json`

---

## TEIL 4: Gesamtbewertung

| Kategorie                   | Note (1-10) | Status für Beta     |
| --------------------------- | ----------- | ------------------- |
| Code-Qualität & Architektur | 7           | ⚠️                  |
| Sicherheit & Datenschutz    | 8           | ✅                  |
| Test-Abdeckung              | 6           | ⚠️                  |
| Funktionale Vollständigkeit | 8           | ⚠️                  |
| UX & Onboarding             | 6           | ⚠️                  |
| CI/CD & Deployment          | 8           | ✅                  |
| Monitoring & Observability  | 3           | ❌                  |
| Rechtliches & Compliance    | 2           | ❌                  |
| **GESAMT**                  | **6.0**     | **NO-GO (bedingt)** |

---

### GO / NO-GO Empfehlung

**NO-GO in aktuellem Zustand — GO nach Behebung der Critical Blocker.**

Die App ist technisch bemerkenswert ausgereift für ein MVP: Die Architektur ist sauber, RLS ist lückenlos, das Safety-System ist in 6 Sprachen implementiert, der Dual-Language-Support ist innovativ, und der Kern-Flow funktioniert. Der vorherige Audit (v3) gab 9/10 — das war eine **rein technische Bewertung und nicht falsch**, aber für einen echten Beta-Launch fehlen elementare nicht-technische Bausteine.

Die drei **Critical Blocker** (Privacy Policy, AGB, Account-Löschung) sind harte Voraussetzungen für jeden App Store und für die DSGVO. Ohne diese drei Punkte ist eine öffentliche Beta nicht möglich.

### Risiko-Einschätzung für Beta

Stärken:

- Sicherheitsarchitektur (RLS, Safety, Auth) ist solide
- Core-Features sind funktional komplett
- CI/CD ist produktionsreif
- i18n Abdeckung ist exzellent

Hauptrisiken:

- **Blindflug ohne Monitoring:** Kein Error Tracking = keine Ahnung was in Production passiert
- **Rechtliches Vakuum:** Ohne Privacy Policy/AGB/Impressum ist die App nicht rechtskonform
- **LLM-Kosten-Blindheit:** Keine Telemetrie = keine Kostenkontrolle bei LLM-API-Calls
- **Rate Limiting nicht persistent:** Kann bei vielen Nutzern umgangen werden

### Empfohlener Timeline bis Beta-Launch

| Phase            | Aufwand             | Beschreibung                                                            |
| ---------------- | ------------------- | ----------------------------------------------------------------------- |
| Woche 1, Tag 1-3 | 3 Tage              | Critical Blocker: Privacy Policy, AGB, Account-Löschung, Passwort-Reset |
| Woche 1, Tag 4-5 | 2 Tage              | Konfiguration: EAS ID, RevenueCat Key, CORS, Impressum                  |
| Woche 2, Tag 1-2 | 2 Tage              | Monitoring: Sentry integrieren, Safety Webhook konfigurieren            |
| Woche 2, Tag 3-5 | 3 Tage              | UX Polish: Onboarding, Empty States, LLM_API_KEY Validierung            |
| **Gesamt**       | **~10 Arbeitstage** | Beta-Launch möglich                                                     |

---

_Dieser Audit wurde am 13. März 2026 auf Basis einer vollständigen Repository-Analyse erstellt. Alle Dateiverweise beziehen sich auf den Stand des Repositories zum Zeitpunkt des Audits._
