# TODO — Der Dritte Launch

**Aktuelle Phase**: Phase 1 — Diagnose
**Letzte Aktualisierung**: 2026-04-26 (Cowork, nach Erst-Audit)
**Tims Stunden-Budget diese Woche**: 3-5h

---

## 🔥 Now (diese Woche, KW17)

- [x] ~~LAUNCH_DIAGNOSE.md Abschnitt 1.1 LLM-Integration befüllen~~ — abgeschlossen 2026-04-26 (Cowork). Provider gpt-5.4 auf OpenAI Responses API, Safety-Classifier gpt-4.1-mini, alle Mediation OS v2-Module ✅ (Routing, Async-Default, Shielded Async, Anti-Symmetry, Two-Stage Safety Gate, Mediator-Turn-Lock, Prompt-Registry, Process Contracts). 8 offene Fragen für Tim in LAUNCH_DIAGNOSE Abschnitt "Offene LLM/Backend-Fragen".
- [ ] LAUNCH_DIAGNOSE.md Abschnitt 1.1 Payments + Analytics + Feature-Matrix vervollständigen — Owner: Cowork (führt) / Tim (verifiziert) — ETA: 2026-04-30
- [x] ~~Work Order `work_orders/2026-04-26_sprachen-luecke-bg-el-ro-sq.md`: Draft-PR für E-Mail-Templates + Safety-Pattern-Kandidaten erstellen~~ — abgeschlossen 2026-04-26 (Codex, PR #36). Native-Review bleibt Pflicht.
- [ ] Tim beantwortet die "Offene Fragen" zu Frontend (5) und Backend (6) in LAUNCH_DIAGNOSE.md — Owner: Tim — ETA: 2026-05-03 (Sonntag)
- [ ] Stunden-Tracking: heute Abend reale Stunden-Bilanz für KW17 in TODO.md vermerken — Owner: Tim — ETA: 2026-04-26 abends

## 📅 Next (KW18-19)

- [ ] LAUNCH_DIAGNOSE.md Abschnitt 1.2 Compliance & Store-Readiness — Owner: Tim (Privacy/ToS-Audit) + Cowork (Checkliste) — ETA: 2026-05-10
- [ ] LAUNCH_DIAGNOSE.md Abschnitt 1.3 Business-Diagnose: EINE Zielgruppe entscheiden, EIN Pain Point, Pricing-Hypothese, Trial-Conversion-Hypothese — Owner: Tim (Entscheidungen) — ETA: 2026-05-10
- [ ] Top-5-Launch-Blocker priorisieren — Owner: Cowork (Vorschlag) / Tim (Entscheidung) — ETA: 2026-05-15
- [ ] Top-5-Risiken mit Mitigation — Owner: Cowork (Vorschlag) / Tim (Entscheidung) — ETA: 2026-05-15
- [ ] CLAUDE.md "Aktiver Sprint" auf Stand bringen (5 Themen: was ist DONE, was hängt?) — Owner: Tim — ETA: 2026-05-03
- [ ] **Native-Review-Outsourcing für 4 Sprachen** (bg/el/ro/sq, Email + Safety) — bleibt Phase-4-Blocker. Codex hat Drafts im Draft-PR #36 (Commit `484f7a1`), Tests aktiv (Risk-Acceptance dokumentiert), aber ohne Native-Review NICHT launch-fähig — Owner: Tim — ETA: vor App-Submission
- [ ] PostHog-Dashboard "Der Dritte — Mediation Health" einrichten (3 Insights: Turns/Tag, Safety-Flag-Verteilung, Intensity-Peak-Histogramm) — Owner: Tim — ETA: 2026-05-17
- [ ] **OpenAI Cap-Realismus prüfen vor Beta**: aktueller Cap $150/Monat global. Bei 10-20 Beta-Usern × 5-10 Turns/Tag droht Überschreitung in Phase 3. Vor Beta-Start entweder Cap erhöhen oder `LLM_REASONING_EFFORT=low` für günstige Modi. — Owner: Tim — ETA: vor Phase 3 Beta-Start
- [ ] **REVENUECAT_WEBHOOK_SECRET in Production verifizieren** — Auth wird übersprungen wenn ENV fehlt. 1 Min in Supabase Console. — Owner: Tim — ETA: 2026-05-03
- [ ] Codex-Work-Order: REFUND-Event-Handling im RevenueCat-Webhook — Owner: Cowork (schreibt) → Codex — ETA: vor Launch (Phase 4)
- [ ] Codex-Work-Order: Sandbox-Filter im RevenueCat-Webhook (`if (event.environment === 'SANDBOX' && !ALLOW_SANDBOX) skip`) — Owner: Cowork (schreibt) → Codex — ETA: vor Launch (Phase 4)
- [ ] Live-Test RevenueCat-Webhook: Sandbox-Purchase → Webhook hits → Tokens minted, End-to-End in TestFlight verifizieren — Owner: Tim — ETA: vor Phase 3
- [ ] Native-Review-Outsourcing planen (4 Anbieter für bg/el/ro/sq finden, Budget freigeben) — Owner: Tim — ETA: 2026-05-15

## 🧊 Backlog (geparkt)

- [ ] 16 MDs in `docs/audits/` Stichprobenartig sichten (welche obsolet?) — nur falls Zeit übrig in Phase 1
- [ ] Barrel-Exports in `src/lib/`, `src/hooks/`, `src/components/` (CLAUDE.md, bekannte Schuld) — Phase 5
- [ ] Test-Coverage-Messung automatisieren — Phase 2 oder 3
- [ ] Persona-basierte Simulations-Suite — Phase 2 oder 3

## ✅ Recently Done

- [x] ~~Audit-MD-Wildwuchs aus Repo-Root entfernen~~ — abgeschlossen 2026-04-26 (Tim, Commit `754d21d Reorganize project documents`: 23 MDs nach `docs/audits/` verschoben, Root jetzt nur noch CLAUDE/README/TODO/LAUNCH_DIAGNOSE)
- [x] ~~TODO.md anlegen~~ — abgeschlossen 2026-04-26 (Cowork)
- [x] ~~LAUNCH_DIAGNOSE.md anlegen mit 1.1 Frontend + Backend~~ — abgeschlossen 2026-04-26 (Cowork)
- [x] ~~CLAUDE.md Drift-Punkte korrigieren (16→18 Komponenten, 21→26 Sprachen, 22→Safety-Coverage, Sprint-Stand 26.04., Bekannte Schulden aktualisiert)~~ — abgeschlossen 2026-04-26 (Cowork)
- [x] ~~Work Order für Codex zur 4-Sprachen-Lücke (bg/el/ro/sq) anlegen~~ — abgeschlossen 2026-04-26 (Cowork, [`work_orders/2026-04-26_sprachen-luecke-bg-el-ro-sq.md`](work_orders/2026-04-26_sprachen-luecke-bg-el-ro-sq.md))
- [x] ~~Codex-Lieferung Work Order Sprachen-Lücke~~ — abgeschlossen 2026-04-26 (Codex, Commit `484f7a1`). Track A spec-konform, Track B mit Constraint-Verletzungen (siehe Decisions Log). Native-Review verbleibt als separater Phase-4-Blocker.
- [x] ~~OpenAI Project-Budget-Cap setzen~~ — abgeschlossen vor 2026-04-26 (Tim, $150/Monat global in OpenAI Console). ⚠️ Beta-Realismus prüfen (eigener Now-Task).
- [x] ~~Work Orders für `llm-health` und Mediation-Turn-Logs schreiben~~ — abgeschlossen 2026-04-26 (Cowork, beide in `work_orders/`).
- [x] ~~Codex-Lieferung llm-health Edge Function~~ — abgeschlossen 2026-04-26 (Codex, Commit `cd9c696`). 251 LOC index.ts mit Dependency-Injection, 186 LOC Tests (5 Cases), `_shared/sentry.ts` erweitert, `supabase/config.toml` Function-Registration, CLAUDE.md-Eintrag. In main gemerged.
- [x] ~~Codex-Lieferung Mediation-Turn-Logs in PostHog~~ — abgeschlossen 2026-04-26 (Codex, Commit `d4d4cbc`). 91 LOC neuer Test, `mediation-flow.ts` refactored mit `captureEvent`-Integration, Test-Hooks (`setMediationTurnLoggerForTest`, `setMediationTurnCaptureEventForTest`), pure `resolveMediationTurnDistinctId`-Function. In main gemerged.
- [x] ~~LAUNCH_DIAGNOSE 1.1 Payments-Section befüllen~~ — abgeschlossen 2026-04-26 (Cowork). 5 SKUs dokumentiert, Webhook-Architektur, Dual-Wallet, RPC-Hardening verifiziert. **3 Pre-Beta/Launch-Risiken identifiziert**: Webhook-Secret-Skip, Refund-Lücke, Sandbox-Filter fehlt.

---

## Phase 1 — Exit Criteria

(siehe `references/phase_1_diagnose.md` im Skill für Details)

- [ ] Repo-Audit vollständig (Frontend ✅, Backend ✅, LLM ✅, **Payments ✅**, Analytics ❌, Feature-Matrix 🟢 großteils ✅, 1 Feld noch ❓: `Referral`)
- [ ] Compliance-Check vollständig (1.2): Privacy, ToS, GDPR, Apple/Google Review-Risiken
- [ ] Business-Diagnose vollständig (1.3): EINE Zielgruppe, EIN Pain Point, Differenzierung, Pricing-Hypothese, Trial-Conversion-Hypothese
- [ ] LAUNCH_DIAGNOSE.md im Repo vorhanden und vollständig (Skeleton steht, Befüllung 30%)
- [ ] Top-5-Launch-Blocker identifiziert und priorisiert
- [ ] Top-5-Risiken identifiziert und mit Mitigation
- [ ] Side-Project-Stunden-Realität dokumentiert (mind. 2 Wochen Tracking)
- [ ] Tim hat die Diagnose gelesen und freigegeben

## 🚧 Blocker

(noch keine, abgesehen von Tims Stunden-Budget)

## ❓ Open Questions for Tim

> Volle Liste in `LAUNCH_DIAGNOSE.md` Abschnitt "Offene Fragen". Hier nur die TOP-Fragen, die Cowork beim Weitermachen blockieren:

- **Sprint-Stand veraltet**: CLAUDE.md "Aktiver Sprint Stand 2026-03-25" ist 1 Monat alt. Repo lag wegen Content Finder / Leonidas / Analytics System. Welche der 5 Sprint-Themen sind faktisch DONE, was hängt?
- **Sprachen-Reichweite-Lücke**: 26 i18n-Sprachen sind Status quo (CLAUDE.md angeglichen). ABER: Safety-Patterns nur für 21, E-Mail-Templates nur für 22 (es fehlen `bg`, `el`, `ro`, `sq` in `emails/`). Vor Launch: Lücke schließen ODER 4 Sprachen für Launch ausschließen. Entscheidung gehört in 1.3 Business + 1.2 Compliance.
- **Letzter erfolgreicher Build**: iOS+Android, EAS — wann zuletzt grün? Wann letztes TestFlight?
- **derdritte.app**: Domain — Site live? Privacy/ToS auf der Domain? Marketing-Page?

---

## 📜 Decisions Log (chronologisch, nicht löschen)

- **2026-04-26** — Phase 1 (Diagnose) als formaler Launch-Phasen-Start gesetzt. — Begründung: Keine TODO/LAUNCH_DIAGNOSE/LAUNCH_PLAN im Repo. Tim bestätigt: "Reine Code-Audits, kein Launch-Prep."
- **2026-04-26** — Stunden-Budget Phase 1: 3-5h/Woche → Phase 1 läuft ~2-3 Wochen. — Begründung: Tim-Selbstauskunft KW17.
- **2026-04-26** — TODO.md im Repo-Root ist Single Source of Truth für Launch-Status. — Begründung: Skill-Regel 3.
- **2026-04-26** — Repo lag März/April 2026 ca. 1 Monat still wegen anderer Themen (Content Finder, Leonidas, Analytics System). Letzte produktive Migration: 2026-03-29 (`shared_room_v2`). Heute Wiederaufnahme + Doku-Reorganisation. — Begründung: Tim-Selbstauskunft.
- **2026-04-26** — Erst-Audit: Repo ist technisch deutlich weiter als beim Phasen-Start angenommen. App-Store-Connect-Eintrag (App-ID 6760568568) und Google-Play-Console-Eintrag bestehen, Sentry/PostHog/RevenueCat sind integriert, EAS Build + Updates eingerichtet, 7 Edge Functions inkl. `delete-account` und `revenuecat-webhook` deployed-fähig, 42 Migrations. — Konsequenz: Phase 1 ist weniger Code-Audit und mehr Compliance + Business-Schärfung. Phase 2 (Plan) wird voraussichtlich kurz, Phase 3 (Beta) könnte schnell starten — IF Compliance + Business sauber sind.
- **2026-04-26** — 4-Sprachen-Lücke (bg/el/ro/sq) wird "formvollendet nachgezogen" statt für Launch ausgeschlossen. Track A (Email-Templates) als Codex-Work-Order, mechanisch, niedriges Risiko. Track B (Safety-Patterns) als Codex-Draft mit zwingendem Native-Review (Tim outsourct). Phase 1 läuft parallel weiter, kein Phase-Skip. Aufwand-Schätzung: 30-52h Tim + 4× externe Native Speaker. — Begründung: Tim-Entscheidung, alle 26 Sprachen für Launch-Reichweite. Native Speaker werden komplett outgesourct.
- **2026-04-26** — Codex-Auslieferung Work Order `2026-04-26_sprachen-luecke-bg-el-ro-sq.md` per Commit `484f7a1`: Track A vollständig spec-konform (20 HTML-Files, DRAFT-Header). Track B teilweise spec-konform: Pattern-Blöcke mit DRAFT-Header in `safety.ts` ✓, aber **Constraint-Verletzungen**: (a) `safety-bg-el-ro-sq.test.ts` enthält 4 aktive `Deno.test`-Calls statt durchgängig `Deno.test.ignore`, (b) Commit ging direkt auf `main` statt Draft-PR mit `do-not-merge`. — **Risk-Acceptance durch Tim**: Status quo bleibt, kein Patch. Begründung: Tim-Entscheidung, schnelle Iteration > strenges PR-Gating bei Side-Project. — **Bindende Folge-Bedingungen**: (i) Native-Speaker-Review für alle 4 Sprachen bleibt Pflicht VOR Launch (Phase 4-Blocker). (ii) Grüne Tests in CI werden niemals als Beleg dafür gewertet, dass Patterns funktionieren — sie sind zirkulär (Codex' Regex gegen Codex' Strings). (iii) Falls Native-Review False-Negatives findet: Tests werden erweitert + Patterns korrigiert, kein "Tests sind grün, also fertig"-Argument. (iv) Vor App-Submission: Patterns müssen mit Native-Review-Approval-Stempel versehen sein, DRAFT-Kommentare entfernt.
- **2026-04-26** — Multi-Provider-Roadmap: Tim akzeptiert Single-OpenAI-Lock-In für Launch. Anthropic Claude soll in Phase 5 (Post-Launch) als zweiter LLM-Provider ergänzt werden. Voraussetzung dafür: `llm.ts` Provider-Abstraktion (heute hardcoded auf OpenAI Responses API + Chat-Completions-ähnliche Strukturen). — Begründung: Risiko-Diversifikation gegen Account-Sperre / Provider-Outage / Pricing-Änderungen.
- **2026-04-26** — `LLM_REASONING_EFFORT` aktuell global `medium`. Tim akzeptiert "pro Mode tunen" als sinnvolle Verbesserung (z.B. `high` bei `DEESCALATE_REWRITE`), aber Phase 5, nicht Launch-Blocker. — Begründung: aktueller Default funktioniert; Tuning erfordert Eval-Suite mit Goldset.
- **2026-04-26** — Drei neue Bekannte Schulden in CLAUDE.md aufgenommen: Phantom-Function `llm-health` (leerer Ordner), Mediation-Turn-Logs nicht aggregiert (`console.info` only, kein PostHog/Sentry), Sprachen-Lücke-Eintrag bestehend. — Konsequenz: jeweils eigene Now/Next-Tasks vor Beta (Phase 3).
- **2026-04-26** — OpenAI-Budget-Cap aktuell $150/Monat global (Tim hat schon vorher gesetzt). Cowork-Schätzung: bei 10-20 Beta-Usern × 5-10 Mediation-Turns/Tag mit `gpt-5.4` + `medium` reasoning droht $210-450/Monat → Cap-Überschreitung mitten in Beta. — Konsequenz: Now-Task für Phase 3 Beta-Setup, entweder Cap erhöhen oder `LLM_REASONING_EFFORT` granular tunen.
- **2026-04-26** — Zwei Codex-Work-Orders für Beta-Voraussetzungen geschrieben: (a) `llm-health` Edge Function als lightweight GET-Endpoint mit Latenz/Error-Klassifikation, ohne Cron-Triggering (separater Schritt). (b) Mediation-Turn-Logs in PostHog: `logMediationTurn` ergänzt `captureEvent`-Call, `mediation_turn`-Event, alle Felder als Properties, fire-and-forget, **keine PII**. — Begründung: Beta ohne aggregierte Logs ist Blindflug; `llm-health` als Phantom schadet Vertrauen in CLAUDE.md.
- **2026-04-26** — App-Version-Drift entschieden und bereinigt: echte App-/Runtime-Version ist 0.4.0. `package.json`/`package-lock.json` wurden auf 0.4.0 synchronisiert; lokale `ios.buildNumber`/`android.versionCode` wurden entfernt, weil EAS mit `appVersionSource: remote` die echten Build-Versionen verwaltet (iOS 16, Android 21).
- **2026-04-26** — Beta-Voraussetzungen `llm-health` und Mediation-Turn-Logs umgesetzt und nach `main` gepusht. `llm-health` ist jetzt reale Edge Function; `logMediationTurn` sendet serverseitig PostHog-Event `mediation_turn` mit `source: edge_mediate`. — Konsequenz: CLAUDE-Schulden bereinigt; offen bleibt Tim-Follow-up für Monitoring-Aufrufer/Cron und PostHog-Dashboard.
