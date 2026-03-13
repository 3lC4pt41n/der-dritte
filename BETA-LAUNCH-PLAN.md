# Beta-Launch-Plan — "Der Dritte"

**Erstellt:** 13. März 2026
**Basis:** Integrierter Audit (Claude Opus v4 + OpenAI Codex), beide 6.0/10, NO-GO → GO nach Fixes
**Ziel:** Alle Critical/High Blocker beheben → Beta-Launch in ~10 Arbeitstagen

---

## Übersicht: Was beide Audits übereinstimmend gefunden haben

Beide Audits kommen unabhängig zum identischen Ergebnis: **6.0/10, NO-GO im aktuellen Zustand.**
Die technische Basis (Architektur, RLS, Safety, i18n, DI-Flow) ist stark. Die Lücken liegen
in Legal/Compliance, Monitoring und Release-Readiness. Der v3-Audit mit 9/10 war eine rein
technische Bewertung — korrekt im Scope, aber unzureichend für eine Beta-Launch-Entscheidung.

---

## Phase 1: CRITICAL BLOCKER (Tag 1–3)

> Ohne diese Items ist kein Beta-Launch möglich. App Store Submission wird abgelehnt.

---

### 1.1 Privacy Policy erstellen und verlinken

**Quelle:** Beide Audits — Critical
**Problem:** Keine Datenschutzerklärung vorhanden. Apple und Google lehnen Apps ohne Privacy Policy ab. DSGVO-Pflicht.
**Was zu tun ist:**

- [ ] Privacy Policy Dokument erstellen (DE + EN)
  - Datenverarbeitung durch Supabase (Auth, DB, Realtime)
  - LLM-API-Nutzung: User-Nachrichten werden an OpenAI gesendet
  - RevenueCat Zahlungsdaten
  - Keine Werbung, kein Tracking (aktuell)
  - Aufbewahrungsfristen
  - Kontaktdaten des Verantwortlichen
- [ ] Neuen Screen `PrivacyPolicyScreen.tsx` erstellen (WebView oder ScrollView)
- [ ] Link in `AuthScreen.tsx` bei Registrierung einbauen ("Mit Registrierung akzeptierst du unsere...")
- [ ] Link in Settings/Profil-Bereich (HomeScreen oder neuer SettingsScreen)
- [ ] URL für App Store Listing bereitstellen

**Wer:** Claude/Codex erstellt Entwurf → Anwalt reviewed
**Aufwand:** 4–6h (Entwurf) + Anwalt-Review
**Dateien:** Neuer Screen, `AuthScreen.tsx`, `AppNavigator.tsx`, i18n `de.json`/`en.json`

---

### 1.2 AGB / Terms of Service erstellen und verlinken

**Quelle:** Beide Audits — Critical
**Problem:** Keine Nutzungsbedingungen. Erforderlich für App Stores und rechtliche Absicherung.
**Was zu tun ist:**

- [ ] AGB-Dokument erstellen (DE + EN)
  - Nutzungsbedingungen für KI-Mediator
  - Haftungsausschluss (kein Therapeut, kein Rechtsberater)
  - Verhaltensregeln (kein Missbrauch des Safety-Systems)
  - Zahlungsbedingungen (Tokens, Subscriptions)
  - Kündigung und Datenlöschung
- [ ] Screen `TermsScreen.tsx` erstellen
- [ ] Verlinkung parallel zur Privacy Policy
- [ ] i18n Keys für alle 6 Sprachen

**Wer:** Claude/Codex erstellt Entwurf → Anwalt reviewed
**Aufwand:** 4–6h (Entwurf) + Anwalt-Review
**Dateien:** Neuer Screen, `AuthScreen.tsx`, `AppNavigator.tsx`, i18n-Dateien

---

### 1.3 Account-Löschung implementieren

**Quelle:** Beide Audits — Critical
**Problem:** Apple fordert Account-Deletion seit 2022. DSGVO Art. 17 (Recht auf Löschung). Ohne das keine App Store Zulassung.
**Was zu tun ist:**

- [ ] Supabase Edge Function oder RPC `delete_account` erstellen:
  ```sql
  -- Kaskadiert über FK: messages, essences, room_participants, user_tokens, token_transactions
  -- Dann: auth.users löschen via Admin API
  ```
- [ ] UI: "Account löschen" Button in einem Settings/Profil-Screen
- [ ] Bestätigungsdialog mit Warntext (lokalisiert, alle 6 Sprachen)
- [ ] Nach Löschung: Session beenden, zurück zum Auth-Screen
- [ ] Testen: Alle zugehörigen Daten werden tatsächlich gelöscht

**Wer:** Codex/Claude (Code) + Mensch (Supabase Dashboard Verifizierung)
**Aufwand:** 4–6h
**Dateien:** Neue Migration, neue Edge Function oder RPC, neuer Screen/Modal, i18n-Dateien

---

### 1.4 Impressum (DACH-Pflicht)

**Quelle:** Beide Audits — High/Critical (je nach Zielmarkt)
**Problem:** TMG §5 / DDG §5 — Impressumspflicht für alle deutschen Telemedien.
**Was zu tun ist:**

- [ ] Impressum-Screen oder Link in App
- [ ] Angaben: Name, Anschrift, E-Mail, ggf. Handelsregister
- [ ] Erreichbar von Auth-Screen UND von eingeloggtem Zustand

**Wer:** Mensch (Inhalte) + Codex (Screen)
**Aufwand:** 1–2h
**Dateien:** Neuer Screen oder Footer-Link, `AppNavigator.tsx`

---

## Phase 2: HIGH-PRIORITY FIXES (Tag 3–5)

> Riskant ohne diese Items. Sollte vor Beta-Versand an Tester gefixt sein.

---

### 2.1 Passwort-Reset implementieren

**Quelle:** Beide Audits — High
**Problem:** User die ihr Passwort vergessen, sind ausgesperrt. Grundfunktion.
**Was zu tun ist:**

- [ ] "Passwort vergessen?" Link in `AuthScreen.tsx`
- [ ] Flow: E-Mail eingeben → `supabase.auth.resetPasswordForEmail(email)` → Bestätigungstext
- [ ] Optional: Deep-Link-Handling für Reset-URL (Expo Linking)
- [ ] i18n Keys für alle 6 Sprachen

**Wer:** Codex
**Aufwand:** 2–4h
**Dateien:** `src/screens/AuthScreen.tsx`, i18n-Dateien

---

### 2.2 setup.sh Security Fix (LLM-Key Leak)

**Quelle:** Codex-Audit — High (nur von Codex gefunden)
**Problem:** `setup.sh` Z. 128–130 schreibt `LLM_API_KEY` als `EXPO_PUBLIC_LLM_API_KEY` in `.env`. `EXPO_PUBLIC_*` Variablen werden in den App-Bundle eingebettet und sind im JavaScript-Bundle sichtbar. Der LLM-Key gehört ausschließlich in Supabase Secrets.
**Was zu tun ist:**

- [ ] `setup.sh` Z. 128–130 entfernen (die drei `EXPO_PUBLIC_LLM_*` Zeilen)
- [ ] `.env.example` ist bereits korrekt (enthält keine LLM-Keys) — keine Änderung nötig
- [ ] Kommentar in `setup.sh` ergänzen: "LLM-Keys sind Supabase Secrets, nicht im App Bundle"

**Wer:** Codex
**Aufwand:** 15 min
**Dateien:** `setup.sh`

---

### 2.3 EAS Project ID und RevenueCat Key konfigurieren

**Quelle:** Beide Audits — High
**Problem:** `app.json` Z. 29: `"projectId": "your-eas-project-id"` — Platzhalter. Ohne echte ID kein EAS Build. RevenueCat Key in `.env` ist ebenfalls Platzhalter.
**Was zu tun ist:**

- [ ] EAS-Projekt bei expo.dev erstellen
- [ ] `app.json` → `eas.projectId` mit echtem Wert ersetzen
- [ ] RevenueCat-Projekt konfigurieren und API-Key in `.env` setzen
- [ ] RevenueCat Product IDs verifizieren gegen `usePurchases.ts`/`purchases.ts`

**Wer:** Mensch (Tim)
**Aufwand:** 30–60 min
**Dateien:** `app.json`, `.env`

---

### 2.4 CORS in Production einschränken

**Quelle:** Beide Audits — High
**Problem:** Wenn `CORS_ALLOWED_ORIGINS` nicht als Supabase Secret gesetzt ist, erlaubt die Edge Function **alle Origins** (index.ts Z. 27–28).
**Was zu tun ist:**

- [ ] `CORS_ALLOWED_ORIGINS` als Supabase Secret setzen (Production + Staging)
- [ ] Wert: Kommaseparierte Liste der erlaubten Origins (z.B. `exp://`, App-Bundle-ID)
- [ ] Für Mobile-Apps: Prüfen ob CORS überhaupt greift (Native Requests haben keinen Origin-Header) — ggf. leere Origin als erlaubt beibehalten, aber Browser-Zugriff blockieren

**Wer:** Mensch (Supabase Dashboard)
**Aufwand:** 30 min
**Dateien:** Keine Code-Änderung, nur Supabase Secret

---

### 2.5 Error Tracking integrieren (Sentry)

**Quelle:** Beide Audits — High
**Problem:** Kein Crash-Reporting, kein Error-Tracking. In der Beta fliegt man blind.
**Was zu tun ist:**

- [ ] `npm install @sentry/react-native`
- [ ] Sentry-Projekt erstellen (sentry.io)
- [ ] `App.tsx`: `Sentry.init()` mit DSN
- [ ] `ScreenErrorBoundary.tsx`: `Sentry.captureException(error)` ergänzen
- [ ] Edge Function: Structured Error-Logging mit Sentry oder alternatives Log-Drain
- [ ] Source Maps für Expo konfigurieren (`sentry-expo` oder manual upload)

**Wer:** Codex/Claude (Code) + Mensch (Sentry-Account)
**Aufwand:** 2–4h
**Dateien:** `package.json`, `App.tsx`, `ScreenErrorBoundary.tsx`, `app.json`

---

## Phase 3: QUALITY & HARDENING (Tag 6–8)

> Wichtig für Beta-Qualität. Nicht blockierend, aber stark empfohlen.

---

### 3.1 Auth Listener Cleanup in App.tsx

**Quelle:** Codex-Audit — Medium (nur von Codex gefunden)
**Problem:** `App.tsx` Z. 41 — `supabase.auth.onAuthStateChange()` wird aufgerufen, aber die Subscription wird nie unsubscribed. Bei Re-Renders kann das zu Memory Leaks und doppelten Callbacks führen.
**Was zu tun ist:**

- [ ] Return-Wert von `onAuthStateChange` speichern
- [ ] In `useEffect` Cleanup-Funktion zurückgeben:
  ```typescript
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(...);
    return () => subscription.unsubscribe();
  }, []);
  ```

**Wer:** Codex
**Aufwand:** 15 min
**Dateien:** `App.tsx`

---

### 3.2 LLM_API_KEY Validierung in Edge Function

**Quelle:** Claude-Audit — Medium
**Problem:** `index.ts` Z. 1257: `Deno.env.get('LLM_API_KEY')!` — Non-null assertion. Bei fehlendem Key crasht die Funktion mit kryptischem Fehler statt klarer Meldung.
**Was zu tun ist:**

- [ ] Startup-Validierung ergänzen:
  ```typescript
  const LLM_API_KEY = Deno.env.get('LLM_API_KEY');
  if (!LLM_API_KEY) {
    console.error('FATAL: LLM_API_KEY not configured');
  }
  ```
- [ ] In `callLLM()` prüfen und 503 zurückgeben statt crash

**Wer:** Codex
**Aufwand:** 15 min
**Dateien:** `supabase/functions/mediate/index.ts`

---

### 3.3 Dead Code entfernen

**Quelle:** Codex-Audit hat spezifische Kandidaten genannt, Claude-Audit allgemein
**Was zu tun ist:**

- [ ] `MessageBubble.tsx` — wird nirgends importiert (bestätigt: 0 Imports in `src/`). Entfernen oder als Referenz-Komponente kennzeichnen.
- [ ] Unbenutzte Exporte in `messages.ts`, `rooms.ts`, `essences.ts` prüfen und ggf. entfernen
- [ ] Leeres `server/` Verzeichnis entfernen (falls vorhanden)
- [ ] `supabase/.temp/cli-latest` aus Repo entfernen, zu `.gitignore` hinzufügen
- [ ] Alte Audit-Reports (`AUDIT-REPORT.md`, `AUDIT-REPORT-v2.md`, `AUDIT-REPORT-v3.md`) in `docs/` verschieben oder entfernen

**Wer:** Codex
**Aufwand:** 30 min
**Dateien:** Diverse (siehe oben)

---

### 3.4 Safety Alert Webhook konfigurieren

**Quelle:** Beide Audits — Medium/High
**Problem:** Safety-Incident-System ist implementiert, aber `SAFETY_ALERT_WEBHOOK_URL` ist nicht konfiguriert. Safety-Incidents werden nur in die DB geloggt, niemand wird benachrichtigt.
**Was zu tun ist:**

- [ ] Webhook-Empfänger einrichten (Slack-Webhook, E-Mail-Service, oder PagerDuty)
- [ ] `SAFETY_ALERT_WEBHOOK_URL` und `SAFETY_ALERT_WEBHOOK_BEARER_TOKEN` als Supabase Secrets setzen
- [ ] Test-Safety-Nachricht senden und Delivery verifizieren
- [ ] `SAFETY-ALERTING-RUNBOOK.md` aktualisieren mit echten Webhook-Details

**Wer:** Mensch (Tim)
**Aufwand:** 2–4h
**Dateien:** Supabase Secrets + `docs/SAFETY-ALERTING-RUNBOOK.md`

---

### 3.5 Onboarding / Erster Screen für neue User

**Quelle:** Claude-Audit — Medium
**Problem:** Nach Language-Picker und Auth gibt es keinen Hinweis was "Der Dritte" ist oder wie es funktioniert. Leere HomeScreen ohne Rooms hat keinen Erklärtext.
**Was zu tun ist:**

- [ ] 1–3 Onboarding-Screens nach erster Registrierung:
  - Was ist "Der Dritte"?
  - Wie funktioniert es? (Room erstellen → Privat klären → Gemeinsam reden)
  - KI-Transparenz-Hinweis
- [ ] Alternativ: Inline-Onboarding auf leerem HomeScreen
- [ ] Empty State auf HomeScreen mit CTA ("Erstelle deinen ersten Room")

**Wer:** Claude/Codex
**Aufwand:** 4–6h
**Dateien:** Neue Screen(s), `AppNavigator.tsx`, `HomeScreen.tsx`, i18n-Dateien

---

### 3.6 Analytics-Integration

**Quelle:** Beide Audits — Medium
**Problem:** Keine Nutzungsmetriken. Kein Wissen über: DAU, Messages/Tag, Token-Verbrauch, Paywall-Conversion, Safety-Trigger-Rate.
**Was zu tun ist:**

- [ ] PostHog, Mixpanel oder Amplitude integrieren
- [ ] Key Events tracken:
  - `signup_completed`
  - `room_created`
  - `message_sent` (mit mode: private/shared)
  - `mediation_received`
  - `safety_triggered`
  - `paywall_viewed` / `purchase_completed`
  - `account_deleted`
- [ ] Datenschutz: Consent prüfen (DSGVO)

**Wer:** Codex/Claude (Code) + Mensch (Account Setup)
**Aufwand:** 3–5h
**Dateien:** `package.json`, `App.tsx`, diverse Screens

---

## Phase 4: VOR PUBLIC LAUNCH (Post-Beta)

> Akzeptabel für geschlossene Beta. Muss vor GA gefixt werden.

---

### 4.1 Edge Function Refactoring (Monolith aufteilen)

- [ ] `index.ts` (2042 Zeilen) in Module aufteilen:
  - `prompts.ts` — System-Prompts (Z. 460–882)
  - `safety.ts` — Safety Patterns, Detection, Responses (Z. 884–1207)
  - `essence.ts` — Essence Extraction, Parsing (Z. 1283–1394)
  - `llm.ts` — LLM-Call-Logic (Z. 1255–1281)
  - `handler.ts` — Request-Handler (Z. 1418–2042)

**Aufwand:** 8–16h | **Wer:** Codex/Claude

### 4.2 Persistentes Rate Limiting

- [ ] In-Memory Rate Limiting (Z. 1396) ersetzen durch Supabase-basiertes oder Redis-basiertes Limiting
- [ ] Shared State über alle Edge-Function-Instanzen

**Aufwand:** 2–4h | **Wer:** Codex

### 4.3 Accessibility (Screenreader)

- [ ] `accessibilityLabel`, `accessibilityRole`, `accessibilityHint` auf allen interaktiven Elementen
- [ ] 0 Treffer in aktuellem Codebase — vollständig fehlend

**Aufwand:** 4–6h | **Wer:** Codex

### 4.4 Fehlende Tests ergänzen

- [ ] Unit Tests: `usePurchases.ts`, `src/lib/db/*.ts`, `src/lib/errors.ts`, `src/i18n`
- [ ] Edge Function Tests: Safety Detection, Forbidden Output, Translation, Bilingual Path, Rate Limiting
- [ ] E2E: Private Chat → Mediator-Antwort, Shared Bridge, Token-Kauf, Safety-Trigger, Dual-Language

**Aufwand:** 12–20h | **Wer:** Codex

### 4.5 iOS Build Validierung in CI

- [ ] `validate-build.sh` um iOS-Export erweitern
- [ ] Alternativ: EAS Build in CI integrieren

**Aufwand:** 2–4h | **Wer:** Codex + Mensch

### 4.6 Performance Monitoring

- [ ] LLM-Response-Zeiten loggen (Edge Function)
- [ ] API-Latenz tracken (Client-Side)
- [ ] Structured Logging mit Request-ID, Room-ID, Mode (statt `console.*`)

**Aufwand:** 3–5h | **Wer:** Codex

### 4.7 DSGVO-Dokumentation

- [ ] Verarbeitungsverzeichnis (Art. 30 DSGVO)
- [ ] Auftragsverarbeitungsvertrag mit OpenAI (DPA)
- [ ] Auftragsverarbeitungsvertrag mit Supabase
- [ ] Auftragsverarbeitungsvertrag mit RevenueCat

**Aufwand:** Variable | **Wer:** Mensch + Anwalt

---

## Timeline-Übersicht

```
Tag 1–3:   Phase 1 (Critical: Legal + Account-Löschung)
Tag 3–5:   Phase 2 (High: PW-Reset, Sentry, Config, setup.sh)
Tag 6–8:   Phase 3 (Quality: Cleanup, Webhook, Onboarding, Analytics)
Tag 9–10:  Final Testing + App Store Submission vorbereiten
─────────────────────────────────────────────────────────
Tag 11+:   BETA LAUNCH
```

---

## Aufgabenverteilung

| Wer              | Aufgaben                                                                                                                                | Geschätzter Aufwand |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| **Tim (Mensch)** | EAS ID setzen, RevenueCat Key, CORS Secret, Safety Webhook, Impressum-Inhalte, Anwalt beauftragen                                       | ~4–6h               |
| **Codex/AI**     | PW-Reset, setup.sh Fix, Auth Cleanup, LLM-Key Validation, Dead Code, Sentry-Integration, Onboarding, Analytics, Account-Löschung (Code) | ~20–30h             |
| **Claude**       | Privacy Policy Entwurf, AGB Entwurf, Legal Screen Templates                                                                             | ~6–10h              |
| **Anwalt**       | Privacy Policy Review, AGB Review, DSGVO-Prüfung                                                                                        | extern              |

---

## Validierung: Was sagt dieses Audit über den v3-Audit?

Der v3-Audit (9/10) war eine **rein technische Code-Bewertung** und in diesem Scope nicht falsch.
Die Architektur, RLS, Safety-System und i18n _sind_ tatsächlich auf einem hohen Niveau.

Aber ein Beta-Readiness-Audit muss breiter schauen: Legal, Monitoring, Release-Readiness,
UX-Completeness. In diesen Dimensionen hat das Projekt echte Lücken — alle behebbar,
aber aktuell nicht ausreichend für einen öffentlichen Beta-Launch.

**Die gute Nachricht:** Keiner der Blocker ist architektonisch. Es sind alles additive Tasks
(neue Screens, neue Dokumente, neue Integrationen). Das Fundament ist solide.

---

_Dieser Plan basiert auf zwei unabhängigen Audits vom 13. März 2026._
