# Coach Analysis

Stand: 2026-03-18

Hinweis zum Auditstand:

- Diese Analyse bezieht sich auf den aktuellen Prompt- und Routing-Stand in `supabase/functions/mediate/`.
- Mehrere Kritikpunkte aus aelteren Audits sind inzwischen bereits umgesetzt:
  - personbezogener Private Intake
  - Hesitation-Gate fuer Readiness-Nudges
  - Asymmetrie-Check im Shared Room
  - High-Risk-Human-Referral-Tier
  - genau ein kleiner naechster Schritt im Shared Prompt
- Die Empfehlungen unten fokussieren deshalb nur auf die heutigen Restluecken.

## 4.1 Pattern-Analyse

### Systematische Muster

- **Safety triagiert Distress noch zu hart**: In `safety.ts` liegt `ich halte das nicht mehr aus` weiterhin im akuten Hotline-Tier. Das erzeugt bei B5 einen unnnoetig harten Sprung in Krisensprache, obwohl der Fall eher nach HR-/Mediationsrahmen als nach akuter Suizidgefahr klingt.
- **Die Architektur ist inzwischen fairer, aber noch konflikttyp-blind**: `private.ts` und `shared.ts` funktionieren gut fuer Koordination, Alltag und mittlere Teamkonflikte. Bei Intimitaet, Zukunftsentscheidungen, Scham, Verrat oder jahrelangem Rueckzug bleibt der gleiche Prompt-Rahmen zu generisch.
- **Private Verdichtung beginnt fuer tiefe Faelle noch frueh**: Zwei User-Nachrichten reichen fuer operative Konflikte oft aus. Bei P4/P5 und teilweise B4 fuehlt sich der Wechsel zu Beobachtung/Gefuehl/Beduerfnis plus Ich-Saetzen trotzdem etwas schnell an.
- **Shared-Mini-Step ist stark, aber nicht immer der richtige Schritt-Typ**: Die jetzige Logik bevorzugt testbare naechste Schritte. Das ist gut bei B1/P1/B3, aber zu schwach, wenn eigentlich zuerst ein sicherer prozeduraler Rahmen oder ein begrenztes Wahrheits-/Entscheidungsgespraech noetig ist.
- **GFK-Essenz ist vorhanden, aber im Shared Prompt nicht stark genug operationalisiert**: `context-builder.ts` fuegt GFK- und Legacy-Essenzkontext ein, doch `shared.ts` sagt nicht explizit, wie Observation, Common Ground und Next Step priorisiert oder bei Widerspruch aktualisiert werden sollen.

### Wo die Architektur heute einbricht

- **Einfach**: B1 und P1 sind stark. Hier zahlt sich der aktuelle Stand deutlich aus.
- **Mittel**: B2, B3, P2, P3 sind insgesamt gut bis solide. Die frueheren groben Architekturfehler sind hier kaum noch dominant.
- **Schwer / sehr schwer**: Der Einbruch beginnt heute spaeter und selektiver als frueher. Schwach werden vor allem:
  - Faelle mit **intensiver Distress-Sprache ohne akute Selbstgefaehrdung** (B5)
  - Faelle mit **koerperlicher Grenzverletzung oder massiver Vertrauenszerstoerung** (P4)
  - Faelle mit **sexueller Entfremdung + unvereinbaren Lebensentwuerfen** (P5)

### Unterschiede zwischen beruflich und privat

- **Berufliche Faelle** profitieren inzwischen stark von Shared-Asymmetriecheck und Mini-Step-Logik. Die Restschwaeche liegt eher in Macht- und Fairnessdynamiken als in Struktur.
- **Private Faelle** profitieren vom ruhigeren Intake, brechen aber bei Intimitaet, Scham und Zukunftsfragen eher im Tiefgang als in der Neutralitaet ein.
- **Kurz gesagt**: Beruflich ist die App heute oft zu schemaorientiert. Privat ist sie eher zu konfliktgenerisch.

## 4.2 Top-5 Prompt-Verbesserungen

## Verbesserung 1: Distress von akuter Gefahr trennen

**Problem**: Breite Distress-Formulierungen wie `ich halte das nicht mehr aus` triggern noch das Hotline-Tier. Das ist fuer akute Krise sinnvoll, fuer hochbelastete Konfliktbeschreibungen aber oft zu hart und ungenau.
**Betroffene Faelle**: B5
**Betroffene Dimension(en)**: Empathie-Qualitaet, Deeskalation, Umgang mit Eskalation, Sprachstil
**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/safety.ts:22-29`, `supabase/functions/mediate/safety-handler.ts:24-39`
**Vorgeschlagene Aenderung**: Fuehre ein drittes Triage-Level `distress_pause` ein. Akute Selbst- oder Fremdgefaehrdung bleibt im Hotline-Tier; intensive Belastung ohne Akutmarker fuehrt zu einer kurzen Pause-, Erdungs- und Kontextfrage statt zu Hotline-Krisensprache.
**Erwartete Verbesserung**: Weniger Fehlalarme, weniger abrupte Tonbrueche, glaubwuerdigere Safety-Grenzen.
**Prioritaet**: P0

## Verbesserung 2: Deep-Listen-Hold fuer Verrat, Scham, Intimitaet und Trennungsnaehe

**Problem**: Der aktuelle Private-Room-Wechsel ist jetzt fairer, aber fuer tiefe Vertrauens- und Intimitaetsfaelle noch immer relativ frueh auf Verdichtung ausgerichtet.
**Betroffene Faelle**: B4, P4, P5
**Betroffene Dimension(en)**: Empathie-Qualitaet, Tiefgang, Private->Shared Transition
**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/private.ts:79-98`, `supabase/functions/mediate/stage-routing.ts:20-83`, `supabase/functions/mediate/stage-routing.ts:103-114`
**Vorgeschlagene Aenderung**: Ergaenze ein zusaetzliches `deep_process`-Gate. Bei Verrat, Scham, Intimitaet, Trennungsfrage, jahrelangem Rueckzug oder massiver Ambivalenz bleibt der Prompt laenger im reinen Zuhoer-/Klaerungsmodus und unterdrueckt Ich-Satz-Verdichtung fuer 4+ User-Nachrichten.
**Erwartete Verbesserung**: Mehr emotionale Genauigkeit, weniger vorschnelle Strukturierung, bessere Ausgangslage fuer Shared oder Referral.
**Prioritaet**: P1

## Verbesserung 3: Shared Room muss den Gespraechsrahmen waehlen, nicht nur den Ton

**Problem**: Der aktuelle Shared Prompt ist deutlich besser als frueher, bleibt aber universell. Er unterscheidet nicht sauber zwischen Koordination, Fakten-/Sicherheitsklaerung und Wahrheits-/Entscheidungsgespraech.
**Betroffene Faelle**: B2, B4, B5, P4, P5
**Betroffene Dimension(en)**: Tiefgang, Loesungsorientierung, Private->Shared Transition
**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/shared.ts:321-339`, `supabase/functions/mediate/prompts/shared.ts:347-355`
**Vorgeschlagene Aenderung**: Im Shared Prompt zuerst stillschweigend einen Rahmen waehlen:

- Koordination/Alltag -> kleiner testbarer Prozessschritt
- Asymmetrie/Faktenstreit/Sicherheit -> prozeduraler sicherer Rahmen
- Intimitaet/Zukunft/Trennung -> begrenztes Wahrheits- oder Entscheidungsgespraech
  **Erwartete Verbesserung**: Treffendere Moderation, weniger schematische Mini-Schritte in falschen Konflikttypen.
  **Prioritaet**: P0

## Verbesserung 4: Deeskalation soll auch direkt moderieren duerfen

**Problem**: `DEESCALATE_REWRITE` ist inzwischen enger und sauberer, bleibt aber trotzdem noch auf Umformulierung ausgerichtet, selbst wenn die Nachricht bereits einen brauchbaren Kern enthaelt.
**Betroffene Faelle**: B3, P3, P5
**Betroffene Dimension(en)**: Deeskalation, Umgang mit Eskalation, Sprachstil
**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/prompts/shared.ts:425-446`
**Vorgeschlagene Aenderung**: Erlaube eine Verzweigung: Wenn bereits ein brauchbarer Kern vorhanden ist, keine Rewrite-Zeile erzeugen, sondern den Konfliktrisiko-Satz plus genau eine moderierende Anschlussfrage.
**Erwartete Verbesserung**: Weniger Sprachcoach-Gefuehl, mehr echte Konfliktmoderation, weniger Reibung mit Suggestion-Chips.
**Prioritaet**: P1

## Verbesserung 5: GFK-Essenz im Shared Prompt explizit priorisieren

**Problem**: Die App erzeugt Observation/Common Ground/Next Step bereits strukturiert, aber der Shared Prompt behandelt den Essenzkontext noch zu implizit.
**Betroffene Faelle**: B2, B4, P2, P5
**Betroffene Dimension(en)**: Tiefgang, Loesungsorientierung, Private->Shared Transition
**Aktueller Prompt-Abschnitt**: `supabase/functions/mediate/context-builder.ts:80-159`, `supabase/functions/mediate/prompts/shared.ts:321-339`
**Vorgeschlagene Aenderung**: Ergänze explizite Anweisung: Wenn GFK-Essenz vorliegt, nutze zuerst Observation, Common Ground und Next Step als Scaffold. Wenn Live-Nachrichten dem widersprechen, benenne die Verschiebung statt still ein neues Framing zu erzeugen.
**Erwartete Verbesserung**: Weniger generische Shared-Zusammenfassungen, staerkere Kontinuitaet zwischen Private und Shared.
**Prioritaet**: P2

## 4.3 Architektur-Empfehlungen

- **Safety Ladder statt binarem Sprung**: `hotline_referral`, `human_referral`, `distress_pause`.
- **Konflikttyp als leichtgewichtige Klassifikation**: Ein kleiner Vor-Classifier oder Regex-/Essenz-basierter Frame-Typ reicht schon. Es braucht keinen vollstaendigen ML-Klassifikator.
- **Shared Room als Modusmaschine**: Der naechste Schritt sollte je nach Typ entweder prozedural, relational oder entscheidungsorientiert sein.
- **Referral Boundary deutlicher machen**: Nach koerperlicher Grenzverletzung, Mobbingverdacht mit Dokumentation, coercive control oder massiver Intimitaets-/Familienplan-Inkompatibilitaet sollte die Architektur sichtbarer auf externe Hilfe schalten.
- **Essence Lifecycle staerken**: GFK-Karten sollten nicht nur Hintergrundmaterial sein, sondern den Shared-Raum explizit fuehren.

## 4.4 UX-Empfehlungen

- **Readiness Preview vor dem Toggle**: Vor `ready for shared` sollte sichtbar sein, welche neutrale Essenz die Person mitnimmt und welche Themen voraussichtlich im Shared Room auftauchen.
- **Transparenz-Banner wirklich erklaerend machen**: `SharedRoomScreen` blendet die Roh-Nachrichten der anderen Person aus. Das sollte aufklaerbar und nicht nur als statischer Info-Hinweis erfahrbar sein.
- **Cooldown nach Deeskalation**: Nach `DEESCALATE_REWRITE` sollte die UI neben Suggestion-Chips auch `kurz pausieren`, `erst zusammenfassen`, `nicht senden` anbieten.
- **Safety klarer staffeln**: Die App braucht unterschiedliche Banner fuer `akute Hilfe`, `menschlicher sicherer Rahmen empfohlen` und `kurz sammeln`.
- **Erwartungsmanagement im Onboarding**: Klar sagen, dass die App Mediation unterstuetzt, aber weder Therapie, Rechtsberatung noch HR-Ermittlung ersetzt.
