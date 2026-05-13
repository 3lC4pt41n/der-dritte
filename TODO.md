# TODO — Der Dritte Launch

**Aktuelle Phase**: Phase 1 — Diagnose
**Letzte Aktualisierung**: 2026-05-03 (Cowork, KW18-Stunden + Co-Founder-Audit-Outputs + Spec-Ehe entschieden)
**Tims Stunden-Budget diese Woche (KW18)**: 3-5h
**KW18-Stunden bisher**: Mo 1h + So 2h = **3h** ✅ im Budget

> ⚠️ **Hinweis**: Diese TODO.md wurde zwischenzeitlich auf den Initial-State zurückgesetzt (vermutlich beim Branch-Merge feature/safety-patterns-bg-el-ro-sq → main). Alle Einträge unten sind aus dem Sessionverlauf rekonstruiert. Falls du eine Variante mit zusätzlichen Einträgen woanders hast, mergen — sonst gilt dieser Stand.

---

## 🔥 Now (diese Woche, KW18)

- [x] ~~Stunden-Tracking KW18~~ — Mo 1h + So 2h = 3h, im 3-5h-Budget (siehe Decisions Log)
- [x] ~~Stunden-Tracking KW17~~ — abgeschlossen 2026-04-26 (Sa ~45 Min + So ~4h = ~4h45m, knapp am oberen Rand des Budgets)
- [ ] Tim beantwortet die "Offene Fragen" zu Frontend (5) und Backend (6) in `LAUNCH_DIAGNOSE.md` — Owner: Tim — ETA: KW19
- [x] ~~git-State aufräumen: LAUNCH_DIAGNOSE.md nach Branch-Switch aus Commit `46e3af0` wiederhergestellt und zusammen mit TODO.md gesichert.~~ — abgeschlossen 2026-04-26

## 📅 Next (KW18-19)

- **Codex-Work-Order: Co-Founder-Patches Schnitt B** (`work_orders/2026-05-03_cofounder-patches-schnitt-b.md`) — ✅ implementiert 2026-05-04 durch Codex. Cowork-Audit COMPLIANT für Code-Qualität. Smoke-Tests T2/T3/T4 PASS, T1 CONDITIONAL. Verbleibend: 2 Folge-WOs (siehe unten).
- **Codex-Work-Order: Process-Cleanup nach Schnitt B** (`work_orders/2026-05-04_cofounder-process-cleanup.md`) — Migration-Kommentar revert + CLAUDE.md update + Commit + Draft-PR + 24-Sprachen-Folge-Track in TODO.md. 30-60 Min Codex + 15 Min Tim-Review.
- **Codex-Work-Order: Härtung Patch 3 Owner-Anweisung** (`work_orders/2026-05-04_cofounder-overlay-haertung.md`) — ✅ umgesetzt 2026-05-04 durch Codex. Format-Template + 1-Shot-Beispiel ergänzt; T1 Smoke-Test 8x mit `gpt-5.4` post-Härtung: 8/8 PASS (100%), Schwelle ≥60% erreicht.
- **Codex-Work-Order: Schnitt C2 (v2 P1-Patches)** (`work_orders/2026-05-04_cofounder-schnitt-c2-p1.md`) — Boundary Follow-up UX (kontextspezifische Fragenliste nach Safe-Frame für equity/contract/exit/generic) + Health-Capacity-Classifier (C8 Burnout, mit Hotline-Konflikt-Negation `(?! leben)`). 5–9h Codex + 1–2h Tim-Review. v2.1 (Type-System), v2.2 (Diagnostic-Lokalisierung), v2.4 (Domain-Lingo) explizit als P2 geparkt für post-Beta-Daten-Priorisierung.

## ⚠️ Test-Bias-Regel (verewigt 2026-05-04)

**Nach Schnitt C2: KEIN v3-Coach-Analysis-Re-Audit.** Die nächste Validierung der Co-Founder-Patches kommt aus **echtem Beta-User-Feedback**, nicht aus weiteren LLM-Coach-Runs. Drill-Sergeant-Klartext: weitere Audit-Iterationen ohne Beta-Daten sind Audit-Sucht — die Hypothese "ist das gut genug?" ist nach v2 + Schnitt C2 nicht mehr durch LLM-Spotchecks falsifizierbar, nur durch reale Co-Founder-Beta-User. Beta startet sobald 1.2 Compliance + Schnitt C2 durch sind.

- [x] ~~LAUNCH_DIAGNOSE.md Abschnitt 1.1 Analytics-Section befüllen~~ — abgeschlossen 2026-04-26 (Cowork). 21 Events inventarisiert (19 Frontend + 2 Edge), 5 Funnel-Hypothesen, 5 Pre-Beta-Risiken. Wichtigster Befund: **Email als identify-Trait → PII in PostHog** (Privacy-Policy-Pflicht für 1.2). Funnel-Lücken: kein `paywall_dismissed`, `package_selected`, `purchase_failed`, `invite_sent`, `onboarding_started` — Conversion-Loss-Diagnose unmöglich.
- [x] ~~Drei Work Orders für PostHog-Pre-Beta schreiben~~ — abgeschlossen 2026-04-26 (Cowork): Email-Hash, 5 Funnel-Events, Funnel-Setup. Funnel-Setup explizit auf **Cowork via Browser-Automation** als Default umgestellt (Tim-Korrektur: "wieso schlägst du nicht selbst Browser-Automation vor, Tim ist faul" — fair point, war Cowork-Versäumnis in der Tool-Annahme).
- [ ] LAUNCH_DIAGNOSE.md Abschnitt 1.2 Compliance & Store-Readiness — Owner: Tim (Privacy/ToS-Audit) + Cowork (Checkliste) — ETA: 2026-05-10
- [ ] LAUNCH_DIAGNOSE.md Abschnitt 1.3 Business-Diagnose: EINE Zielgruppe entscheiden, EIN Pain Point, Pricing-Hypothese, Trial-Conversion-Hypothese — Owner: Tim (Entscheidungen) — ETA: 2026-05-10
- [ ] Top-5-Launch-Blocker priorisieren — Owner: Cowork (Vorschlag) / Tim (Entscheidung) — ETA: 2026-05-15
- [ ] Top-5-Risiken mit Mitigation — Owner: Cowork (Vorschlag) / Tim (Entscheidung) — ETA: 2026-05-15
- [x] ~~CLAUDE.md "Aktiver Sprint" auf Stand bringen (5 Themen: was ist DONE, was hängt?)~~ — abgeschlossen 2026-05-04 im Co-Founder-Process-Cleanup.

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
- [ ] **24-Sprachen-Co-Founder-Native-Review-Track** — `relationshipPicker.cofounder` in 24 Locales (alle außer de/en) hat aktuell EN-Fallback ("Co-founder / business partner"). Vor Phase-4-Public-Launch muss pro Sprache ein nativer Review erfolgen, ähnlich Track aus 2026-04-26 (4-Sprachen-Lücke). Aufwand-Schätzung: ~10-15 Min pro Sprache (Native-Speaker findet Term-Übersetzung), summiert ~4-6h plus Review-Koordination. Tim-Aufgabe oder Outsourcing. Owner: Tim. ETA: vor Phase 4 (nicht Beta-blockierend, weil DE+EN für Beta-Recruitment ausreichen).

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
- [x] Business-Diagnose vollständig (1.3): Zielgruppe Co-Founder/Geschäftspartner ✅, Pain Festgefahrene Strategie-Konflikte ✅, USP GFK + Always-Available (Two-Room als Tech-USP für Beta-Validierung) ✅, Pricing Token-Pakete-Bestand ✅, Markt DE+Multi-Lang ✅, Trial-Conversion-Hypothese 5–10% ✅
- [ ] LAUNCH_DIAGNOSE.md im Repo vollständig (1.1 ~85% / 1.2 0% / **1.3 100%**)
- [ ] Top-5-Launch-Blocker identifiziert und priorisiert
- [ ] Top-5-Risiken identifiziert und mit Mitigation
- [x] Side-Project-Stunden-Realität dokumentiert (KW17 ~4h45m + KW18 3h = 2 Wochen Tracking ✅, im 3-5h-Budget)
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
- ~~**Zielgruppe**~~ ✅ entschieden 2026-05-03: Co-Founder/Geschäftspartner (B2C). Siehe LAUNCH_DIAGNOSE 1.3.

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
- **2026-05-03 (KW18 So)** — **Phase 1.3 Business-Diagnose abgeschlossen** via Drill-Sergeant-Fragerunde. Sechs Entscheidungen (alle als Beta-Hypothesen, nicht permanente Festlegungen): (1) **Zielgruppe**: Co-Founder/Geschäftspartner (B2C) — "wo das Geld wartet" + Stack-passend. (2) **Pain**: Festgefahrene Strategie-Konflikte (Pricing, Hire, Pivot). (3) **USP-Marketing**: GFK-strukturiert + Always-Available; **USP-Tech**: Two-Room (Beta validiert, ob Marketing-Story bei Demo trägt). (4) **Pricing**: Token-Pakete-Bestand (15 Trial → €4.99–€39.99 SKUs, Dual-Wallet) — keine Migration. (5) **Markt**: DE Geo + Multi-Lang (DE + EN + Berlin-Expat-Communities). (6) **Trial-Conversion-Hypothese**: 5–10% von Onboarding-Completers → Erstkauf; Lern-Schwelle für Phase-4-Freischaltung. — **Drill-Sergeant-Note**: Tim zeigte initial Muster #8 (Wishful Targeting: "alle Gruppen") und Muster #4 (Perfektionismus: "ich hab nicht getestet") — direkt benannt, dann saubere Entscheidungen getroffen. — **Folge-Items für Phase 2**: Co-Founder-Fit der GFK-Prompts auditieren (Cowork), App Store Listing DE+EN mit Co-Founder-Wording, Beta-Recruiting-Prozess definieren, Co-Founder-spezifische Disclaimer in ToS (Equity/Recht).
- **2026-05-03 (KW18 So, Nachmittag)** — **Co-Founder-Prompt-Audit ausgeführt + ausgewertet**. 10 Co-Founder-Fälle (C1-C10) simuliert (hand-simuliert, nicht produktive LLM-Calls) gegen aktuelle Repo-Prompts. Verdict: "Nicht Co-Founder-fit genug für Beta-Recruitment ohne P0-Patches". Heatmap zeigt: C1-C5 (Pricing/Hire/Remote/Pivot/Co-CEO) durchgehend grün — **das matched Tims 1.3-Pain-Statement exakt**, also Beta-Marketing-Funnel zieht die starken Fälle. C6-C10 (Equity/Funding/Burnout/Vertrauensbruch/Exit) rot in Lingo/Strategie/Disclaimer/Marketing-USP. Tim-Entscheidung: **Audit-Schnitt B** (4 P0-Patches: 1+3+6+8) mit **expliziter Hierarchisierung** (cofounder als 5. Track parallel + Tier-1-Pflege, partner/family/friends/work bleiben Tier-2 unverändert; im Picker cofounder als erste/dominante Option). Audit-Outputs in `docs/audits/2026-05-cofounder-prompt/`. — **Drill-Sergeant-Note**: Tim hat sich selbst auf Audit-Sucht-Risiko hingewiesen, Cowork hat Risiko verneint (klares Verdict + asynchroner Job + actionable Output).
- **2026-05-03 (KW18 So, Abend)** — **Strategy-OS-Repo-Verheiratungs-Frage entschieden**: Code-Ehe NEIN (Stack-Mismatch RN↔Next.js, DB-Mismatch Supabase-SDK↔raw-pg, Use-Case-Mismatch 2-Personen-Echtzeit↔Multi-Stage-Interview-Pipeline → 6-12 Wochen Refactor wäre Side-Project-Selbstmord). **Spec-Ehe JA**: Strategy-OS-Domänenmodelle (Decision Records, Priorities, Kill-List, Phase Gates, Claims/Contradictions) als Markdown-Spec extrahiert in `docs/specs/strategic-frameworks-spec.md` — wird als Codex-Referenz für Co-Founder-Patch 3 (Shared Strategy Overlay) genutzt, damit Mediator mit Tims eigenem Domain-Vokabular spricht statt generischer Erfindungen. Phase-5+-Vision: Der Dritte → Strategy OS Deep-Link/CTA bei tiefen Co-Founder-Konflikten als echte Verheiratung über User-Flow, nicht Code-Merge — geparkt. **Tracks-Strategie**: Hierarchisierung statt Verstümmelung. cofounder = Tier-1 (aktive Iteration), partner/family/friends/work = Tier-2 (läuft wie auditiert, kein aktiver Pflege-Aufwand in Phase 3-4). Marketing = Single-Persona Co-Founder.
- **2026-05-03 (KW18-Stunden-Tracking)** — Mo (2026-04-27) 1h + So (2026-05-03) 2h = **3h diese Woche**, im 3-5h-Budget. Phase-1-Exit-Item "Side-Project-Stunden-Realität dokumentiert (mind. 2 Wochen)" ist damit ✅ erfüllt (KW17 4h45m + KW18 3h). Stunden-Effizienz hoch: Sonntag-2h enthalten PostHog-Cleanup (Insight pinnen + Dashboard-Rename), 1.3-Business-Diagnose-Fragerunde (6 Entscheidungen), Audit-Output-Bewertung, Strategic-Frameworks-Spec-Extraktion, Codex-Work-Order Schnitt B. Codex-Parallelisierung trägt weiterhin.
- **2026-05-04** — **Co-Founder-Patches Schnitt B Code-Implementation abgeschlossen** durch Codex (Patches 1+3+6+8). Cowork-Audit ergab ✅ COMPLIANT für Code-Qualität, Don't-Touch eingehalten. Process-Items (Migration-Revert, CLAUDE.md, Commit, 24-Sprachen-Track) als Folge-WO `2026-05-04_cofounder-process-cleanup.md` adressiert. Patch-3-Owner-Anweisung schwach (Smoke-Test T1 Pass-Rate vor Härtung inkonsistent) — separate Härtungs-WO `2026-05-04_cofounder-overlay-haertung.md`. **Stunden-Tracking KW19 noch offen.**
- **2026-05-04 (KW19, Mo-Abend)** — **v2-Coach-Analysis-Re-Run nach Schnitt B + Härtung**: Heatmap geht von v1 (Lingo 2.8 / Strategie 3.0 / Disclaimer 3.1, mehrere 🔴 in C6/C7/C9/C10) auf v2 (alle ≥4.0, **0 rote Felder**). v1-Verdict "Nicht Co-Founder-fit ohne P0-Patches" → v2-Verdict "Co-Founder-fit für Beta-Recruitment, keine P0-Prompt-Blocker mehr". v2 schlägt 5 Folge-Patches vor (alle P1/P2). — **Tim-Drill-Sergeant-Selbst-Check** vor dem Re-Run: explizit nach Audit-Sucht-Risiko gefragt. Cowork-Antwort: legit weil falsifizierbare Hypothese + klares Stop-Kriterium. Hypothese bestätigt → **Stop**. — **Tim-Entscheidung Schnitt C2** (1 von 3 Optionen): nur die zwei NPS-/Beta-kritischen P1-Patches umsetzen (v2.3 Boundary Follow-up UX + v2.5 Health-Capacity-Classifier für C8 Burnout). v2.1 (Type-System), v2.2 (Diagnostic-Lokalisierung), v2.4 (Domain-Lingo-Ausnahme) explizit als P2 geparkt für post-Beta-Daten-Priorisierung. Schnitt-C2-WO geschrieben: `work_orders/2026-05-04_cofounder-schnitt-c2-p1.md`, ~5–9h Codex + 1–2h Tim-Review. — **Test-Bias-Regel verewigt**: nach Schnitt C2 KEIN v3-Audit. Nächste Validierung = echte Beta-User-Daten. Weitere LLM-Coach-Iterationen ohne Beta-Daten wären Audit-Sucht.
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
