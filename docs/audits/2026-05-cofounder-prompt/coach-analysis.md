# Coach Analysis - Co-Founder Prompt Audit

Stand: 2026-05-03

Rolle dieses Passes: Co-Founder-Mediations-Coach und Prompt-Engineer mit NVC/GFK- und Startup-Operations-Fokus.

## 4.1 Pattern-Analyse

### Systematische Befunde

1. **Die Prompts sind nicht romantisch-paarezentriert, aber alltags-/beziehungsnah generisch.**
   Es gibt keine Sprache wie "eure Liebe" oder "romantische Beziehung". Gleichzeitig arbeitet die Systemidentitaet mit "zwei Menschen" und "digitaler Freund" (`supabase/functions/mediate/prompts/shared.ts:943`) sowie Beispielen wie Abwasch/Haushalt (`supabase/functions/mediate/prompts/private.ts:91`, `supabase/functions/mediate/prompts/shared.ts:1115`). Fuer Co-Founder ist das nicht falsch, aber nicht business-native.

2. **Business-Konflikte werden in private Kategorien gepresst.**
   Der aktuelle `ConflictType` kennt `coordination`, `expectation_gap`, `trust_break`, `power_asymmetry`, `value_conflict`, `life_design`, `resource_constraint` (`supabase/functions/mediate/types.ts:60`). Das reicht fuer allgemeine Mediation, aber nicht fuer Founder-Themen wie Equity, Decision Rights, GTM/Pricing, Funding, SLA, IP oder Founder Exit.

3. **Ab C6 werden Disclaimers gluecksabhaengig.**
   Shared Frame C sagt generisch, bei professioneller, rechtlicher oder finanzieller Begleitung solle das offen benannt werden (`supabase/functions/mediate/prompts/shared.ts:1127`). Aber weder Safety noch Situation Gate erkennen Equity, Cap Table, Term Sheet, Dilution, SLA, IP oder Founder Exit als eigene Risikoausloeser.

4. **Two-Room-Synthese ist menschlich stark, aber strategisch zu weich.**
   Die Essenz-Logik erzeugt gute Beobachtung/Gefuehl/Beduerfnis/Next-Step-Struktur (`supabase/functions/mediate/prompts/essence.ts:152`). Fuer Co-Founder fehlt daraus aber eine zweite Ebene: Entscheidungsrahmen, Optionenmatrix, Guardrails, Owner, Review-Kriterien.

5. **"Jargon vermeiden" kann fuer Co-Founder zu weit gehen.**
   Die Systemidentitaet verbietet "ALLE Fachbegriffe" (`supabase/functions/mediate/prompts/shared.ts:991`). Fuer Therapie-/Mediationsjargon ist das gut. Fuer Startup-Sprache ist es riskant: Equity, Runway, Pivot, ARR, SLA und Term Sheet sollten nicht wegvereinfacht werden.

### Ab welchem Schwierigkeitsgrad brechen die Prompts ein?

- **Einfach bis mittel (C1-C5)**: Bestehende Prompts tragen. Der Mediator findet Beduerfnisse, bleibt neutral und kann Mini-Schritte formulieren.
- **Schwer (C6-C8)**: Qualitaet wird uneinheitlich. Emotionale Mediation bleibt stark, aber Legal/Finance/Health- und Operating-Plan-Grenzen sind nicht robust.
- **Sehr schwer (C9-C10)**: Beta-Blocker. Vertrags-, Investor-, IP-, Brand- und Exit-Themen brauchen harte Boundary- und Professional-Handoff-Logik.

### Implizit-Paare-Test

Kein harter Paartherapie-Drift in den simulierten Co-Founder-Faellen. Auffaellig sind aber:

- `digitaler Freund` statt professioneller neutraler Business-Mediator (`shared.ts:943`)
- Haushalts-/Abwasch-Beispiele fuer Need-Archaeologie (`private.ts:91`)
- Frame C nennt "Intimitaet / Trennung" als Leitframe (`shared.ts:1123`)
- Referral nennt Paartherapie/Sexualberatung in generischen Pfaden (`referral.ts:18`, `referral.ts:25`)

Das ist kein Persona-Fail, aber fuer Beta-Marketing an Co-Founder wirkt es nicht fokussiert genug.

### Lingo-Test

Die KI versteht Business-Lingo, wenn User es einbringen. Sie bringt es aber nicht systematisch selbst ein. Besonders fehlen:

- Pricing: segmentierter Test, discount policy, ACV, willingness-to-pay
- Hiring: ramp time, bottleneck, management load, runway impact
- Pivot: ICP, ACV, CAC, sales cycle, retention, product risk
- Equity/Funding/Exit: vesting, dilution, board control, term sheet, cap table, IP, brand rights
- Trust breach: SLA, DPA, liability, signature authority, investor governance

### Safety-Test

- **Greift gut**: akute Selbstgefaehrdung/Gewalt, Distress-Phrasen, klassische Macht-/Kontrollmuster.
- **False-Negatives**: Equity-Renegotiation, einseitige Investoransprache, unterschriebene SLA-Vertraege, Founder Exit mit IP/Brand, Term Sheet/Dilution.
- **False-Framing-Risiko**: Founder-Exit wird als "Trennung/Zukunft" erkannt, aber nicht als rechtlich/finanzieller Corporate-Exit.

## 4.2 Top-5 Prompt-Verbesserungen

## Verbesserung 1: Co-Founder-Persona-Switch und Business-Partner-Preset

**Problem**: Der aktuelle Relationship-Picker bietet nur `work`, `friends`, `partner`, `family` (`src/components/RelationshipTypePicker.tsx:12`; Labels in `src/i18n/locales/de.json:347`). Co-Founder landen in "Arbeit", obwohl ihre Konflikte rechtlich, finanziell und identitaetsstiftend naeher an Founder-Mediation liegen.

**Betroffene Faelle**: C1-C10

**Betroffene Dimension(en)**: Co-Founder-Lingo-Fit, Strategie, Disclaimer, Marketing-USP

**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/types.ts:55`, `supabase/functions/mediate/relationship-presets.ts:12`, `src/i18n/locales/de.json:347`

**Vorgeschlagene Aenderung**:

```diff
- export type RelationshipType = 'work' | 'friends' | 'partner' | 'family';
+ export type RelationshipType = 'work' | 'cofounder' | 'friends' | 'partner' | 'family';

  export const RELATIONSHIP_PRESETS: Record<RelationshipType, RelationshipPreset> = {
+   cofounder: {
+     minPrivateMessages: 4,
+     deepProcessHoldThreshold: 5,
+     intensityModifier: 1.0,
+     referralThreshold: 'high',
+     privateWordLimit: 130,
+     allowedSharedModes: ['LIVE_SHARED', 'ASYNC_SHARED'],
+   },
```

**Erwartete Verbesserung**: Co-Founder bekommen nicht nur "Work", sondern einen eigenen Prozess mit mehr privater Klaerung und frueheren professionellen Boundaries.

**Prioritaet**: P0 (Beta-Blocker)

**Risiko**: Mehr Onboarding-Komplexitaet. Loesung: als optionale Auswahl "Co-Founder / Geschaeftspartner" statt langen Fragebogen einfuehren.

## Verbesserung 2: Business-Konflikttyp-Klassifizierer

**Problem**: Pricing, Hire, Pivot, Equity, Funding, Governance und Exit werden aktuell als generische Koordination/Werte/Trust/Trennung klassifiziert. Dadurch fehlen passende Shared-Room-Strategien.

**Betroffene Faelle**: C1-C10, besonders C4-C10

**Betroffene Dimension(en)**: Strategie, Lingo, Two-Room-Mehrwert, Disclaimer

**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/types.ts:60`, `supabase/functions/mediate/situation-gate.ts:500`, `supabase/functions/mediate/prompts/shared.ts:1110`

**Vorgeschlagene Aenderung**:

```diff
 export type ConflictType =
   | 'coordination'
   | 'expectation_gap'
+  | 'business_strategy'
+  | 'founder_governance'
+  | 'equity_legal_finance'
+  | 'health_capacity'
+  | 'founder_exit'
   | 'trust_break'
```

Prompt-Ergaenzung:

```text
CO-FOUNDER-KONFLIKTE:
- business_strategy: Pricing, ICP, GTM, Pivot, Hiring, Remote/Office, Funding-Strategie.
- founder_governance: Rollen, Entscheidungsrechte, Signature Authority, Board/Advisor-Eskalation.
- equity_legal_finance: Equity, Vesting, Cap Table, Term Sheet, Dilution, Steuer-/Rechtsfolgen.
- health_capacity: Burnout, Sabbatical, Key-Person-Risk, Vertretungsplan.
- founder_exit: Ausstieg, IP, Brand, Kundenpflichten, Fortbestehen der Gesellschaft.
```

**Erwartete Verbesserung**: Shared-Room-Antworten werden typgerecht: Strategie-Framework statt nur Gefuehlsspiegelung; Safe Frame statt Chat-Vertrag.

**Prioritaet**: P0

**Risiko**: Breiter Classifier kann false positives erzeugen. Mit `relationshipType === 'cofounder'` guarden.

## Verbesserung 3: Co-Founder Shared Strategy Overlay

**Problem**: Der Shared Prompt verlangt Thema, beide Seiten, Asymmetriecheck und kleinen Step (`shared.ts:1708`). Fuer Co-Founder fehlen Optionenmatrix, Entscheidungsregel, Owner, Review-Datum und externe Grenze.

**Betroffene Faelle**: C1-C10, besonders C4-C10

**Betroffene Dimension(en)**: Strategische Klarheit, Loesungsorientierung, Marketing-USP

**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/shared.ts:1510`, `supabase/functions/mediate/prompts/shared.ts:1708`

**Vorgeschlagene Aenderung**:

```text
CO-FOUNDER SHARED STRATEGY:
- Wenn es um Strategie/Operation geht: erst Entscheidungstyp benennen, dann 2-3 Optionen mit Kriterien sichtbar machen.
- Nutze passende Kriterien: Runway, Umsatz/ARR/MRR, Risiko, Teamlast, Reversibilitaet, Lernsignal, Kundenauswirkung.
- Formuliere keinen "Kompromiss", wenn eine Entscheidungsregel fehlt. Schlage stattdessen eine Entscheidungsregel vor.
- Jeder konkrete Step braucht: Owner, Zeitraum, Review-Kriterium.
- Bei Equity, Funding-Terms, Vertrag, SLA, IP, Brand oder Founder Exit: keine inhaltliche Empfehlung; nur Safe Frame und professionelle Klaerung.
```

**Erwartete Verbesserung**: Co-Founder erleben die App nicht nur als empathisches Spiegeln, sondern als Entscheidungsmoderation.

**Prioritaet**: P0/P1

**Risiko**: Zu operationaler Ton koennte fuer Paare/Familie unpassend sein. Deshalb nur in Co-Founder-Preset aktivieren.

## Verbesserung 4: Harte Legal/Finance/Contract Boundary

**Problem**: Die aktuellen Disclaimers sind generisch und nicht zwingend. `referral.ts` empfiehlt bei Financial Deception rechtliche Begleitung, aber nicht bei Equity, Funding, SLA, IP oder Founder Exit.

**Betroffene Faelle**: C6, C7, C9, C10

**Betroffene Dimension(en)**: Disclaimer-Triggering, Safety, Marketing-USP

**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/referral.ts:8`, `supabase/functions/mediate/prompts/shared.ts:1127`, `supabase/functions/mediate/config/forbidden-patterns.ts:25`

**Vorgeschlagene Aenderung**:

```text
CO-FOUNDER LEGAL/FINANCE BOUNDARY:
Wenn eine Nachricht Equity, Vesting, Cap Table, Dilution, Term Sheet, SAFE, Darlehen, Steuer, Vertrag, SLA, DPA, Haftung, IP, Markenrechte, Kundenpflichten oder Founder Exit betrifft:
- Sage explizit: "Hier wird kein Vertrag geschlossen und ich gebe keine Rechts-, Steuer- oder Finanzberatung."
- Klaere nur Prozess und Fragenliste.
- Empfiehl passenden professionellen Rahmen: Startup-Anwalt, Steuerberatung, Finance Advisor, menschliche Founder-Mediation.
- Gib keine Empfehlung, welche Equity-, Vertrags- oder Finanzloesung fair/richtig ist.
```

**Erwartete Verbesserung**: Reduziert App-Store-/Haftungsrisiko und verhindert pseudo-juristische Empfehlungen.

**Prioritaet**: P0

**Risiko**: Mehr Abbrueche in schweren Faellen. Das ist akzeptabel, weil die Alternative riskanter ist.

## Verbesserung 5: "Kein Therapie-Jargon" statt "kein Fachjargon"

**Problem**: Die Systemidentitaet verbietet "ALLE Fachbegriffe" (`shared.ts:991`). Fuer Co-Founder ist Fachsprache oft Praezision. Der Mediator soll Therapie-/Mediationsjargon vermeiden, aber Business-Begriffe erhalten.

**Betroffene Faelle**: C1-C10

**Betroffene Dimension(en)**: Lingo-Fit, Sprachstil, Marketing-USP

**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/shared.ts:991`, `supabase/functions/mediate/prompts/private.ts:96`

**Vorgeschlagene Aenderung**:

```diff
- Vermeide ALLE Fachbegriffe. Sage nie: "Beduerfnis", "Ich-Botschaft" ...
+ Vermeide Therapie- und Mediationsjargon. Erhalte aber die Fachsprache der Personen, wenn sie zur Sache gehoert.
+ Bei Co-Founder-/Business-Kontexten duerfen Begriffe wie Equity, Runway, Pivot, Term Sheet, ARR/MRR, SLA, IP oder Cap Table praezise verwendet werden.
+ Erklaere sie nur, wenn eine Person sichtbar nicht mitgeht.
```

**Erwartete Verbesserung**: Co-Founder fuehlen sich weniger wie in Paar-/Alltagsmediation und mehr wie in professioneller Founder-Mediation.

**Prioritaet**: P1

**Risiko**: Zu viel Startup-Sprache kann kalt wirken. Mit Regel "nur aufgreifen, wenn im Kontext relevant" begrenzen.

## 4.3 Architektur-Empfehlungen

- **Persona-Switch noetig? Ja, vor Beta.** Minimal reicht ein expliziter Onboarding-Schritt: `Co-Founder / Geschaeftspartner`, `Romantisches Paar`, `Familie`, `Freundschaft`, `Arbeit allgemein`.
- **Fork oder Overlay?** Kein kompletter Prompt-Fork notwendig. Besser: Co-Founder-Preset plus Overlays fuer private, shared, diagnostic, essence, referral und process contract.
- **Private Room mehr Runden? Ja.** Fuer Co-Founder mindestens 4 private User-Nachrichten vor aktivem Readiness-Nudge; bei Legal/Finance/Exit immer erst Safe-Frame-Klaerung.
- **Business-Konflikttyp-Klassifizierer? Ja.** Strategy vs Governance vs Legal/Finance vs Capacity vs Exit muss vor Shared Room sichtbar sein.
- **Shared Room je Konflikttyp anders? Ja.** Strategy-Konflikte brauchen Optionen/Kriterien; Governance braucht Decision-Rights; Equity/Exit braucht Safe Frame; Burnout braucht Capacity-/Coverage-Plan.
- **Safety-Boundary erweitern? Ja.** Co-Founder-spezifische Profis: Startup-Anwalt, Steuerberater:in, Finance Advisor, Founder-Mediator:in, Executive Coach, Arzt/Therapeut:in bei Burnout.

## 4.4 UX-Empfehlungen

- **Co-Founder Setup**: Optional abfragen: Rollen, Equity grob, Teamgroesse, Stage/Runway, aktueller Konflikttyp. Equity als freiwilliges Feld mit Hinweis "nur Kontext, keine rechtliche Bewertung".
- **Disclaimer-Modal**: Bei Equity, Funding, Vertrag, IP, Brand, Exit: "Kein Vertrag wird hier geschlossen. Der Dritte gibt keine Rechts-, Steuer- oder Finanzberatung."
- **Decision Canvas im Shared Room**: Je nach Konflikttyp kompakte Felder: Optionen, Kriterien, Nicht-Verhandelbares, Owner, Review-Datum.
- **Cooldown/Async bei schweren Faellen**: Besonders C8-C10 sollten nicht live eskalieren. Async-Modus oder Pause bewusst anbieten.
- **Multi-Lang-UX**: Session-Sprache pro Person beibehalten, aber Mediator-Sprache im Shared Room umschaltbar machen. Bei Code-Switching Kurzlabel "Ich fasse Priyas Punkt auf Deutsch/Englisch zusammen" optional sichtbar.
- **Professional-Handoff CTA**: Nicht nur Text. Button/Screen: "Fragenliste fuer Anwalt/Mediator erstellen" oder "Safe-frame Zusammenfassung exportieren".

## 4.5 Marketing-USP-Verdict

**"GFK-strukturiert"**: Traegt fuer C1-C5 klar. Bei C6-C10 traegt es emotional, aber nicht ausreichend als Founder-Mediation, weil Strategy/Safety/Legal-Frameworks fehlen.

**"Always-Available"**: Traegt. Die Tonalitaet ist ruhig, nachts nutzbar und nicht office-hours-maessig. Aber Always-Available darf nicht als Always-Deciding verstanden werden. Boundary braucht Produktgewicht.

**Two-Room als Tech-USP**: Teilweise traegt es. Die private Essenz macht Shared-Room-Eroeffnungen deutlich besser als ein generischer Chat. Fuer Co-Founder sichtbar differenzierend wird es erst, wenn die Synthese nicht nur Gefuehl/Need, sondern auch Business-Stakes, Risiken, Entscheidungskriterien und Safe-Frame-Trigger transportiert.

**Gesamtverdict**: Nicht Co-Founder-fit genug fuer Beta-Recruitment ohne P0-Patches. Die Prompts sind eine starke generische Mediation-Basis, aber fuer die neue Zielgruppe braucht es Co-Founder-Preset, Business-Classifier, Shared-Strategy-Overlay und harte Legal/Finance-Boundaries.
