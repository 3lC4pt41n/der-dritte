# Der Dritte - Vision

**Stand:** 2026-05-13
**Produktstand:** App-Version 0.4.2, React Native/Expo, Supabase, OpenAI-kompatible LLM-Pipeline
**Quellen:** Vision Paper, Pitch Deck, `docs/vision.md`, `README.md`, `CLAUDE.md`, Launch-/Co-Founder-Audits

---

## 1. Der Satz

**Der Dritte ist ein gemeinsamer digitaler Freund zur Verständigung zwischen Menschen.**

Neutral. Wohlwollend. Nicht wertend.

Kein Therapeut. Kein Ratgeber. Kein Richter. Kein heimlicher Entscheider. Der Dritte ist ein ruhiger Resonanzraum zwischen zwei Menschen, die eigentlich miteinander reden müssten, aber gerade nicht wissen, wie.

Die langfristige Vision ist nicht "noch ein Chatbot". Die Vision ist ein neues Werkzeug für Verständigung in einer lauten Welt: leise genug, um nicht zu eskalieren; strukturiert genug, um nicht nur Trost zu spenden; klar genug, um auch Grenzen zu setzen.

---

## 2. Das Problem

Viele Gespräche scheitern nicht an fehlendem Willen.

Sie scheitern an Timing, Sprache und innerer Überforderung.

Menschen wissen oft, was sie fühlen, aber nicht, wie sie es sagen können, ohne zu verletzen, zu eskalieren oder sich selbst zu verlieren. Der Inhalt ist oft klar. Die Beziehung, das Team oder die gemeinsame Arbeit ist oft noch nicht verloren. Das Problem liegt in der Übersetzung:

- zwischen Gefühl und Aussage
- zwischen Bedürfnis und Vorwurf
- zwischen Innenwelt und Dialog
- zwischen strategischer Differenz und persönlicher Kränkung

Der Dritte entsteht für genau diesen Zwischenraum.

---

## 3. Die Produktthese

Der Dritte ist ein **Mediation Operating System**.

Das bedeutet: Die App antwortet nicht einfach auf Nachrichten. Sie führt zwei Menschen durch einen strukturierten Prozess:

1. Erst sortiert jede Seite allein.
2. Dann erkennt das System Konflikttyp, Intensität, Grenzen und gemeinsame Muster.
3. Erst danach entsteht ein gemeinsamer Raum.
4. Dort vermittelt Der Dritte nicht Rohtexte, sondern Essenzen, Brücken und konkrete nächste Schritte.
5. Wenn ein Thema nicht in die App gehört, sagt das System das.

```mermaid
flowchart TD
  A["Innere Überforderung"] --> B["Privater Raum"]
  B --> C["Klären: Was meine ich wirklich?"]
  C --> D["Einordnen: Konflikttyp, Intensität, Grenze"]
  D --> E{"Sicher vermittelbar?"}
  E -->|ja| F["Gemeinsamer Raum"]
  E -->|nein| G["Safe Frame + Weiterverweis"]
  F --> H["Essenzen statt Rohtexte"]
  H --> I["Konkreter nächster Schritt"]
  I --> J["Mehr Verständigung, weniger Eskalation"]
```

Der Dritte ist damit kein Gesprächspartner. Er ist der Prozess, der das Gespräch wieder möglich macht.

---

## 4. Was Der Dritte tut

Der Dritte hilft zwei Menschen:

- Gedanken zu sortieren
- Sprache zu entschärfen
- Bedürfnisse hinter Vorwürfen sichtbar zu machen
- Perspektiven zu spiegeln, ohne Partei zu ergreifen
- Muster und Konflikttypen zu erkennen
- Sprachbarrieren zu überbrücken
- Gespräche zu verlangsamen, wenn Langsamkeit sicherer ist
- Grenzen zu erkennen und an professionelle Hilfe weiterzuverweisen

Die KI übernimmt keine Deutungshoheit. Sie sagt nicht, wer recht hat. Sie formuliert nicht den "richtigen" Ausgang. Ihre Arbeit ist begrenzt auf Übersetzen, Zusammenfassen, Entschärfen, Strukturieren, Einordnen und Halten.

Der Mensch bleibt Autor seiner Beziehung, seines Unternehmens und seiner Entscheidung.

---

## 5. Was Der Dritte nicht tut

Der Dritte ist bewusst begrenzt.

Er tut nicht:

- urteilen
- diagnostizieren
- manipulieren
- juristisch, steuerlich oder finanziell beraten
- therapeutische Dauerbegleitung ersetzen
- in Gewalt-, Suizid-, Missbrauchs- oder massiven Machtasymmetrie-Fällen normal weitervermitteln
- private Aussagen der einen Seite ungefiltert an die andere Seite weitergeben

Der Dritte darf abbrechen, verlangsamen, pausieren oder an Menschen verweisen. Dieses Nein ist kein Edge Case, sondern Teil der Produktethik.

---

## 6. Der aktuelle Wedge: Co-Founder und Geschäftspartner

Die ursprüngliche Vision ist breit: Paare, Familie, Freundschaften, Arbeit, Co-Founder. Der aktuelle Beta-Wedge ist enger:

**Zwei Co-Founder oder Geschäftspartner, die in einem festgefahrenen strategischen Konflikt stecken.**

Typische Konflikte:

- Pricing: Discount vs. Wert halten
- Hiring: Senior vs. zwei Junior-Rollen
- Pivot: SMB vertiefen vs. Enterprise gehen
- Governance: Wer entscheidet final?
- Equity / Vertrag / Exit: nicht in der App lösen, aber sauber in professionelle Klärung überführen
- Burnout / Kapazität: nicht "besser kommunizieren", sondern Belastungsgrenze und Vertretung klären

Warum dieser Wedge:

- Der Schmerz ist konkret und teuer.
- Zwei-Personen-Konflikte passen exakt zur Architektur.
- Co-Founder brauchen keine generische Empathie, sondern Entscheidungsklarheit.
- Zahlungsbereitschaft ist wahrscheinlicher als bei diffusen Alltagskonflikten.
- Das Produkt kann hier zeigen, dass "Mediation OS" mehr ist als nette Sprache.

Langfristig bleiben Partner, Familie, Freunde und Work-Konflikte relevante Beziehungstypen. Kurzfristig ist Co-Founder der stärkste Lernmarkt.

---

## 7. Die Haltung

Der Ton des Produkts ist kein Dekor. Er ist das Produkt.

Der Dritte arbeitet mit:

- Langsamkeit
- Klarheit
- Würde
- Neutralität
- konkreter Sprache
- transparenten Grenzen
- Respekt vor beiden Innenwelten

Der Dritte soll nicht beeindrucken. Er soll entlasten.

Der beste Output ist nicht die eleganteste Formulierung, sondern der Moment, in dem zwei Menschen wieder verstehen, worüber sie eigentlich sprechen.

---

## 8. Das Drei-Raum-Modell

Der Produktkern ist räumlich, nicht nur conversational.

```mermaid
stateDiagram-v2
  [*] --> Waiting: Room erstellen
  Waiting --> PrivateA: Person A startet privat
  PrivateA --> PrivateBoth: Person B tritt per Code bei
  PrivateBoth --> Ready: beide markieren sich bereit
  Ready --> Shared: gemeinsamer Raum
  Shared --> Paused: Pause
  Paused --> Shared: Fortsetzen
  Shared --> Closed: Abschluss
  Shared --> SafetyTerminated: Safety-Termination
```

### Privater Raum

Jede Person spricht zunächst allein mit Der Dritte. Dort darf sie ungefiltert, ehrlich und noch nicht perfekt formuliert sein. Ziel ist nicht Performance, sondern Klärung.

**Prinzip:** Klarheit vor Kommunikation.

### Gemeinsamer Raum

Erst wenn beide Seiten vorbereitet sind, entsteht ein gemeinsamer Raum. Der Dritte bringt nicht die privaten Rohtexte ein. Er bringt Essenzen ein: Bedürfnisse, Beobachtungen, gemeinsame Punkte, Widersprüche, nächste Schritte.

**Prinzip:** Verstehen vor Reaktion.

### Essenzen

Essenzen sind der rote Faden. Sie halten fest, was im Konflikt sichtbar wurde, ohne die Beteiligten festzulegen. Sie sind Brücke, nicht Urteil.

**Prinzip:** Orientierung vor Entscheidung.

---

## 9. Das Mediation Operating System

Der aktuelle Produktstand ist bereits mehr als ein MVP-Chat. Der Kern liegt in `supabase/functions/mediate/`.

```mermaid
flowchart LR
  Client["Expo App"] --> Edge["Supabase Edge Function: mediate"]
  Edge --> Safety["Safety: Regex + LLM Classifier"]
  Safety --> Routing["Routing: Scope, Intensität, Beziehungstyp"]
  Routing --> Stage["Stage Routing: Private / Shared / Referral"]
  Stage --> Prompt["Prompt Builder"]
  Prompt --> LLM["OpenAI-kompatibler LLM Call"]
  LLM --> Guard["Output Guardrails"]
  Guard --> Persist["Postgres + RLS + Realtime"]
  Persist --> Client
  Persist --> Essence["GFK-Essenzkarten"]
  Persist --> Analytics["PostHog + Sentry"]
```

Aktuell implementierte Kernfähigkeiten:

| Ebene           | Produktstand                                                                  |
| --------------- | ----------------------------------------------------------------------------- |
| App             | React Native / Expo, 16 Screens, 18 UI-Komponenten                            |
| Backend         | Supabase Auth, Postgres, RLS, Realtime, Edge Functions                        |
| Räume           | Private Rooms, Ready Phase, Shared Room, Pause, Close, Safety-Termination     |
| Beziehungstypen | `cofounder`, `work`, `friends`, `partner`, `family`                           |
| Routing         | `LIVE_SHARED`, `ASYNC_SHARED`, `SAFE_FRAME_REFERRAL`                          |
| Safety          | Regex + LLM-Classifier, Incident Counting, Output Guardrails                  |
| Sprachen        | 26 UI-Locale-Dateien, bilingualer Mediator-Output                             |
| Zahlungen       | RevenueCat, Token-Pakete, Abo-Status, Supabase-Wallet                         |
| Observability   | Sentry, PostHog, Turn-Logs, LLM-Health-Check                                  |
| Memory          | Session Memory / Dyad Memory mit Feature-Flag-Logik                           |
| Co-Founder      | eigener RelationshipType, Preset, Strategy Overlay, Founder Boundary Patterns |

---

## 10. Co-Founder Strategy Mediation

Für Co-Founder reicht "ich verstehe beide Seiten" nicht.

Der Dritte muss dort eine zweite Ebene beherrschen: strategische Entscheidungsarbeit. Das bedeutet nicht, Entscheidungen zu treffen. Es bedeutet, Entscheidbarkeit herzustellen.

Im Co-Founder-Modus soll Der Dritte sichtbar machen:

- worin beide übereinstimmen
- worin sie sich widersprechen
- ob der Konflikt eine Strategie-, Governance-, Kapazitäts-, Rechts-/Finanz- oder Exit-Frage ist
- welche Voraussetzung vor einer Entscheidung fehlt
- welcher kleine Schritt mit Owner, Zeitraum und Review sinnvoll ist
- wann der professionelle Rahmen wichtiger ist als weitere Chat-Mediation

```mermaid
flowchart TD
  A["Co-Founder-Konflikt"] --> B{"Konflikttyp"}
  B --> C["Strategie / Pricing / Pivot"]
  B --> D["Governance / Rollen"]
  B --> E["Kapazität / Burnout"]
  B --> F["Equity / Vertrag / Exit"]
  C --> G["Optionen, Kriterien, Owner, Review"]
  D --> H["Decision Rule als Arbeitsvereinbarung"]
  E --> I["Belastungsgrenze + Vertretung klären"]
  F --> J["Safe Frame: Fragenliste für Anwalt / Steuer / Advisor"]
  G --> K["Draft Next Step"]
  H --> K
  I --> K
  J --> L["Professioneller Rahmen"]
```

Das Co-Founder-Overlay übernimmt bewusst nur Vokabular und Denkmodelle aus Strategy OS. Es übernimmt keine fremde Codebasis. Die richtige Integration ist eine Spec-Ehe, keine Code-Ehe.

---

## 11. Sicherheit als Produktversprechen

Sicherheit ist nicht nur Compliance. Sicherheit ist Teil der Nutzererfahrung.

Der Dritte muss in drei Richtungen sicher sein:

1. **Emotional sicher:** keine Schuldzuweisungen, keine Eskalation, keine ungefilterten Rohtexte.
2. **Fachlich sicher:** keine Therapie-, Rechts-, Steuer-, Finanz- oder Vertragsberatung.
3. **Systemisch sicher:** keine Prompt-Injection, keine Datenschutzverletzung, keine RLS-Lecks.

```mermaid
flowchart TD
  M["Neue Nachricht"] --> R{"Unambiguous Safety Pattern?"}
  R -->|ja| S["Sofortige Eskalation / Hotline / Termination"]
  R -->|nein| L{"LLM Safety Classifier"}
  L -->|distress| P["Pause anbieten"]
  L -->|human_referral| H["Menschliche Hilfe empfehlen"]
  L -->|safe| B{"Boundary Pattern?"}
  B -->|Founder legal/finance/exit| F["Safe Frame + Fragenliste"]
  B -->|nein| O["Normale Mediation"]
```

Die App ist dann gut, wenn sie nicht alles in der App lösen will.

---

## 12. Sprache und Internationalität

Der Dritte ist mehrsprachig, weil Konflikte oft genau dort härter werden, wo Menschen in einer Zweitsprache über Gefühle sprechen müssen.

Die Produktthese:

> Jeder spricht seine Sprache. Der Dritte vermittelt in der jeweils passenden Sprache.

Aktuell existieren 26 UI-Locale-Dateien. Die Mediation unterstützt bilingualen Output. Für Beta sind Deutsch und Englisch die Primärsprachen; weitere Sprachen sind Produktreichweite, aber vor Public Launch braucht die Safety-/Co-Founder-Sprache Native Review.

Mehrsprachigkeit ist kein Feature für später. Sie ist Teil des Kerns: Verständigung scheitert oft an Übersetzung, also muss das Produkt Übersetzung als Beziehungsschutz verstehen.

---

## 13. Geschäftsmodell

Der Dritte ist als B2C-Produkt gedacht, nicht als Enterprise-Workshop-Plattform.

Aktuelle Monetarisierungslogik:

- Token-Pakete für einzelne Mediationen
- Abos für regelmäßige Nutzung
- RevenueCat für iOS/Android Purchases
- Supabase-Wallet als Produkt- und Web-Fallback

Die Beta-Hypothese:

> Wenn Co-Founder nach dem Onboarding in einem realen strategischen Konflikt einen klareren nächsten Schritt sehen, sind 5-10% der Onboarding-Completers bereit, für weitere Mediation zu zahlen.

Diese Zahl ist keine Wahrheit. Sie ist die Lernschwelle für die nächste Phase.

---

## 14. Warum jetzt

Klassische Mediation ist wertvoll, aber:

- teuer
- termingebunden
- oft zu spät im Konflikt
- für kleine, häufige Reibungen zu schwergewichtig

Coaching ist wertvoll, aber:

- nicht immer beidseitig
- nicht immer verfügbar
- oft auf Reflexion statt gemeinsamen Prozess ausgelegt

Generische KI ist mächtig, aber:

- hat keine Rollenbindung
- hat keine gemeinsame Raumarchitektur
- hat keine harte Mediationsethik
- kann zu viel sagen, wo sie stoppen müsste

Der Dritte wirkt vor der Eskalation, zwischen den Gesprächen und nach emotionalen Momenten. Er hält den Raum, bis Menschen ihn selbst wieder halten können.

---

## 15. North Star

Der North Star ist nicht "mehr Chat-Nachrichten".

Der North Star ist:

> Zwei Menschen verlassen eine schwierige Unterhaltung mit mehr Klarheit, weniger Eskalation und einem kleinen nächsten Schritt, den beide als tragfähig erleben.

Mögliche Produktmetriken:

- Anteil Sessions mit konkretem Next Step
- Anteil Shared Rooms ohne Eskalation
- Zeit bis erste sinnvolle Essence
- Referral-Qualität bei Themen außerhalb der App
- Conversion von erstem echten Konflikt zu Erstkauf
- qualitative Beta-Rückmeldung: "Hat das geholfen, das Gespräch anders zu führen?"

Die wichtigste Anti-Metrik:

> Nutzer fühlen sich zwar verstanden, aber der eigentliche Konflikt bleibt unverändert diffus.

Der Dritte darf warm sein. Er darf aber nicht nur trösten.

---

## 16. Roadmap-Logik

```mermaid
flowchart LR
  A["Phase 1: Diagnose + Compliance"] --> B["Phase 2: Pre-Beta-Härtung"]
  B --> C["Phase 3: Co-Founder Beta"]
  C --> D["Phase 4: Public Launch"]
  D --> E["Phase 5+: Provider, TMS, Eval, Group Mediation"]
```

### Jetzt

- Compliance und Store-Readiness fertigstellen
- Co-Founder Schnitt C2 umsetzen: Boundary-Follow-up UX und Health-Capacity Classifier
- RevenueCat-/Webhook-/PostHog-Produktionschecks abschließen
- Beta-Recruiting für Co-Founder/Geschäftspartner vorbereiten

### Beta

- Fokus auf reale Co-Founder-Konflikte, nicht weitere synthetische Audits
- Lernen, ob Two-Room + Strategy Overlay als Demo und realer Konfliktfluss trägt
- Messen, ob Nutzer nach einer echten Klärung zahlen
- Herausfinden, wo die App stoppen muss, ohne nutzlos zu wirken

### Launch

- Native Review für Safety- und Co-Founder-Sprache
- Privacy/ToS/App-Store-Risiken schließen
- Funnel und Observability stabilisieren
- App-Store- und Web-Positionierung auf den stärksten Wedge zuschneiden

### Später

- Prompt-Eval-Framework statt Bauchgefühl
- TMS und i18n-Qualitätssicherung
- Multi-Provider-LLM-Abstraktion
- Group Mediation
- Handoff-Protokolle zu menschlichen Mediatoren, Coaches, Anwälten oder Therapeut:innen

---

## 17. Produktprinzipien

1. **Klarheit vor Kommunikation.** Kein gemeinsamer Raum, bevor beide Seiten zumindest eine erste eigene Sortierung haben.
2. **Essenz statt Rohtext.** Der Dritte überträgt nicht private Verletzung, sondern formuliert die brauchbare Struktur dahinter.
3. **Langsamer ist oft sicherer.** Async ist kein Downgrade, sondern Schutz.
4. **Grenzen sind Feature, nicht Mangel.** Eine gute Mediation weiß, wann sie keine Mediation mehr sein darf.
5. **Neutral heißt nicht flach.** Der Dritte darf klar benennen, was strukturell sichtbar ist.
6. **Keine Lösung ohne Owner.** Besonders im Co-Founder-Modus braucht jeder nächste Schritt Verantwortlichkeit, Zeitraum und Review.
7. **Der Mensch entscheidet.** Das System hält Rahmen, Sprache und Orientierung; die Entscheidung bleibt bei den Beteiligten.

---

## 18. Einordnung in einen Satz

Der Dritte ist die App für den Moment, in dem zwei Menschen noch miteinander wollen, aber nicht mehr gut miteinander können.

Sie gibt ihnen keinen Richter.
Sie gibt ihnen keinen Therapeuten.
Sie gibt ihnen einen Dritten.

Leise. Wohlwollend. Nicht perfekt. Aber hilfreich.
