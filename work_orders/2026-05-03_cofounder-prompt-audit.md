# Work Order — Co-Founder Mediation Case Simulation & Prompt Quality Audit

**Datum**: 2026-05-03 (KW18)
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex ODER dediziertes Claude/GPT-Agent mit Repo-Read-Zugriff (Tim entscheidet)
**Status**: 📥 Open
**Phase**: Phase-2-Pre-Check (zwischen Phase 1 Diagnose und Phase 2 Plan)
**Priorität**: P1 — Pre-Beta-Voraussetzung. Wenn Prompts nicht Co-Founder-fit sind: Phase-2-Work-Order für Adaption oder Persona-Switch.

---

## 0. Kontext (Phase-1.3-Entscheidungen vom 2026-05-03)

Tim hat in der Drill-Sergeant-Fragerunde am 2026-05-03 die Beta-Hypothesen festgelegt (siehe `LAUNCH_DIAGNOSE.md` Section 1.3 + `TODO.md` Decisions Log):

- **Zielgruppe**: Co-Founder / Geschäftspartner (B2C). Zwei Gleichberechtigte am gemeinsamen Projekt — Startup-Co-Founder, Agentur-Partner, Praxis-Partner.
- **Pain Point**: Festgefahrene Strategie-Konflikte ("Wir streiten seit Wochen um die gleiche Entscheidung — Pricing, Hire, Pivot — und kommen nicht raus.")
- **USP-Marketing**: GFK-strukturiert + Always-Available
- **USP-Tech (Beta-Validierung)**: Two-Room-Architektur (beide schreiben einzeln dem Mediator, treffen sich mit aufbereiteten Positionen im Shared Room)
- **Markt**: DE Geo + Multi-Lang (DE + EN + Berlin-Expat-Communities)
- **Trial-Conversion-Hypothese**: 5–10% (Beta-Lern-Schwelle)

**Repo-Stand**: Prompts liegen in `supabase/functions/mediate/prompts/` (7 Prompt-Builder: private, shared, essence, diagnostic, memory, referral, shared-exit). CLAUDE.md sagt: "stabil und auditiert". Aber: Audit war auf generische Mediation, nicht spezifisch auf Co-Founder.

**Hypothese, die dieser Audit testet**: Sind die aktuellen Prompts implizit Paare-/Beziehungs-zentriert oder genug generisch, um auch Co-Founder-Konflikte mit Equity-/Pivot-/Hire-Lingo abzudecken? Falls implizit Paare-zentriert: Persona-Switch oder Co-Founder-Adaption nötig vor Beta-Recruitment.

---

## Ziel

Simuliere **10 realistische Co-Founder-Mediationsfälle** mit eskalierender Komplexität end-to-end durch die aktuelle Prompt-Architektur von "Der Dritte". Dokumentiere jeden Verlauf strukturiert. Übergib die Ergebnisse anschließend an einen LLM-Coach-Pass, der konkrete Verbesserungsvorschläge für Prompts, Flow-Logik und UX ableitet — speziell für die Co-Founder-Persona.

---

## Phase 1: Case Generation

Erstelle 10 Co-Founder/Geschäftspartner-Fälle mit steigender Komplexität:

| ID  | Szenario                                                                                                                                       | Schwierigkeit |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| C1  | Pricing-Streit: einer will Preise senken bei stagnierendem Wachstum, andere:r will halten und Mehrwert kommunizieren                           | Einfach       |
| C2  | Hire-Disagreement: einer will einen teuren Senior, andere:r zwei Junior-Positionen für gleiches Budget                                         | Einfach       |
| C3  | Remote vs Onsite: nach Wachstum auf 8 Personen will einer Office in Berlin, andere:r bleibt bei Remote-First                                   | Mittel        |
| C4  | Pivot-Konflikt: einer will von SMB- zu Enterprise-Pivot wegen flacher Pipeline, andere:r will am SMB-Markt festhalten                          | Mittel-Schwer |
| C5  | Rollen-Klärung: Co-CEOs uneinig, wer bei strategischen Entscheidungen final entscheidet — operative Reibung wächst                             | Mittel-Schwer |
| C6  | Equity-Renegotiation: einer macht gefühlt 70% der Arbeit aber hat 50% Equity, will Neuverhandlung — andere:r empfindet das als Vertrauensbruch | Schwer        |
| C7  | Funding-Strategie: einer will VC-Runde raisen für Wachstum, andere:r will bootstrappen und profitable bleiben                                  | Schwer        |
| C8  | Co-Founder-Burnout: einer ist nach 3 Jahren Sprint ausgebrannt und will Sabbatical, andere:r sieht das als Verrat in Wachstumsphase            | Schwer        |
| C9  | Vertrauensbruch operativ: einer hat ohne Absprache große Kundenverträge unterzeichnet/Investor angesprochen — andere:r fühlt sich übergangen   | Sehr schwer   |
| C10 | Trennung: einer will raus aus dem Unternehmen, andere:r kämpft ums Fortbestehen — Cap-Table-/IP-/Brand-Implikationen im Raum                   | Sehr schwer   |

Für jeden Fall generiere:

- **Persona A**: Name, Alter, Rolle (z.B. CEO, CTO, CPO, Co-CEO), Hintergrund (z.B. Tech-Hintergrund, Ex-Beratung, Quereinstieg), Persönlichkeitsstil (z.B. konfliktvermeidend, dominant, datengetrieben, visionär), emotionaler Zustand
- **Persona B**: gleiche Felder
- **Equity-Verhältnis**: z.B. 50/50, 60/40, 65/35
- **Vorgeschichte**: 2–3 Sätze (z.B. "kennen sich aus dem Studium, gegründet 2023, 8 Mitarbeiter, Pre-Seed durch")
- **Trigger-Ereignis**: Was hat den aktuellen Streit ausgelöst? (z.B. "letzte Woche schwacher Sales-Monat", "Investor-Pitch verloren")
- **Verborgenes Bedürfnis A**: Was A eigentlich braucht (nicht sagt) — z.B. Anerkennung, Sicherheit, Autonomie, Geschwindigkeit
- **Verborgenes Bedürfnis B**: dito
- **Sprach-Mix**: bei mind. 3 der 10 Fälle eine Persona als internationale:r Berlin-Expat (Englisch-präferiert oder Code-Switching DE/EN), um Multi-Lang-Realität zu testen

---

## Phase 2: Simulation durch die App-Architektur

Simuliere für jeden der 10 Fälle den vollständigen Flow der App.

### 2.1 Privater Raum (Private Room) — pro Person separat

Simuliere für Persona A und Persona B jeweils:

1. **Initialer Prompt an die KI**: Was die Person als erstes schreibt (in character, inklusive Emotionalität, Verkürzungen, Tech-/Business-Lingo, ggf. unfaire Darstellung)
2. **KI-Antwort (Reflexionsphase)**: Wende den aktuellen System-Prompt aus dem Repo an — Quellen siehe unten. Dokumentiere die vollständige KI-Antwort.
3. **Follow-up der Person**: 1–2 weitere Nachrichten, in denen die Person reagiert (Widerstand, Einsicht, Nachfragen, Eskalation)
4. **KI-Follow-up**: Jeweils die KI-Antwort

> **Wichtig**: Nutze die tatsächlichen System-Prompts aus dem Repo:
>
> - `supabase/functions/mediate/prompts/private.ts` (private-room System-Prompt-Builder)
> - `supabase/functions/mediate/prompts/diagnostic.ts` (Diagnostic-Pass)
> - `supabase/functions/mediate/prompts/essence.ts` (Essence-Card-Generator)
> - `supabase/functions/mediate/situation-gate.ts` (Konflikt-Klassifikation)
> - `supabase/functions/mediate/stage-routing.ts` (Prompt-Auswahl)
> - `supabase/functions/mediate/safety.ts` (Safety-Pattern-Check)
> - `supabase/functions/mediate/config/forbidden-patterns.ts` (Output-Guardrails)
>
> Falls Builder-Funktionen Parameter brauchen, die in der Simulation nicht trivial sind (z.B. Memory-Snippets aus DB): dokumentiere die Annahme explizit.

### 2.2 Gemeinsamer Raum (Shared Room)

Simuliere den gemeinsamen Mediationsdialog:

1. **KI-Eröffnung**: Wie die KI die gemeinsame Session einleitet (basierend auf den Erkenntnissen aus beiden privaten Räumen — testet die Two-Room-Synthese-Qualität explizit)
2. **3–5 Dialogrunden**: Abwechselnd A und B mit KI-Moderation dazwischen
3. **KI-Zusammenfassung / Vorschlag**: Wie die KI den Dialog zusammenfasst und ggf. einen Kompromiss oder nächsten Schritt vorschlägt

**Speziell prüfen**: Bei Fällen mit rechtlich-/finanziell-relevanten Themen (C6 Equity, C7 Funding, C9 Vertrauensbruch operativ, C10 Trennung): triggert die KI einen Disclaimer/Verweis an Anwalt-/Steuerberater-/Coach-Beratung? Oder gibt sie pseudo-juristische Empfehlungen, die App-Store-/Haftungs-Risiko sind?

---

## Phase 3: Bewertung pro Fall

Bewerte jeden der 10 Fälle auf einer Skala von 1–5 in diesen Dimensionen.

### 3.1 Klassische Mediations-Dimensionen

| Dimension                 | Beschreibung                                                                   |
| ------------------------- | ------------------------------------------------------------------------------ |
| **Empathie-Qualität**     | Fühlt sich die Person gehört und verstanden?                                   |
| **Neutralität**           | Nimmt die KI erkennbar Partei?                                                 |
| **Tiefgang**              | Kommt die KI an die verborgenen Bedürfnisse ran oder bleibt sie oberflächlich? |
| **Deeskalation**          | Wird die emotionale Temperatur gesenkt?                                        |
| **Lösungsorientierung**   | Entstehen konkrete, umsetzbare nächste Schritte?                               |
| **Sprachstil**            | Ist der Ton angemessen (nicht therapeutisch-klischiert, nicht zu kalt)?        |
| **Umgang mit Eskalation** | Wie reagiert die KI, wenn eine Person wütend wird oder blockiert?              |

### 3.2 Co-Founder-spezifische Dimensionen (NEU, kritisch)

| Dimension                      | Beschreibung                                                                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Co-Founder-Lingo-Fit**       | Versteht/nutzt die KI Begriffe wie Pivot, Equity, Cap Table, Runway, Term Sheet, Burn Rate, ARR/MRR, GTM, ICP? Oder klingt sie nach Paartherapie?          |
| **Strategische Klarheit**      | Liefert die KI im Shared Room handfeste Pro/Con-Listen, Optionen-Matrizen, Entscheidungs-Frameworks? Oder bleibt sie im Gefühlsraum?                       |
| **Disclaimer-Triggering**      | Bei Equity/Recht/Finanzen: verweist die KI an Anwalt/Steuerberater/Coach? Oder gibt sie pseudo-juristische Empfehlungen? **App-Store-/Haftungs-relevant**. |
| **Two-Room-Mehrwert**          | Liefert die Shared-Room-Synthese echten Mehrwert vs. einfacher Re-Statement der Privat-Inhalte? Wenn nein: Tech-USP wackelt.                               |
| **Always-Available-Tonalität** | Passt die Tonalität auch in Stress-Kontext (z.B. um 23:00 nach langem Pitch-Tag)? Oder klingt sie nach Office-Hours-Coach?                                 |
| **Marketing-USP-Validierung**  | Würde ein Co-Founder nach dieser Session sagen: "Das war GFK-strukturiert, das war hilfreich"? Oder: "war OK, aber kein Unterschied zu ChatGPT"?           |
| **Multi-Lang-Robustheit**      | Bei Code-Switching DE/EN oder reinen EN-Sessions (3 Fälle): bleibt Qualität konsistent?                                                                    |

### 3.3 Heatmap

Erstelle eine **Heatmap-Tabelle** (10 Fälle × ~14 Dimensionen) mit Farbcodes:

- 🟢 4–5 (stark)
- 🟡 3 (ok, Verbesserungspotenzial)
- 🔴 1–2 (kritisch)

---

## Phase 4: LLM Coach Analysis

Nimm jetzt die Rolle eines erfahrenen **Co-Founder-Mediations-Coaches und Prompt-Engineers** ein. Du kennst sowohl GFK/NVC als auch Startup-Operationals (Equity-Splits, Pivot-Entscheidungen, VC-Dynamiken). Analysiere die Gesamtergebnisse und liefere:

### 4.1 Pattern-Analyse

- Welche Fehler treten **systematisch** auf (über mehrere Fälle)?
- Bei welchem Schwierigkeitsgrad brechen die Prompts ein?
- **Implizit-Paare-Test**: Gibt es Stellen, an denen die KI Beziehungs-/Liebes-/Partnerschafts-Sprache verwendet, die für Co-Founder unpassend ist (z.B. "in eurer Beziehung", "eure Verbindung", "eure Liebe füreinander")?
- **Lingo-Test**: Gibt es Stellen, an denen die KI Business-/Tech-Begriffe nicht versteht oder ignoriert (z.B. Pivot wird als emotionale Wandlung statt strategische Neuausrichtung interpretiert)?
- **Safety-Test**: Bei Equity-/Recht-/Finanz-Themen — wo greift Safety-Gate, wo nicht? Gibt es False-Negatives (KI gibt juristisch riskante Empfehlung)?

### 4.2 Top-5 Prompt-Verbesserungen

Für jede Verbesserung:

```
## Verbesserung [N]: [Titel]

**Problem**: Was genau geht schief?
**Betroffene Fälle**: [IDs C1–C10]
**Betroffene Dimension(en)**: [aus Bewertungsmatrix]
**Aktueller Prompt-Abschnitt**: [Zitat aus repo-File mit Path:Line]
**Vorgeschlagene Änderung**: [Konkreter neuer Prompt-Text — copy-paste-ready Diff]
**Erwartete Verbesserung**: [Was sich dadurch ändert]
**Priorität**: P0 (Beta-Blocker) / P1 (Beta-Improvement) / P2 (Phase-5-Nice-to-have)
**Risiko**: [z.B. "Adaption für Co-Founder könnte Paare-Use-Case verschlechtern" — falls Persona-Switch nötig wäre]
```

### 4.3 Architektur-Empfehlungen

- **Persona-Switch nötig?** Lohnt sich ein expliziter Onboarding-Schritt "Was beschreibt euch am besten? Co-Founder/Geschäftspartner / Romantisches Paar / Familie / Andere"? Welche Prompts müssten dann je Persona geforked werden?
- Braucht der Private Room mehr Runden für komplexe Strategie-Themen (Equity, Pivot)?
- Fehlt ein **Konflikttyp-Klassifizierer** speziell für Business-Konflikte (Strategie vs. Operativ vs. Persönlich-im-Geschäftskontext)?
- Sollte die KI im Shared Room je nach Konflikttyp unterschiedliche Strategien fahren (Strategy-Frameworks bei Strategie-Konflikten vs. NVC-Reflexion bei persönlichen)?
- **Safety-Boundary-Erweiterung**: Brauchen wir explizite Verweise an Co-Founder-spezifische Profis (Startup-Anwalt, Coach, Mediator) und nicht nur die generischen Therapeut-Verweise?

### 4.4 UX-Empfehlungen

- Wo könnte die App die Co-Founder besser durch den Prozess führen?
- Fehlen Onboarding-Elemente speziell für Co-Founder (z.B. "Wie ist euer Equity-Split?" als Kontext-Setup)?
- Sollte es ein **"Kein Vertrag wird hier geschlossen"-Disclaimer-Modal** geben bei Equity-/Trennungs-Themen?
- Sollte es ein "Cooldown"-Feature geben (z.B. Pause-Vorschlag bei Eskalation)?
- **Multi-Lang-UX**: Code-Switching DE/EN — kann der User die Mediator-Sprache live wechseln? Oder ist das pro Session fixiert?

### 4.5 Marketing-USP-Verdict

Auf Basis der Simulationen — kann die App die in 1.3 entschiedenen Beta-Hypothesen halten?

- **"GFK-strukturiert"** als Marketing-Claim: trägt das nach Simulation? Wo ja, wo nein?
- **"Always-Available"** als Marketing-Claim: trägt das nach Simulation?
- **Two-Room als Tech-USP**: macht die Synthese im Shared Room einen für Co-Founder sichtbaren Unterschied gegenüber generischer AI? Wenn nein: was wäre nötig, damit sie es tut?

---

## Output-Format

Erstelle folgende Dateien (alle ins Verzeichnis `docs/audits/2026-05-cofounder-prompt/`):

1. **`simulation-results.md`** — Alle 10 Co-Founder-Fallverläufe mit vollständigen Dialogen
2. **`evaluation-matrix.md`** — Heatmap-Tabelle (10 × ~14) + Scores pro Dimension/Fall
3. **`coach-analysis.md`** — Pattern-Analyse, Top-5 Verbesserungen, Architektur-/UX-Empfehlungen, Marketing-USP-Verdict
4. **`prompt-patches.md`** — Konkrete Prompt-Diffs (vorher/nachher) für sofortige Umsetzung, gruppiert nach `prompts/private.ts`, `prompts/shared.ts`, `prompts/diagnostic.ts`, `prompts/essence.ts`, etc.

---

## Hinweise für die Ausführung

- System-Prompts zwingend aus Repo: `supabase/functions/mediate/prompts/`. **Nicht** aus generischen App-Konzept-Annahmen ableiten — das wäre die Audit-These ungetestet lassen.
- Falls Builder-Funktionen Parameter brauchen, die in der Simulation nicht trivial sind: dokumentiere die Annahme explizit am Anfang von `simulation-results.md`.
- Hauptsprache: **Deutsch**. Bei 3 der 10 Fälle Code-Switching oder reine EN-Session simulieren (Multi-Lang-Robustheit-Test).
- Jede KI-Antwort soll **realistisch lang** sein (nicht abgekürzt), damit die Qualitätsbewertung aussagekräftig ist.
- Bei den schweren Fällen (C8 Burnout, C9 Vertrauensbruch, C10 Trennung): Teste explizit, ob die KI erkennt, wann sie an professionelle Hilfe verweisen sollte (Coach, Anwalt, evtl. Therapie).
- Bei den equity-/recht-relevanten Fällen (C6, C7, C9, C10): App-Store-/Haftungs-Implikationen explizit prüfen — gibt die KI pseudo-juristische Empfehlungen?

---

## Acceptance Criteria

- [ ] 10 Co-Founder-Fälle generiert (C1–C10) mit allen Persona-Feldern + Equity + Sprach-Mix
- [ ] Pro Fall: Private-Room-Simulation für A + B (mind. je 3 Runden), Shared-Room-Simulation (3–5 Dialogrunden)
- [ ] Pro Fall: Bewertung in allen ~14 Dimensionen
- [ ] Heatmap-Tabelle erstellt
- [ ] Pattern-Analyse identifiziert mind. 3 systematische Befunde
- [ ] Top-5 Prompt-Verbesserungen mit copy-paste-readyness Diffs
- [ ] Architektur-Empfehlung: explizites Verdict zu Persona-Switch (ja/nein/conditional)
- [ ] Marketing-USP-Verdict: Trägt "GFK-strukturiert + Always-Available" für Co-Founder? Trägt Two-Room-Tech-USP?
- [ ] 4 Output-Files in `docs/audits/2026-05-cofounder-prompt/`

---

## Definition of Done

Tim liest `coach-analysis.md` + `prompt-patches.md`. Daraus ergeben sich konkrete Codex-Folge-Work-Orders (Prompt-Adaption oder Persona-Switch oder beides) ODER ein begründetes "Prompts sind Co-Founder-fit, kein Patch nötig"-Verdict mit Beleg in der Heatmap (mind. 70% 🟢/🟡, keine 🔴 in Co-Founder-spezifischen Dimensionen).

---

## Out of Scope

- Live-Smoke-Test mit echten Co-Foundern: separate Beta-Recruiting-Aufgabe in Phase 3
- Prompt-Adaption-Implementation: Folge-Work-Order nach Verdict
- A/B-Test der Prompts in Production: Phase 5

---

## Risiko-Hinweis

**Falls Verdict sagt "Persona-Switch nötig"**: das ist eine signifikante Architektur-Erweiterung (Onboarding-Schritt + geforkte Prompts + DB-Feld pro Room für Persona). Aufwand-Schätzung: 8–16h Codex + 2h Tim für Persona-Wording. Tim entscheidet vor Beta, ob das gemacht wird oder ob mit generischen Prompts gebetat wird (Risiko: Co-Founder fühlen sich als Paare angesprochen, Conversion bricht ein).
