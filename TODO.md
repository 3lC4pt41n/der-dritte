# TODO — Der Dritte Launch

**Aktuelle Phase**: Phase 1 — Diagnose
**Letzte Aktualisierung**: 2026-04-26 (Cowork, Initialisierung)
**Tims Stunden-Budget diese Woche**: 3-5h

---

## 🔥 Now (diese Woche, KW17)

- [ ] `LAUNCH_DIAGNOSE.md` Skeleton anlegen + Abschnitt 1.1 (Tech-Stack: Frontend + Backend) befüllen — Owner: Cowork (führt) / Tim (verifiziert) — ETA: 2026-04-30
- [ ] Audit-MD-Wildwuchs im Repo-Root sichten: 23 Markdowns klassifizieren (aktuell / obsolet / archivieren) — Owner: Tim — ETA: 2026-05-01
- [ ] Stunden-Tracking-Disziplin etablieren: am Ende jeder Woche reale Stunden für Der Dritte in TODO.md vermerken — Owner: Tim — ETA: laufend, jeden Sonntag

## 📅 Next (KW18-19)

- [ ] `LAUNCH_DIAGNOSE.md` Abschnitt 1.1 abschließen (LLM-Integration, Payments, Analytics, Feature-Status-Matrix) — Owner: Cowork + Tim — ETA: 2026-05-08
- [ ] `LAUNCH_DIAGNOSE.md` Abschnitt 1.2 (Compliance & Store-Readiness): Privacy Policy, ToS, GDPR, Apple/Google Review-Risiken — Owner: Tim — ETA: 2026-05-15
- [ ] `LAUNCH_DIAGNOSE.md` Abschnitt 1.3 (Business-Diagnose): EINE Zielgruppe, Pricing, Trial-Conversion-Hypothese — Owner: Tim — ETA: 2026-05-15
- [ ] Top-5-Launch-Blocker priorisieren — Owner: Cowork (Vorschlag) / Tim (Entscheidung) — ETA: 2026-05-15
- [ ] Top-5-Risiken mit Mitigation — Owner: Cowork (Vorschlag) / Tim (Entscheidung) — ETA: 2026-05-15

## 🧊 Backlog (geparkt, später entscheiden)

- [ ] Audit-MDs nach `docs/audits/` verschieben (CLAUDE.md erwähnt das als bekannte Schuld) — entscheiden in Phase 1.1 nach Sichtung
- [ ] Barrel-Exports in `src/lib/`, `src/hooks/`, `src/components/` (CLAUDE.md, bekannte Schuld) — Phase 5
- [ ] Test-Coverage-Messung automatisieren (CLAUDE.md, bekannte Schuld) — Phase 2 oder 3
- [ ] Persona-basierte Simulations-Suite (CLAUDE.md, bekannte Schuld) — Phase 2 oder 3

## ✅ Recently Done

(noch leer — Phase 1 hat gerade begonnen)

---

## Phase 1 — Exit Criteria

(siehe `references/phase_1_diagnose.md` im Skill für Details)

- [ ] Repo-Audit vollständig (alle Fragen aus Phase-1-Skill-Doku Abschnitt 1.1 beantwortet)
- [ ] Compliance-Check vollständig (1.2): Privacy, ToS, GDPR, Apple/Google Review-Risiken
- [ ] Business-Diagnose vollständig (1.3): EINE Zielgruppe, EIN Pain Point, Differenzierung, Pricing-Hypothese, Trial-Conversion-Hypothese
- [ ] `LAUNCH_DIAGNOSE.md` im Repo vorhanden und vollständig
- [ ] Top-5-Launch-Blocker identifiziert und priorisiert (mit Aufwand-Schätzung)
- [ ] Top-5-Risiken identifiziert und mit Mitigation
- [ ] Side-Project-Stunden-Realität dokumentiert (mind. 2 Wochen Tracking)
- [ ] Tim hat die Diagnose gelesen und freigegeben

## 🚧 Blocker

(noch keine)

## ❓ Open Questions for Tim

- **Zielgruppe**: Aktuell unklar. Paare? Co-Eltern? Beides? Bis Phase-1-Ende muss EINE primäre Zielgruppe stehen.
- **Aktiver Sprint vs. Launch**: CLAUDE.md listet 5 aktive Sprint-Themen (R6 Session Memory, Prompt Registry, Process Contracts, Mediator Turn Lock, Strukturintelligenz-Upgrade). Sind die Launch-Blocker oder Post-Launch-Iteration? Klären in Diagnose 1.1.
- **23 Audit-MDs im Root**: Mehrfach-Audits (AUDIT, REAUDIT, REREAUDIT) deuten auf Muster 2 (Audit-Schleifen-Sucht). War irgendwas davon Code-Audit-Sucht statt Launch-Vorbereitung? Selbsteinschätzung Tim?
- **Letzter funktionsfähiger Build**: Wann zuletzt iOS- und Android-Build lokal erfolgreich gelaufen? EAS Build Setup aktuell?

---

## 📜 Decisions Log (chronologisch, nicht löschen)

- **2026-04-26** — Entscheidung: Phase 1 (Diagnose) wird als formaler Launch-Phasen-Start angesetzt. — Begründung: Keine TODO.md, keine LAUNCH_DIAGNOSE.md, keine LAUNCH_PLAN.md im Repo. Trotz vorhandener Code-Audit-Markdowns (23 Stück) ist Launch-Vorbereitung nicht systematisch dokumentiert. Tim bestätigt: "Reine Code-Audits, kein Launch-Prep."
- **2026-04-26** — Entscheidung: Stunden-Budget für Phase 1 = 3-5h/Woche → Phase 1 läuft ~2-3 Wochen. — Begründung: Tim-Selbstauskunft. Phase-1-Skill schätzt 10-15h Gesamtaufwand. Bei 3-5h/Woche realistisch in KW17-KW19.
- **2026-04-26** — Entscheidung: TODO.md im Repo-Root ist Single Source of Truth für Launch-Status. — Begründung: Skill-Regel 3.
