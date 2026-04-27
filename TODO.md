# TODO — Der Dritte Launch

**Aktuelle Phase**: Phase 1 — Diagnose
**Letzte Aktualisierung**: 2026-04-26 (Cowork, **rekonstruiert nach Branch-Merge-Reset**)
**Tims Stunden-Budget diese Woche**: 3-5h

> ⚠️ **Hinweis**: Diese TODO.md wurde zwischenzeitlich auf den Initial-State zurückgesetzt (vermutlich beim Branch-Merge feature/safety-patterns-bg-el-ro-sq → main). Alle Einträge unten sind aus dem Sessionverlauf rekonstruiert. Falls du eine Variante mit zusätzlichen Einträgen woanders hast, mergen — sonst gilt dieser Stand.

---

## 🔥 Now (diese Woche, KW17)

- [x] ~~Stunden-Tracking KW17~~ — abgeschlossen 2026-04-26 (siehe Decisions Log: Sa ~45 Min + So ~4h = ~4h45m, knapp am oberen Rand des 3-5h-Budgets, vollständig produktiv durch Codex-Parallelisierung).
- [ ] Tim beantwortet die "Offene Fragen" zu Frontend (5) und Backend (6) in `LAUNCH_DIAGNOSE.md` — Owner: Tim — ETA: 2026-05-03 (Sonntag)
- [x] ~~git-State aufräumen: LAUNCH_DIAGNOSE.md nach Branch-Switch aus Commit `46e3af0` wiederhergestellt und zusammen mit TODO.md gesichert.~~ — abgeschlossen 2026-04-26

## 📅 Next (KW18-19)

- [x] ~~LAUNCH_DIAGNOSE.md Abschnitt 1.1 Analytics-Section befüllen~~ — abgeschlossen 2026-04-26 (Cowork). 21 Events inventarisiert (19 Frontend + 2 Edge), 5 Funnel-Hypothesen, 5 Pre-Beta-Risiken. Wichtigster Befund: **Email als identify-Trait → PII in PostHog** (Privacy-Policy-Pflicht für 1.2). Funnel-Lücken: kein `paywall_dismissed`, `package_selected`, `purchase_failed`, `invite_sent`, `onboarding_started` — Conversion-Loss-Diagnose unmöglich.
- [x] ~~Drei Work Orders für PostHog-Pre-Beta schreiben~~ — abgeschlossen 2026-04-26 (Cowork): Email-Hash, 5 Funnel-Events, Funnel-Setup. Funnel-Setup explizit auf **Cowork via Browser-Automation** als Default umgestellt (Tim-Korrektur: "wieso schlägst du nicht selbst Browser-Automation vor, Tim ist faul" — fair point, war Cowork-Versäumnis in der Tool-Annahme).
- [ ] LAUNCH_DIAGNOSE.md Abschnitt 1.2 Compliance & Store-Readiness — Owner: Tim (Privacy/ToS-Audit) + Cowork (Checkliste) — ETA: 2026-05-10
- [ ] LAUNCH_DIAGNOSE.md Abschnitt 1.3 Business-Diagnose: EINE Zielgruppe entscheiden, EIN Pain Point, Pricing-Hypothese, Trial-Conversion-Hypothese — Owner: Tim (Entscheidungen) — ETA: 2026-05-10
- [ ] Top-5-Launch-Blocker priorisieren — Owner: Cowork (Vorschlag) / Tim (Entscheidung) — ETA: 2026-05-15
- [ ] Top-5-Risiken mit Mitigation — Owner: Cowork (Vorschlag) / Tim (Entscheidung) — ETA: 2026-05-15
- [ ] CLAUDE.md "Aktiver Sprint" auf Stand bringen (5 Themen: was ist DONE, was hängt?) — Owner: Tim — ETA: 2026-05-03

## 🔧 Pre-Beta / Pre-Launch (Codex-Work-Orders & Tim-Aufgaben)

- [x] ~~Codex bearbeitet Work Order [`work_orders/2026-04-26_webhook-refund-handling.md`](work_orders/2026-04-26_webhook-refund-handling.md) — `case 'REFUND'` mit Clamp-Logik, Consumable + Subscription. **Launch-Blocker**.~~ — abgeschlossen 2026-04-26, Commit `db3577e`
- [x] ~~Codex bearbeitet Work Order [`work_orders/2026-04-26_webhook-sandbox-filter.md`](work_orders/2026-04-26_webhook-sandbox-filter.md) — `ALLOW_SANDBOX_WEBHOOK` ENV-Flag, Sandbox-Skip vor Token-Mint. **Beta-Blocker** (vor TestFlight).~~ — abgeschlossen 2026-04-26
- [x] ~~**⚠️ Webhook-Work-Orders konflikten** (selber File `revenuecat-webhook/index.ts`). Sequenziell mergen oder kombinierter Branch.~~ — sequenziell umgesetzt auf `main`
- [ ] **REVENUECAT_WEBHOOK_SECRET in Production verifizieren** — Auth wird komplett übersprungen wenn ENV fehlt. 1 Min in Supabase Console. — Owner: Tim — ETA: 2026-05-03
- [ ] Live-Test RevenueCat-Webhook End-to-End: Sandbox-Purchase → Webhook hits → Tokens minted, in TestFlight verifizieren — Owner: Tim — ETA: vor Phase 3
- [x] ~~Codex bearbeitet Work Order Email-Hash~~ — geliefert und gepusht, Commit `eeb379d`. Neue PostHog-Identifies senden `email_hash` statt Klartext-`email`.
- [x] ~~Codex bearbeitet Work Order [`work_orders/2026-04-26_funnel-events-conversion.md`](work_orders/2026-04-26_funnel-events-conversion.md) — 5 Events: `onboarding_started`, `paywall_dismissed`, `package_selected`, `purchase_failed`, `invite_sent`. **Beta-Blocker**.~~ — geliefert und gepusht, Commit `3b4ca79`.
- [ ] **Cowork** bearbeitet Work Order [`work_orders/2026-04-26_posthog-funnel-setup.md`](work_orders/2026-04-26_posthog-funnel-setup.md) **via Browser-Automation** (Claude-in-Chrome) sobald Funnel-Events live sind. Tim öffnet PostHog-Tab in Chrome, sagt "los", Cowork klickt 5 Funnels + Dashboard durch (~10-20 Min). Backup-Variante B = Tim manuell, Variante C = Codex API-Skript. **Beta-Voraussetzung**. — Owner: Cowork (default), Tim (Backup) — ETA: vor Phase 3, sofort nach Funnel-Events-Merge
- [ ] **⚠️ Reihenfolge der drei PostHog-Tasks**: Email-Hash (parallel) → Funnel-Events (zuerst) → Funnel-Setup in PostHog (nach Events live). — Owner: Tim (Koordination)
- [ ] **OpenAI Cap-Realismus prüfen vor Beta**: aktueller Cap $150/Monat global. Bei 10-20 Beta-Usern × 5-10 Turns/Tag droht Überschreitung. Cap erhöhen oder `LLM_REASONING_EFFORT=low` für günstige Modi. — Owner: Tim — ETA: vor Phase 3 Beta-Start
- [ ] **Native-Review-Outsourcing für 4 Sprachen** (bg/el/ro/sq, Email + Safety) — bleibt Phase-4-Blocker. Codex hat Drafts in `main` (Commit `484f7a1`), Tests aktiv (Risk-Acceptance dokumentiert), aber ohne Native-Review NICHT launch-fähig. 4 Anbieter finden + Budget freigeben (~50-150€ pro Sprache). — Owner: Tim — ETA: vor App-Submission

## 🧊 Backlog (geparkt, später entscheiden)

- [ ] 16 MDs in `docs/audits/` Stichprobenartig sichten (welche obsolet?) — nur falls Zeit übrig in Phase 1
- [ ] Barrel-Exports in `src/lib/`, `src/hooks/`, `src/components/` (CLAUDE.md, bekannte Schuld) — Phase 5
- [ ] Test-Coverage-Messung automatisieren — Phase 2 oder 3
- [ ] Persona-basierte Simulations-Suite — Phase 2 oder 3
- [ ] Multi-Provider LLM-Abstraktion (Claude/Anthropic als 2. Provider) — Phase 5
- [ ] `LLM_REASONING_EFFORT` pro Mode tunen (high für DEESCALATE_REWRITE etc.) — Phase 5

## ✅ Recently Done (heute, 2026-04-26)

- [x] ~~Audit-MD-Wildwuchs aus Repo-Root entfernen~~ — Tim, Commit `754d21d Reorganize project documents` (23 MDs nach `docs/audits/`)
- [x] ~~Architecture-Doku ergänzen~~ — Tim, Commit `b7b0de4 Add architecture documentation`
- [x] ~~TODO.md anlegen~~ — Cowork
- [x] ~~LAUNCH_DIAGNOSE.md anlegen~~ — Cowork (Frontend + Backend befüllt)
- [x] ~~CLAUDE.md Drift-Punkte korrigieren (16→18 Komponenten, 21→26 Sprachen, 22→Safety-Coverage, Sprint-Stand 26.04., Bekannte Schulden aktualisiert, llm-health Function gelistet)~~ — Cowork
- [x] ~~Work Order für Codex zur 4-Sprachen-Lücke (bg/el/ro/sq) anlegen~~ — Cowork ([`work_orders/2026-04-26_sprachen-luecke-bg-el-ro-sq.md`](work_orders/2026-04-26_sprachen-luecke-bg-el-ro-sq.md))
- [x] ~~Codex-Lieferung Sprachen-Lücke~~ — Codex, Commit `484f7a1`. Track A spec-konform, Track B mit Constraint-Verletzungen (Risk-Acceptance dokumentiert, siehe Decisions Log)
- [x] ~~OpenAI Project-Budget-Cap setzen~~ — Tim, $150/Monat global in OpenAI Console (vor 2026-04-26)
- [x] ~~LAUNCH_DIAGNOSE 1.1 LLM-Section befüllen~~ — Cowork. Provider gpt-5.4 auf OpenAI Responses API, Safety-Classifier gpt-4.1-mini, alle Mediation OS v2-Module ✅, 8 offene Fragen alle beantwortet
- [x] ~~Work Orders für `llm-health` und Mediation-Turn-Logs schreiben~~ — Cowork (beide in `work_orders/`)
- [x] ~~Codex-Lieferung llm-health Edge Function~~ — Codex, Commit `cd9c696`. 251 LOC Function mit Dependency-Injection, 186 LOC Tests (5 Cases), `_shared/sentry.ts` erweitert, `supabase/config.toml` Function-Registration, CLAUDE.md-Eintrag
- [x] ~~Codex-Lieferung Mediation-Turn-Logs in PostHog~~ — Codex, Commit `d4d4cbc`. 91 LOC neuer Test, `mediation-flow.ts` refactored mit `captureEvent`-Integration, Test-Hooks
- [x] ~~LAUNCH_DIAGNOSE 1.1 Payments-Section befüllen~~ — Cowork. 5 SKUs, Webhook-Architektur, Dual-Wallet, RPC-Hardening verifiziert. **3 Pre-Beta/Launch-Risiken identifiziert**: Webhook-Secret-Skip, Refund-Lücke, Sandbox-Filter fehlt
- [x] ~~Codex-Work-Orders für REFUND-Event und Sandbox-Filter schreiben~~ — Cowork (beide in `work_orders/`)
- [x] ~~Codex-Lieferung RevenueCat REFUND-Handling~~ — Codex, Commit `db3577e`. Consumable-Refunds clampen gegen `purchased_balance`; Subscription-Refunds revoken Entitlement/Balance.
- [x] ~~Codex-Lieferung RevenueCat Sandbox-Filter~~ — Codex. `ALLOW_SANDBOX_WEBHOOK` default false, Sandbox-Skip vor Wallet-Mutation, Operations-Doku ergänzt.

---

## Phase 1 — Exit Criteria

(siehe `references/phase_1_diagnose.md` im Skill für Details)

- [x] Repo-Audit vollständig (Frontend ✅, Backend ✅, LLM ✅, Payments ✅, **Analytics ✅**, Feature-Matrix 🟢, 1 Feld noch offen: `Referral`)
- [ ] Compliance-Check vollständig (1.2): Privacy, ToS, GDPR, Apple/Google Review-Risiken
- [ ] Business-Diagnose vollständig (1.3): EINE Zielgruppe, EIN Pain Point, Differenzierung, Pricing-Hypothese, Trial-Conversion-Hypothese
- [ ] LAUNCH_DIAGNOSE.md im Repo vollständig (1.1 ~85% / 1.2 0% / 1.3 0%)
- [ ] Top-5-Launch-Blocker identifiziert und priorisiert
- [ ] Top-5-Risiken identifiziert und mit Mitigation
- [ ] Side-Project-Stunden-Realität dokumentiert (mind. 2 Wochen Tracking)
- [ ] Tim hat die Diagnose gelesen und freigegeben

## 🔥 NEW Pre-Beta-Blocker (entdeckt 2026-04-26 via Cowork-Browser-Automation)

- [x] ~~Frontend-PostHog-Tracking ist auf Web kaputt — Root-Cause IDENTIFIZIERT (2026-04-26 Cowork-Audit von web-deploy.yml + git tags).~~ Codex-Fix umgesetzt: Web-Deploy triggert jetzt auf relevante Pushes nach `main`, exportiert `EXPO_PUBLIC_POSTHOG_API_KEY`/`EXPO_PUBLIC_POSTHOG_HOST`, akzeptiert `POSTHOG_API_KEY` als Fallback und validiert den Key hart vor `expo export`. EAS Build/Update bekommen dieselbe Frontend-Env. Re-Test in PostHog nach Deploy bleibt offen. — Owner: Codex (Fix) / Tim oder Cowork (Re-Test)
- [x] ~~Web-Deploy-Pipeline veraltet (5 Wochen, 64 Commits Lücke).~~ Push-to-main-Trigger für relevante Web-App-Dateien ergänzt.
- [ ] **GitHub-Secrets Inventar prüfen (Tim-Aufgabe)**: Mindestens `EXPO_PUBLIC_POSTHOG_API_KEY` oder `POSTHOG_API_KEY` muss als Repo-Secret vorhanden sein; optional `EXPO_PUBLIC_SENTRY_DSN` oder `SENTRY_DSN`. `EXPO_PUBLIC_POSTHOG_HOST` ist im Workflow auf `https://eu.i.posthog.com` gesetzt. — Owner: Tim — ETA: vor nächstem Web-Deploy
- [ ] **PostHog-Funnel-Setup ist BLOCKIERT bis Re-Test grün ist.** Code-Fix ist da; jetzt Web-Deploy laufen lassen und Cowork-Browser-Automation erneut ausführen. Sobald Frontend-Events im Activity-Log auftauchen, Funnel-Setup starten. — Owner: Cowork (wartet auf Deploy/Re-Test) — ETA: nach Frontend-Fix-Deploy

## 🚧 Blocker

- **TODO.md-Reset durch Branch-Merge** (heute aufgetaucht, rekonstruiert). Falls noch andere Files betroffen sind, vor Sessionende verifizieren.

## ❓ Open Questions for Tim

> Volle Liste in `LAUNCH_DIAGNOSE.md` Abschnitten "Offene Fragen". Hier nur die TOP-Fragen, die Cowork blockieren:

- **Sprint-Stand**: Welche der 5 Sprint-Themen aus CLAUDE.md sind faktisch DONE, was hängt?
- **Sprachen-Reichweite-Lücke**: 26 i18n-Sprachen Status quo, aber Safety + Email nur für 22 (4-Sprachen-Lücke = bg/el/ro/sq, Codex-Drafts + Native-Review pending). Vor Launch: Lücke schließen oder 4 Sprachen ausschließen.
- **Letzter erfolgreicher Build**: iOS+Android EAS — wann zuletzt grün? Wann letztes TestFlight?
- **derdritte.app**: Domain — Site live? Privacy/ToS auf der Domain? Marketing-Page?
- **Zielgruppe**: Bis Phase-1-Ende muss EINE primäre Zielgruppe stehen. Paare? Co-Eltern? Mehrere?

---

## 📜 Decisions Log (chronologisch, nicht löschen)

- **2026-04-26** — Phase 1 (Diagnose) als formaler Launch-Phasen-Start gesetzt. — Begründung: Keine TODO/LAUNCH_DIAGNOSE/LAUNCH_PLAN im Repo. Tim bestätigt: "Reine Code-Audits, kein Launch-Prep."
- **2026-04-26** — Stunden-Budget Phase 1: 3-5h/Woche → Phase 1 läuft ~2-3 Wochen. — Begründung: Tim-Selbstauskunft KW17.
- **2026-04-26** — TODO.md im Repo-Root ist Single Source of Truth für Launch-Status. — Begründung: Skill-Regel 3.
- **2026-04-26** — Repo lag März/April 2026 ca. 1 Monat still wegen anderer Themen (Content Finder, Leonidas, Analytics System). Letzte produktive Migration: 2026-03-29 (`shared_room_v2`). Heute Wiederaufnahme + Doku-Reorganisation. — Begründung: Tim-Selbstauskunft.
- **2026-04-26** — Erst-Audit: Repo ist technisch deutlich weiter als beim Phasen-Start angenommen. App-Store-Connect-Eintrag (App-ID <ASC-APP-ID-REDACTED>) und Google-Play-Console-Eintrag bestehen, Sentry/PostHog/RevenueCat sind integriert, EAS Build + Updates eingerichtet, 7 Edge Functions, 42 Migrations. — Konsequenz: Phase 1 ist weniger Code-Audit und mehr Compliance + Business-Schärfung. Phase 2 (Plan) wird voraussichtlich kurz, Phase 3 (Beta) könnte schnell starten — IF Compliance + Business sauber sind.
- **2026-04-26** — App-Version-Drift bereinigt: echte App-/Runtime-Version ist 0.4.0. `package.json` und `package-lock.json` auf 0.4.0 synchronisiert; lokale `ios.buildNumber`/`android.versionCode` entfernt, weil EAS mit `appVersionSource: remote` die echten Build-Versionen verwaltet (iOS 16, Android 21). — Tim-Aktion.
- **2026-04-26** — 4-Sprachen-Lücke (bg/el/ro/sq) wird "formvollendet nachgezogen" statt für Launch ausgeschlossen. Track A (Email-Templates) als Codex-Work-Order, mechanisch, niedriges Risiko. Track B (Safety-Patterns) als Codex-Draft mit zwingendem Native-Review (Tim outsourct). Aufwand-Schätzung: 30-52h Tim + 4× externe Native Speaker (~50-150€ pro Sprache).
- **2026-04-26** — Codex-Auslieferung Work Order Sprachen-Lücke per Commit `484f7a1`: Track A vollständig spec-konform (20 HTML-Files, DRAFT-Header). Track B teilweise spec-konform: Pattern-Blöcke mit DRAFT-Header in `safety.ts` ✓, aber **Constraint-Verletzungen**: (a) `safety-bg-el-ro-sq.test.ts` enthält 4 aktive `Deno.test`-Calls statt durchgängig `Deno.test.ignore`, (b) Commit ging direkt auf `main` statt Draft-PR mit `do-not-merge`. — **Risk-Acceptance durch Tim**: Status quo bleibt, kein Patch. **Bindende Folge-Bedingungen**: (i) Native-Speaker-Review für alle 4 Sprachen bleibt Pflicht VOR Launch (Phase 4-Blocker). (ii) Grüne Tests in CI werden niemals als Beleg gewertet (zirkulär). (iii) Falls Native-Review False-Negatives findet: Tests + Patterns korrigieren. (iv) Vor App-Submission: DRAFT-Kommentare entfernt, Native-Review-Approval-Stempel.
- **2026-04-26** — Multi-Provider-Roadmap: Tim akzeptiert Single-OpenAI-Lock-In für Launch. Anthropic Claude soll in Phase 5 (Post-Launch) als zweiter LLM-Provider ergänzt werden. — Begründung: Risiko-Diversifikation gegen Account-Sperre / Provider-Outage / Pricing-Änderungen.
- **2026-04-26** — `LLM_REASONING_EFFORT` aktuell global `medium`. Tim akzeptiert "pro Mode tunen" als sinnvoll, aber Phase 5, nicht Launch-Blocker.
- **2026-04-26** — Drei neue Bekannte Schulden in CLAUDE.md aufgenommen: Phantom-Function `llm-health` (leerer Ordner), Mediation-Turn-Logs nicht aggregiert (`console.info` only), Sprachen-Lücke bestehend. **Folge**: 2 Codex-Work-Orders geschrieben + ausgeführt (siehe Recently Done).
- **2026-04-26** — OpenAI-Budget-Cap aktuell $150/Monat global (Tim hat schon vorher gesetzt). Cowork-Schätzung: bei 10-20 Beta-Usern × 5-10 Mediation-Turns/Tag mit `gpt-5.4` + `medium` reasoning droht $210-450/Monat → Cap-Überschreitung mitten in Beta. — Konsequenz: Now-Task für Phase 3 Beta-Setup, entweder Cap erhöhen oder `LLM_REASONING_EFFORT` granular tunen.
- **2026-04-26** — Codex-Lieferungen `cd9c696` (llm-health) + `d4d4cbc` (Mediation-Turn-Logs in PostHog) sauber in main gemerged. Beide Spec-konform + zusätzliche Test-Hooks und Dependency-Injection geliefert (mehr als verlangt). CLAUDE.md "Bekannte Schulden": llm-health-Phantom + Mediation-Turn-Logs-Lücke entfernt.
- **2026-04-26** — Payments-Audit (LAUNCH_DIAGNOSE 1.1) ergab 3 Pre-Beta/Launch-Risiken: (a) `REVENUECAT_WEBHOOK_SECRET`-Skip wenn ENV fehlt → Production-Verifikations-Task; (b) REFUND-Event nicht behandelt → Codex-Work-Order; (c) Sandbox-Events nicht gefiltert → Codex-Work-Order. Beide Webhook-Work-Orders editieren denselben File — sequenziell oder konsolidieren.
- **2026-04-26** — TODO.md zwischenzeitlich auf Initial-State zurückgefallen (vermutlich beim Merge von feature/safety-patterns-bg-el-ro-sq → main). Cowork hat den Stand aus dem Sessionverlauf rekonstruiert. Lehre: vor Branch-Switch alle uncommitted Changes committen ODER stashen, NICHT untracked-only auf einem feature-branch arbeiten.
- **2026-04-26** — **Cowork-Tool-Annahme korrigiert**: Tim hat zu Recht gepusht, dass Cowork bei UI-Click-Through-Aufgaben (PostHog-Funnel-Setup) Browser-Automation einsetzen soll, nicht Tim oder Codex damit belasten. Cowork hatte das in der alten Tool-Trennung (Codex implementiert / Tim klickt UI / Cowork auditiert) übersehen. Funnel-Setup-Work-Order entsprechend auf "Cowork via Browser-Automation als Default" umgestellt. — **Lehre für künftige Work-Order-Einschätzungen**: bei manueller UI-Arbeit zuerst prüfen, ob Cowork-Browser-Tools die saubere Lösung sind — VOR Tim oder Codex.

- **2026-04-26** — **Cowork-Browser-Automation deckt zwei harte Pre-Beta-Blocker auf, die per `grep` unsichtbar gewesen wären**:
  - **Blocker 1 (Workflow-Lücke)**: `web-deploy.yml` triggerte nur auf `tags: v*`, letzter Tag `v0.4.1` vom 24.03.2026 — Web-App war 64 Commits / 5 Wochen veraltet. ENV-Variablen für PostHog + Sentry fehlten komplett im env-Block. Codex hat per `8717697` gefixt (Push-zu-main-Trigger + ENV-Block). `eas-build.yml` parallel mit dem gleichen Fix versehen.
  - **Blocker 2 (SDK-Lücke)**: nach Web-Deploy-Fix lief OPTIONS-Preflight, aber `posthog-react-native` machte auf Web keine POST-Calls (auch nach 30s Batch-Window). Plus zwei Console-Errors `useNavigation außerhalb NavigationContainer` aus dem `PostHogProvider`-Innenleben. Codex hat per `afa3014` gefixt: Conditional Import (Web → `posthog-js@1.180.0`, Native → weiter `posthog-react-native`), `PostHogProvider` aus `App.tsx` entfernt, `PaywallScreen` von `useNavigation`-Hook auf Stack-Navigation-Prop umgestellt. Live-PostHog-Verifikation nach Cloudflare-Deploy steht aus.
  - **Lehre**: Tracking-Setups immer mit Live-Daten verifizieren, nicht nur per Code-Lesung. Cowork-Browser-Automation als Diagnose-Tool wurde heute drei Mal substantielle Bugs aufgedeckt haben, die ohne Live-Test erst beim Beta-Launch aufgeflogen wären.

- **2026-04-26** — **KW17-Stunden-Bilanz**: Sa ~45 Min + So ~4h ≈ **4h45m** (am oberen Rand des Side-Project-Budgets 3-5h/Woche). Output dieser Woche: Phase-1.1-Diagnose vollständig (Frontend, Backend, LLM, Payments, Analytics), 9 Codex-Work-Orders ausgesprochen + 8 davon committed in main, 2 P0 Pre-Beta-Blocker durch Cowork-Browser-Automation aufgedeckt + Codex-Fix beauftragt + erledigt. — **Side-Project-Realismus-Bewertung**: das ist eine Sprint-Woche-Output in einem Wochenende-Budget, möglich nur durch Codex-Parallelisierung. Nicht skalierbar als Dauerzustand, aber zeigt Möglichkeit der Tool-Trennung.

- **2026-04-26** — **iOS App Store Submission hängt**: Tim arbeitet daran, scheitert aktuell an einem konkreten Submission-Problem (Apple-Review-Voraussetzungen, Bundle-Config, oder Build-Issue — Detail von Tim noch nicht spezifiziert). Kein heute-Blocker, aber Phase-4-relevant. Tim arbeitet eigenverantwortlich, Cowork bietet Diagnose-Hilfe in nächster Session falls gewünscht.

- **2026-04-26** — **Phase-1.1-Status: ✅ vollständig** (alle 5 Bereiche grün). Phase 1.2 Compliance + 1.3 Business stehen für KW18+ aus. Phase 2 (Plan) wird voraussichtlich kurz, weil Repo technisch deutlich weiter als ursprünglich angenommen. Top-5-Blocker und Top-5-Risiken werden in der nächsten Session priorisiert sobald 1.2 + 1.3 stehen.
