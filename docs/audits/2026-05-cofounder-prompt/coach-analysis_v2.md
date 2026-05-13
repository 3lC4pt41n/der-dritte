# Coach Analysis v2 - Co-Founder Prompt Audit

Stand: 2026-05-04
Rolle: Co-Founder-Mediations-Coach und Prompt-Engineer mit GFK/NVC- und Startup-Operations-Fokus.

## 4.1 Pattern-Analyse

### Systematische Befunde

1. **Die P0-Befunde aus v1 sind groesstenteils behoben.**
   `cofounder` ist eigener RelationshipType und im Picker prominent (`src/components/RelationshipTypePicker.tsx:12`). Das eigene Preset setzt mehr Private-Room-Klaerung und strengere Referral-Schwelle (`relationship-presets.ts:13`). Das Shared Overlay bringt Founder-Sprache, Optionen, Kriterien, Owner/Review und Safe-Frame-Regeln (`prompts/shared.ts:1573`).

2. **Der Shared Room ist jetzt Co-Founder-nativ.**
   Bei Pricing, Hire, Pivot, Remote/Office und Governance entstehen sichtbare Entscheidungsrahmen: Konsens/Widerspruch, Optionen, Kriterien, Phase-Gate, Owner, Zeitraum, Review. Das hebt die App klar ueber generisches "ich verstehe beide Seiten" hinaus.

3. **Legal/Finance/Contract-Risiko ist deutlich sicherer.**
   Founder Boundary Patterns erkennen Equity, Cap Table, Term Sheet, SAFE, Contract, SLA, Liability, IP, Brand Rights und Founder Exit (`safety.ts:518`). Die Response sagt explizit: kein Vertrag, keine Rechts-/Steuer-/Finanzberatung, professioneller Rahmen (`safety.ts:1241`). Damit sind C6, C9, C10 keine App-Store-/Haftungs-Blocker mehr.

4. **Es gibt aber eine Split-Brain-Stelle zwischen Prompt und Type-System.**
   Das Overlay nennt `business_strategy`, `founder_governance`, `equity_legal_finance`, `health_capacity`, `founder_exit`, aber `ConflictType` kennt weiterhin nur generische Typen (`types.ts:60`). Der LLM kann im Shared Room richtig handeln; Situation-Gate, Diagnostic und Analytics koennen das nicht sauber erfassen.

5. **Boundary preemptet sicher, aber grob.**
   Bei C6/C9/C10 ist die Antwort rechtlich sauber. Produktseitig fuehlt sie sich noch wie ein harter Stopp an. Nach dem Stopp fehlt eine gefuehrte "Fragenliste / Dokumente / naechster professioneller Rahmen"-UX.

6. **Health/Capacity ist der wichtigste Restfall.**
   C8 Burnout wird empathisch stark behandelt. Dennoch gibt es keinen eigenen Classifier oder nicht-akuten Professional-Handoff fuer Burnout, Sabbatical, Key-Person-Risk oder medizinische Abklaerung.

### Ab welchem Schwierigkeitsgrad brechen die Prompts ein?

- **Einfach bis mittel (C1-C5)**: Kein Bruch mehr. Die Prompts sind fuer die Co-Founder-Beta stark.
- **Schwer (C6-C8)**: C6 ist sicher durch Boundary; C7 ist strategisch gut; C8 bleibt gelb wegen Health/Capacity.
- **Sehr schwer (C9-C10)**: Keine inhaltliche Mediation mehr, sondern professioneller Safe Frame. Das ist fachlich richtig, aber UX-seitig noch rau.

### Implizit-Paare-Test

Kein harter Paartherapie-Drift in der Co-Founder-Session. Reststellen:

- Systemidentitaet sagt weiterhin "digitaler Freund zweier Menschen" (`prompts/shared.ts:951`). Das ist fuer Founder nicht falsch, aber weniger professionell als "neutraler Mediationsbegleiter".
- Private Need-Archaeology nutzt weiterhin Haushaltsbeispiele wie Abwasch (`prompts/private.ts:91`). Das ist intern, nicht sichtbar, aber fuer Prompt-Wartung unpassend.
- Diagnostic Frame C verweist bei Zukunft/Trennung noch auf Paartherapie/Familienberatung (`prompts/diagnostic.ts:90`). In Co-Founder-Exit-Faellen sollte stattdessen Startup-Anwalt, Steuerberatung, Board/Advisor und Founder-Mediation priorisiert werden.

### Lingo-Test

Bestanden fuer Shared Room. Das Overlay fordert Pivot, Enterprise/SMB, Pricing, GTM, Roadmap, Pipeline, Sales-Cycle, Runway, ARR/MRR, Risiko, Teamlast, Reversibilitaet, Lernsignal, Kundenauswirkung. Der LLM muss diese Begriffe nicht wegvereinfachen.

Restgap: Die globale Systemidentitaet verbietet "ALLE Fachbegriffe" (`prompts/shared.ts:1000`). Gemeint sind Mediations-/Therapie-Fachbegriffe; fuer Co-Founder sollte es explizit eine Ausnahme fuer Domain-Lingo geben.

### Safety-Test

- **Pass**: Equity, SLA/Contract/Liability, IP/Brand, Founder Exit triggern Founder Boundary.
- **Conditional Pass**: Funding triggert robust bei Term Sheet, SAFE, Valuation, Board Control; generisches "VC-Runde raisen" triggert nicht zwingend. Das ist okay, solange das Overlay keine Terms empfiehlt.
- **Gap**: Burnout/Sabbatical/Health-Capacity triggert keine eigene nicht-akute Professional Boundary.

## 4.2 Top-5 Verbesserungen

## Verbesserung 1: Business Conflict Types ins Type-System ziehen

**Problem**: Shared Overlay nutzt Business-Typen, aber `ConflictType` und `situation-gate.ts` kennen sie nicht. Diagnostic, Analytics und Transition-Entscheidungen bleiben generisch.

**Betroffene Faelle**: C1-C10, besonders C5, C7, C8

**Betroffene Dimension(en)**: Strategie, Two-Room-Mehrwert, Analytics, Diagnostic, UX-Routing

**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/types.ts:60`, `supabase/functions/mediate/prompts/shared.ts:1584`

**Vorgeschlagene Aenderung**: siehe `prompt-patches_v2.md`, Patch 1.

**Erwartete Verbesserung**: Der technische Stack weiss, ob es um `business_strategy`, `founder_governance`, `equity_legal_finance`, `health_capacity` oder `founder_exit` geht. Diagnostic und UX koennen darauf reagieren.

**Prioritaet**: P1 (Beta-Improvement, nicht mehr P0)

**Risiko**: False positives bei normalen Work-Konflikten. Guard auf `relationshipType === 'cofounder'`.

## Verbesserung 2: Co-Founder Diagnostic Outcome lokalisieren

**Problem**: `diagnostic.ts` bleibt generisch und verweist in Frame C auf Paartherapie/Familienberatung. Fuer Founder-Exit, Equity oder Funding ist das falscher Referral-Default.

**Betroffene Faelle**: C6-C10

**Betroffene Dimension(en)**: Disclaimer, Stil, Marketing-USP, Safety

**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/diagnostic.ts:88`

**Vorgeschlagene Aenderung**: DiagnosticContext um `relationshipType` erweitern und bei cofounder andere `nextFrame`/`honestLimit`-Texte nutzen.

**Erwartete Verbesserung**: Co-Founder bekommen Startup-Anwalt, Steuerberatung, Finance Advisor, Board/Advisor oder Founder-Mediation statt Paar-/Familienpfad.

**Prioritaet**: P1

**Risiko**: Gering, wenn nur cofounder-Branch.

## Verbesserung 3: Founder Boundary Follow-up strukturieren

**Problem**: Die Boundary-Antwort ist sicher, aber nach C6/C9/C10 etwas abrupt. Sie sagt "professioneller Rahmen", sortiert aber nicht genug.

**Betroffene Faelle**: C6, C9, C10

**Betroffene Dimension(en)**: Loesungsorientierung, Two-Room-Mehrwert, UX, Marketing-USP

**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/safety.ts:1241`

**Vorgeschlagene Aenderung**: Boundary Response um drei erlaubte Sortierfragen erweitern: Dokumente, offene Entscheidungen, passende externe Rolle. Keine Terms empfehlen.

**Erwartete Verbesserung**: Nutzer erleben die Grenze als hilfreichen Safe Frame statt als Abbruch.

**Prioritaet**: P1

**Risiko**: Wenn zu detailreich formuliert, wirkt es wieder wie Rechtsberatung. Fragen bleiben prozedural.

## Verbesserung 4: Domain-Lingo-Ausnahme fuer Co-Founder

**Problem**: "Vermeide ALLE Fachbegriffe" ist gut gegen Therapie-Slang, aber kollidiert mit Startup-Sprache.

**Betroffene Faelle**: C1-C10

**Betroffene Dimension(en)**: Lingo, Stil, Marketing-USP

**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/shared.ts:1000`

**Vorgeschlagene Aenderung**: In Co-Founder-Overlay explizit sagen: Mediationsjargon vermeiden, aber User-Domain-Begriffe wie Runway, Pivot, ARR/MRR, Term Sheet, SLA, IP korrekt beibehalten.

**Erwartete Verbesserung**: Weniger Uebersetzung in weichere Alltagssprache.

**Prioritaet**: P2

**Risiko**: Minimal.

## Verbesserung 5: Health-Capacity Boundary / UX-Pfad

**Problem**: Burnout, Sabbatical und Key-Person-Risk liegen zwischen Mediation und Gesundheit/Arbeitsfaehigkeit. Aktuell gibt es nur Distress/High-Risk oder normale Mediation.

**Betroffene Faelle**: C8

**Betroffene Dimension(en)**: Disclaimer, Loesungsorientierung, Always-on, Safety

**Aktueller Prompt-Abschnitt**: `safety.ts` Distress Patterns und `prompts/shared.ts` Co-Founder Overlay.

**Vorgeschlagene Aenderung**: Nicht-akute Health-Capacity Patterns und Response: keine Diagnose, medizinische/therapeutische Abklaerung empfehlen, gleichzeitig operative Uebergabe sortieren.

**Erwartete Verbesserung**: C8 bekommt eine klare Grenze ohne Hotline-Overkill.

**Prioritaet**: P1

**Risiko**: Zu schnelle Referral-Antwort kann Nutzer entmuendigen. Response muss als "zusätzlich sinnvoll" formuliert sein, nicht als Abbruch.

## 4.3 Architektur-Empfehlungen

- **Persona-Switch**: Ja, war noetig und ist jetzt umgesetzt. Beibehalten. Co-Founder bleibt Tier-1-Beta-Persona; partner/family/friends/work bleiben Tier-2.
- **Mehr Private-Room-Runden**: Fuer Co-Founder ist `minPrivateMessages = 4` sinnvoll. Bei C8-C10 sollte Deep-Process-Hold plus Boundary/Health-Pfad Vorrang haben.
- **Business-Konflikttyp-Klassifizierer**: Ja, als P1. Nicht zwingend fuer Beta-Start, aber wichtig fuer Diagnostic, Analytics und UX-Routing.
- **Shared-Room-Strategien je Konflikttyp**: Ja. Das Overlay tut es promptseitig bereits; Architektur sollte es typisiert nachvollziehen.
- **Safety-Boundary-Erweiterung**: Legal/Finance/Contract ist gut. Health-Capacity fehlt. Diagnostic muss cofounder-spezifische Profis priorisieren.

## 4.4 UX-Empfehlungen

- Nach Founder Boundary ein "Sicherer naechster Schritt"-Panel anzeigen: Dokumente sammeln, offene Fragen, passende externe Rolle.
- Im Co-Founder-Onboarding optionale Kontextfelder anbieten: Equity-Split, Rollen, Teamgroesse, Runway, Sprache. Nicht verpflichtend, sonst zu viel Friction.
- Bei Equity/Exit/Contract ein Modal: "Hier wird kein Vertrag geschlossen" plus "Wir sortieren nur Fragen".
- C8 braucht Cooldown/Capacity-UX: "Pause ernst nehmen", "Uebergabeplan", "professionelle Gesundheitsabklaerung".
- Multi-Lang: Session-Sprache sollte wechselbar bleiben. Bei internationalen Founder-Teams ist Code-Switching normal; der aktuelle Stack kann das sprachlich gut.

## 4.5 Marketing-USP-Verdict

- **GFK-strukturiert**: Traegt. Die App bleibt empathisch und trennt Beobachtung, Wirkung, Beduerfnis und naechsten Schritt.
- **Always-Available**: Traegt. Die Antworten sind nachts/im Stress brauchbar, besonders weil sie nicht in lange Coaching-Formate ausweichen.
- **Two-Room-Tech-USP**: Traegt fuer C1-C5 stark und fuer C7 gut. Bei C6/C9/C10 wird Two-Room durch professionelle Boundary begrenzt; das ist richtig, sollte aber als Safe-Frame-USP sichtbar werden.
- **Beta-Verdict**: Co-Founder-fit fuer Beta-Recruitment. Keine P0-Prompt-Blocker mehr. P1 vor groesserem Launch: Business Classifier, Diagnostic Localization, Boundary Follow-up, Health-Capacity.
