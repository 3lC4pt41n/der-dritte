# Der Dritte – Vision & Architektur-Whitepaper

**Stand:** März 2026 | **Version:** 0.2.0

---

## 1. Vision-Statement: Mediation Operating System, nicht Chat-AI

Der Dritte ist **keine Chat-App mit KI-Features**. Es ist ein **Mediation Operating System** – eine strukturierte, prozessgesteuerte Plattform zur Konfliktlösung zwischen zwei Menschen.

Der entscheidende Unterschied zu Open-Ended Chat-Assistenten (ChatGPT, Pi, Claude):

| Aspekt          | Chat-App                              | Der Dritte                                            |
| --------------- | ------------------------------------- | ----------------------------------------------------- |
| **Architektur** | Linearer Dialog, Nutzer stellt Fragen | Strukturierter Prozess mit Phasen (Private → Shared)  |
| **Rollen**      | KI antwortet direkt auf Nutzer-Input  | KI ist Mediator, nicht Gesprächspartner               |
| **Sicherheit**  | Allgemeine Content-Filter             | Zwei-Stufen-Safety (Regex + LLM), Session-Termination |
| **Ethik**       | Keine Rollengebundenheit              | Strikte Mediator-Ethik (Neutralität, Grenzen)         |
| **Protokoll**   | Frei                                  | GFK-Struktur, Barriere-Gate, Exit-Logik               |
| **Ergebnis**    | Text-Antwort                          | GFK-Essenzkarten, Agreements, Next Steps              |

Der Mediator in Der Dritte:

- Hat eine **klare Rollenidentität** (systemisch neutral, nicht therapeutisch)
- Respektiert **Sicherheitsgrenzen** (hört bei eskalierendem Stress auf, bietet Pausen an, verwiest bei Bedarf)
- Folgt einer **expliziten Struktur** (Intense-Intake → Shared Bridge → GFK-Essence)
- Kann sich **weigern** (SAFE_FRAME_REFERRAL schließt unsichere Mediationen)
- Wird **nicht durch Nutzer-Prompts manipuliert** (Prompt-Injection-Hardening auf 21 Sprachen)

**These:** Ein System, das diese vier Merkmale nicht hat, ist ein Chatbot mit Guardrails – nicht ein Mediation OS.

---

## 2. Die Neun-Punkte-Architekturvision

### 2.1 Async-as-Default für mittlere bis hohe Intensität

**Status:** ✅ **Implementiert**

- **Situation-Gate** (`situation-gate.ts`): Bei MEDIUM+ Intensität wird eine hochintensive Dyade nicht sofort in LIVE_SHARED versetzt, sondern in ASYNC_SHARED.
- **Shielded Async Mode**: Die Mediator-Antwort wird generiert, aber erst übermittelt, wenn beide Teilnehmer geantwortet haben. So können hochgeladen Emotionen nicht im Echtzeit-Ping-Pong eskalieren.
- **Live nur für LOW/koordinative Fälle**: Partner-Konflikte landen grundsätzlich nie in LIVE_SHARED.

**Implikation:** Langsamer ist sicherer. Mediation braucht Zeit zum Nachdenken.

---

### 2.2 Drei-Tier-Safety-Triage

**Status:** ✅ **Implementiert**

```
Neue Nachricht
    ↓
[Tier 1] Regex-Muster (unambig)
    ├─ Treffer → sofort Eskalation
    └─ Kein Treffer → weiter
    ↓
[Tier 2] LLM-Classifier (ambig, gpt-4.1-mini)
    ├─ SICHER → weiter
    ├─ DISTRESS → Pause-Offer
    ├─ HUMAN_REFERRAL → Hotline + Webhook
    └─ HOTLINE → Session-Termination
    ↓
[Tier 3] Incident-Counting
    └─ 3+ Incidents in 60 Min → Room.status = terminated_safety
```

**Dateien:** `safety.ts`, `safety-classifier.ts`, `safety-handler.ts`

**Was ist neu daran?** Klassische Systeme haben binäre Sicherheit (ok/not-ok). Der Dritte hat **Abstufungen** und eine **Reaktionsmechanik**: ein distress-Signal sperrt nicht sofort, sondern bietet erst einen kontrollierten Pause-Rahmen an.

---

### 2.3 Anti-Symmetrie-Logik

**Status:** ✅ **Implementiert**

- **ASYMMETRY_PATTERNS** in `intensity-assessment.ts`: Erkennt Power-Imbalancen (z.B. einer dominiert emotional, der andere zieht sich zurück).
- **Auswirkung:** Die Shared-Phase wird asymmetrisch modelliert, nicht als symmetrischer Dialog. Der weniger laute Teilnehmer bekommt bewusst mehr Fokus.
- **Beispiel:** Im Partner-Fall wird nicht einfach „beide sagen etwas, Mediator antwortet", sondern „Person A antwortet → Barriere → Person B antwortet → Barriere → Mediator adressiert beide differenziert".

**Implikation:** Mediation ist nie wirklich „equal airtime". Es braucht bewusste Asymmetrie-Korrektur.

---

### 2.4 Shielded Async

**Status:** ✅ **Implementiert (als Feature innerhalb Async Mode)**

- Differenz zu Async: **Shielded Async hat extra Schutzmaßnahmen**.
- **Feature:** Im Shielded Mode wird das Shared Room von der Mediator-Antwort freigegebenen Emotionen gefiltert (nur strukturierte Essence, kein Rohmaterial der anderen Seite).
- **Nutzfall:** Hochintensive Fall, wo asynchrone Responses allein nicht reichen – auch der Shared Room braucht Zusatzschutz.

---

### 2.5 Deep-Process-Hold

**Status:** ✅ **Implementiert**

- `deep_process_active` Flag in `IntensityAssessment`: Sobald der Mediator erkennt, dass das zugrunde liegende Thema komplex ist (z.B. wiederholtes Trauma, chronische Machtdynamik), wird in der Private Phase länger gehalten.
- **PRIVATE_INTAKE → PRIVATE_CLARIFY → PRIVATE_PREPARE_SHARED**: Drei Schichten Intake, nicht eine.
- **Trigger:** Signals wie `trust_break`, `power_asymmetry`, `value_conflict` in der Conflict-Klassifikation setzen `deep_process_active = true`.
- **Effekt:** Der User sieht nicht sofort einen Button „Jetzt zu Shared Phase", sondern eine längere Private Phase mit mehreren Zwischen-Checks.

**Dateien:** `stage-routing.ts`, `intensity-assessment.ts`

---

### 2.6 GFK-Essenzkarten (5 Typen)

**Status:** ✅ **Implementiert**

Die `essence_cards` Tabelle speichert strukturierte Gewalt-Freie-Kommunikation in 5 Archetypen:

1. **Gefühle/Bedürfnisse** (`gfk_private`): Private Phase, je Teilnehmer einzeln
2. **Beobachtungen** (`summary`): Beide sehen dasselbe (was ist objektiv geschehen)
3. **Brennende Themen** (`hot_topics`): Wo liegen die emotionalen Knoten?
4. **Agreements** (`agreements`): Was haben beide zugegeben / unterschrieben?
5. **Brücke** (`bridge`): Konkreter nächster Schritt

**Besonderheit:** Jede Essence wird **automatisch in die jeweilige Sprache des Nutzers übersetzt**. Ein französischer User sieht die Essence auf Französisch, auch wenn die Mediation auf Englisch lief.

**Dateien:** `essence-generator.ts`, `buildGfkEssencePrompt()`

---

### 2.7 Drei-Stufen-Raummodell

**Status:** ✅ **Implementiert**

```
Room Lifecycle:
  waiting → private_phase (private_a erstellt)
          → private_phase (private_b beitritt via Code)
          → ready_phase (beide markieren sich bereit)
          → shared_active (gemeinsamer Raum, Mediator moderiert)
```

**Wichtig:** Diese drei Räume sind **strikt getrennt**:

- Person A sieht NICHT die privaten Nachrichten von Person B (RLS-Schutz)
- Person B sieht NICHT die privaten Nachrichten von Person A
- Shared Room zeigt **strukturierte Mediator-Responses**, nicht Rohmaterial der anderen Person

**Funktion:** Ermöglicht **psychologische Sicherheit**. Bevor man mit dem Anderen spricht, kann man im privaten Raum "warm up" und Gedanken ordnen.

---

### 2.8 Bilinguale Mediation

**Status:** ✅ **Implementiert**

- **21 Sprachen** Haupt-UI: de, en, es, fr, it, ru, pt, tr, ar, he, hi, bn, ja, ko, zh, id, fa, ur, nl, da, pl, uk
- **Automatische Mediation in zwei Sprachen**: Wenn Person A auf Deutsch spricht und Person B auf Türkisch, antwortet der Mediator in Deutsch zu A und auf Türkisch zu B. **Kein manuelles Switching nötig.**
- **Essence-Übersetzung**: Alle GFK-Karten werden bei Bedarf als „bilingual view" angeboten.
- **Technical:** LLM wird aufgefordert, die Mediator-Antwort in beide Sprachen zu geben; dann wird die richtige Version an jeden Teilnehmer ausgeliefert.

**Implikation:** "Sprachbarriere" ist kein Grund mehr, Paare nicht zu helfen.

---

### 2.9 Session Memory R6

**Status:** ✅ **Implementiert (A/B-getestet)**

- `UserMemoryRow` + `DyadMemoryRow` Tabellen: speichern langfristige Erkenntnisse über einen Nutzer und über die Dyade.
- **Typen**: `conflict_pattern`, `emotional_signature`, `communication_style`, `growth_moment`, `safety_profile` (User), `recurring_topic`, `interaction_pattern`, `breakthrough`, `shared_need` (Dyad)
- **Feature-Flag (`memory_ab_group`)**: 50/50 Split zwischen Kontroll- und Treatment-Gruppe. Treatment-Nutzer bekommen Gedächtnis-kontextualisierte Mediationen, Kontroll-Nutzer nicht.
- **Dateien:** `memory-loader.ts`, `memory-writer.ts`, Memory-Builder in der Essence-Generator
- **Auswirkung:** Über Sessions hinweg lernt das System, was dieses spezifische Paar braucht.

---

## 3. Differenzierung

### Der Dritte vs. Paartherapie-Apps (z.B. Lasting, Relish)

| Kriterium         | Lasting/Relish               | Der Dritte                          |
| ----------------- | ---------------------------- | ----------------------------------- |
| **Modell**        | Homework-/Übungsapps         | Echtzeit-Mediation                  |
| **Inhalt**        | Vordefinierte Workbooks      | Dynamische Mediator-Responses       |
| **Kosten**        | $10–20/Monat Abo             | Token-basiert (flexible Skalierung) |
| **Fremdsprachen** | Englisch, teilweise Span.    | 21 Sprachen + bilingual             |
| **KI**            | Chatbot mit Therapie-Framing | Mediator mit ethischen Grenzen      |
| **Sicherheit**    | Standard Content-Filter      | 2-Tier Safety + Session-Termination |

**Warum Der Dritte anders ist:** Therapie-Apps geben Hausaufgaben. Der Dritte **moderiert einen echten Dialog**, ohne zu therapieren.

---

### Der Dritte vs. KI-Chatbots (ChatGPT, Pi)

| Kriterium          | ChatGPT/Pi                   | Der Dritte                         |
| ------------------ | ---------------------------- | ---------------------------------- |
| **Rollen-Bindung** | Keine; Nutzer definiert      | Strikte Mediator-Rolle             |
| **Prozess**        | Linear (Frage → Antwort)     | Strukturiert (3 Phasen)            |
| **Mehrpersonen**   | Nicht vorgesehen             | Designed für 2 Personen            |
| **Sicherheit**     | General-Purpose Filter       | Mediation-spezifisch               |
| **Grenzen**        | Soft (kann abgelehnt werden) | Hard (Session-Termination möglich) |
| **Outcome**        | Text                         | GFK-Essence + Agreements           |

**Warum Der Dritte anders ist:** Die KI muss **nein sagen können**, nicht nur höflich ausweichen.

---

### Der Dritte vs. Klassische Mediation

| Kriterium          | Face-to-Face Mediator       | Der Dritte                         |
| ------------------ | --------------------------- | ---------------------------------- |
| **Kosten**         | €150–400/Stunde             | €0,50–5/Session (Token)            |
| **Erreichbarkeit** | Terminplanung nötig         | Immer verfügbar, asynchron         |
| **Neutralität**    | Menschliche Vorurteile      | Systemisch neutral (per Prompt)    |
| **Skalierung**     | Pro Fall 1 Mediator         | AI massiv skalierbar               |
| **Feedback-Loop**  | Fallbasiert; Lernen langsam | Datengesteuert; schnelle Iteration |

**Warum Der Dritte komplementär ist:** Nicht als Ersatz, sondern als **Vor-Filter**. Der Dritte bringt ein Paar auf den Stand, wo klassische Mediation viel effizienter wird.

---

## 4. Target Persona

### Primär: Paare unter hohem Stress

- **Demografie**: 25–55 Jahre, digital-affin
- **Konflikt-Typ**: Partner (romance), teilweise Familie oder Kohabitation
- **Barrier**: Zu-Begegnung ist emotional zu heißl, klassische Mediation zu teuer
- **Need**: „Wir müssen miteinander reden, aber nicht so direkt / nicht ohne Struktur"

### Sekundär: Arbeitsteams & Freunde

- **Work Conflicts**: Zwei Kollegen in unverhältnismäßiger Spannung
- **Friends**: Freundschaftsbruch, unausgesprochenes Ressentiment
- **Family**: Geschwister-Konflikte, Eltern-Adult-Child Spannungen

**Gemeinsame Merkmale:**

- Beide Seiten wollen die Beziehung **retten oder klären**
- Keine unmittelbare physische/psychische Gefahr
- Mindestens eine Seite hat **Initiative ergriffen** (die App-Nutzung vorgeschlagen)

**Nicht die Zielgruppe:**

- Akute Häusliche Gewalt → Referral zu Hotline
- Therapeutisches Trauma ohne Beziehungs-Grund → SAFE_FRAME_REFERRAL
- Personen, die nur spionieren wollen („Wie antwortet mein Partner?") → Nicht-Zielgruppe per Design

---

## 5. Geschäftsmodell

### RevenueCat-Integration

Der Dritte nutzt **RevenueCat** für IAP (In-App Purchases) auf iOS/Android und eine parallele **Supabase-Token-Wallet** für Web + Fallback.

### Token-Tier-Modell

```
VERBRAUCH (Pro Nachricht):
  Low Intensity (~50 Token):   1 Message Credit
  Medium Intensity (~150 Token): 2–3 Message Credits
  High Intensity (~400+ Token): 4–8 Message Credits

PRODUKTE:

1. Messages Starter  (30 Credits)      = ca. 15–30 Nachrichten      → €2.99
2. Messages Standard (150 Credits)     = ca. 50–100 Nachrichten     → €9.99
3. Messages Intensiv (500 Credits)     = ca. 200–500 Nachrichten    → €24.99

4. Subscription Basis (150 Credits/Mo) = Renewal monatlich          → €4.99/Mo
5. Subscription Premium (Unlimited)    = Full Access                → €9.99/Mo
```

### Monetarisierung-Logik

- **Free Tier**: 5 Starter Messages (onboarding)
- **Freemium → Paywall**: Sobald Nutzer sein Starterbudget aufgebraucht hat, zeigt die App einen motivierenden Paywall
- **Retention**: Subscriber bekommen täglich kleine Benachrichtigungen (z.B. „Ihr Abo lädt neu! 150 Credits warten")
- **Upsell**: Im Shared Room wird ein hochintensiver Fall erkannt → „Upgrade zu Premium für unlimitierte Antworten"

### Wichtige Dateien

- `src/lib/purchases.ts`: RevenueCat-Wrapper
- `src/screens/PaywallScreen.tsx`: UI für Checkout
- `src/lib/wallet.ts`: Token-Buchhaltung in Supabase (Fallback, Web)

---

## 6. Realistischer 6-Monats-Roadmap

### **Monat 1–2: Strukturelle Dokumentation + Prompt-Registry**

**Ziel:** Schaffung der Grundlagen für skalierbare Prompt-Verwaltung.

| Woche | Task                                                | Owner   | Status     |
| ----- | --------------------------------------------------- | ------- | ---------- |
| 1–2   | CI-Check für i18n-Vollständigkeit                   | Backend | 📋 Geplant |
| 1–2   | Forbidden-Output-Patterns in Config-Datei auslagern | Backend | 📋 Geplant |
| 2–3   | Prompt-Komposition dokumentieren (Mermaid + Text)   | Docs    | 📋 Geplant |
| 3     | Prompt-Changelog einführen (`PROMPT_CHANGELOG.md`)  | Backend | 📋 Geplant |
| 4–5   | Prompt-Registry in Supabase (Tabelle + Migration)   | Backend | 📋 Geplant |
| 5–6   | Edge Function refactored für DB-Prompts             | Backend | 📋 Geplant |

**Deliverables:**

- `PROMPT_CHANGELOG.md` (committed to repo)
- `docs/prompt-architecture.md` (mit Mermaid-Flows)
- `prompt_registry` Tabelle + Migrations-Script
- Unit-Tests für Forbidden-Patterns

---

### **Monat 3–4: i18n Infrastruktur-Hardening**

**Ziel:** Übersetzungs-Qualität verankern, TMS adoptieren, Namespace-Split durchführen.

| Woche | Task                                             | Owner    | Status     |
| ----- | ------------------------------------------------ | -------- | ---------- |
| 1–2   | TMS-Evaluation (Crowdin vs. Lokalise vs. Phrase) | Product  | 📋 Geplant |
| 2–4   | TMS-Integration (JSON ↔ TMS Sync)                | Frontend | 📋 Geplant |
| 3–4   | Namespace-Split (`auth.json`, `chat.json` etc.)  | Frontend | 📋 Geplant |
| 4–5   | Token-Budget-Monitoring Dashboard                | Backend  | 📋 Geplant |
| 5–6   | Pluralisierung-Audit + CI-Check                  | Frontend | 📋 Geplant |

**Deliverables:**

- TMS-Konto live, Repo synchronisiert
- i18n Namespaces refactored
- PostHog/Grafana Dashboard für Token-Verbrauch
- Pluralisierung CI-Check grün für alle 21 Sprachen

---

### **Monat 5–6: Qualitätssicherung & Eval-Framework**

**Ziel:** Automatisierte Prompt-Evaluation, Translation-QA, Injection-Hardening.

| Woche | Task                                                     | Owner    | Status     |
| ----- | -------------------------------------------------------- | -------- | ---------- |
| 1–2   | Übersetzungs-Audit (welche Sprachen sind Human-Quality?) | Ops      | 📋 Geplant |
| 2–3   | Automatisiertes Prompt-Eval-Framework (50 Testszenarien) | Backend  | 📋 Geplant |
| 3–4   | Prompt-Injection Red-Teaming (besonders RTL-Sprachen)    | Security | 📋 Geplant |
| 4–5   | A/B-Infrastruktur für Prompt-Tests (PostHog Integration) | Backend  | 📋 Geplant |
| 5–6   | RTL Visual-Regression Tests (ar, he, fa, ur)             | Frontend | 📋 Geplant |

**Deliverables:**

- `scripts/prompt-eval/` mit CLI-Runner
- Translation-Quality-Report (welche Sprachen upgraden, welche OK)
- Red-Team Report + Fixes in Forbidden-Patterns
- A/B-Test-Dashboard konfiguriert
- RTL-Regression-Baseline in Maestro/Detox

---

### **Beyond (Monat 7+): ML & Group Mediation**

| Epics                               | Timing  | Status     |
| ----------------------------------- | ------- | ---------- |
| **ML Conflict-Classification**      | Q3 2026 | 📋 Geplant |
| **Group Mediation (3+ Personen)**   | Q4 2026 | 📋 Geplant |
| **Therapist Handoff Protocol**      | Q4 2026 | 📋 Geplant |
| **Memory Cross-Session Simulation** | Q2 2027 | 📋 Geplant |

---

## 7. Implementierungsstatus-Übersicht

| Feature                        | Modul                                  | Status           | Evidenz                                                          |
| ------------------------------ | -------------------------------------- | ---------------- | ---------------------------------------------------------------- |
| **Async-as-Default**           | `situation-gate.ts`                    | ✅ Implementiert | Medium+ → ASYNC_SHARED by default                                |
| **3-Tier Safety**              | `safety.ts`, `safety-classifier.ts`    | ✅ Implementiert | Regex + LLM + Incident-Counting                                  |
| **Anti-Symmetry Logic**        | `intensity-assessment.ts`              | ✅ Implementiert | ASYMMETRY_PATTERNS, Dyad-modeling                                |
| **Shielded Async**             | `shared-barrier.ts`                    | ✅ Implementiert | Extra Filtering in High-Intensity Async                          |
| **Deep Process Hold**          | `stage-routing.ts`                     | ✅ Implementiert | 3-Layer Private Phase (`_intake` → `_clarify` → `_prepare`)      |
| **GFK Essence Cards**          | `essence-generator.ts`                 | ✅ Implementiert | 5 Archetype Kinds + Bilingual Output                             |
| **3-Level Room Model**         | Room State Machine                     | ✅ Implementiert | `waiting` → `private_phase` → `ready_phase` → `shared_active`    |
| **Bilingual Mediation**        | `context-builder.ts`, LLM Prompts      | ✅ Implementiert | Dual-Language Mediator Responses                                 |
| **Session Memory R6**          | `memory-loader.ts`, `memory-writer.ts` | ✅ Implementiert | UserMemoryRow + DyadMemoryRow + A/B-Test                         |
| **CI-Check (i18n)**            | `scripts/check-i18n-completeness.cjs`  | 🔧 In Arbeit     | Script vorhanden, aber nicht im CI                               |
| **Forbidden-Patterns Config**  | `llm.ts`                               | 📋 Geplant       | Patterns aktuell hardcoded, Auslagerung nötig                    |
| **Prompt-Registry (DB)**       | `prompt_registry` Table                | 📋 Geplant       | Design vorhanden, Implementation ausstehend                      |
| **TMS Integration**            | i18n/locales                           | 📋 Geplant       | JSON-Files nur local, keine TMS verbunden                        |
| **Namespace-Split**            | `src/i18n/`                            | 📋 Geplant       | Aktuell single JSON pro Sprache                                  |
| **A/B-Prompt-Testing**         | PostHog Feature Flags                  | 📋 Geplant       | Feature-Flag-Infrastruktur vorhanden, Prompt-Testing nicht aktiv |
| **Eval-Framework**             | `scripts/prompt-eval/`                 | 📋 Geplant       | Skeleton existiert, Test-Szenarien nicht definiert               |
| **Language-Specific Prompts**  | Prompt Registry                        | 📋 Geplant       | Aktuell nur DE/EN Binary-Switch                                  |
| **Prompt Injection Hardening** | System Prompts + Regex                 | 📋 Geplant       | Nur DE hardened, andere Sprachen fehlerhaft                      |
| **RTL Visual Regression**      | Maestro/Detox                          | 📋 Geplant       | Manual QA vorhanden, Automation fehlend                          |

---

## 8. Architektur-Highlights

### Kernel-Loop: Mediation Request

```
User Message (Private oder Shared)
    ↓
[Middleware] Rate-Limit, Auth-Check
    ↓
[Safety] 2-Tier Detection
    ├─ Hit → Escalation oder Termination
    └─ Pass → Continue
    ↓
[Routing] Phase + Intensity + Transition Mode
    ↓
[Context Builder] LLM-Context (History, Memory, Essence)
    ↓
[Mediation Flow] Private vs. Shared Logic
    ├─ PRIVATE_INTAKE → Context + Prompt
    ├─ SHARED_BRIDGE → Barrier-Gate + ACK + Full-Response
    └─ Essence → GFK Card Generation
    ↓
[LLM Call] OpenAI-Compatible API
    ├─ Retry on 5xx/Timeout
    └─ 30s Timeout Wall
    ↓
[Output Validation]
    ├─ Forbidden-Pattern Check (Regex)
    ├─ Length/Token Limits
    └─ Language-Correctness
    ↓
[Persistence]
    ├─ Store Message (thread_messages)
    ├─ Update Room State
    ├─ Write Memory (if Treatment Group)
    └─ Send Real-Time Notification
    ↓
HTTP Response → Client
```

**Kritische Dateien:**

- `middleware.ts`: Authentifizierung, Rate-Limit
- `safety.ts` + `safety-classifier.ts`: Threat-Detection
- `routing.ts` + `stage-routing.ts`: Modus-Entscheidung
- `context-builder.ts`: LLM-Kontext
- `llm.ts`: LLM-Call + Validierung
- `essence-generator.ts`: GFK-Karten

---

### Edge Cases & Design-Entscheidungen

#### Fall 1: Asymmetrische Intensität

**Szenario:** Person A ist high-arousal, Person B ist withdrawn.
**Lösung:** `intensity-assessment` erkennt ASYMMETRY_PATTERNS → `stage-routing` setzt Special-Overlay: Fragen zuerst an B, dann zu A. Balancierung.

#### Fall 2: Safety-Grenzfall

**Szenario:** Eine Person erwähnt „Ich denke über Selbstmord nach" in einem Low-Intensity Fall.
**Lösung:** LLM-Classifier klassifiziert als HOTLINE_REFERRAL → Room.status = terminated_safety → User sieht Notfall-Hotline-Link → Session ist zu.

#### Fall 3: Mehrsprachige Essenz

**Szenario:** Person A spricht Deutsch, Person B spricht Englisch. Die GFK-Essence wird generiert auf Englisch.
**Lösung:** `essence-generator` wird angefordert, die Essence in beide Sprachen zu übersetzen → Person A sieht Deutsche Version, Person B englische.

#### Fall 4: Memory-Kontextualisierung

**Szenario:** Dieses Paar hatte 3 Monate her einen Mediations-Fall. Sie öffnen einen neuen Fall.
**Lösung:** `memory-loader` holt UserMemories + DyadMemories aus vorigen Sessions → werden in `context-builder` eingebettet → LLM sieht: „Diese beiden haben auch schon über Vertrauen gekämpft" → gezielter Mediator-Style.

---

## 9. Betriebliche Reifegrad-Markierungen

| Dimension                     | Aktueller Stand                   | Reifeziel (12 Mo.)                                    |
| ----------------------------- | --------------------------------- | ----------------------------------------------------- |
| **Prompt-Verwaltung**         | Code-basiert, hardcoded           | Registry + A/B-Testing + Eval-Framework               |
| **i18n-Qualität**             | 21 Sprachen, teilweise maschinell | Kernsprachen professional reviewed, TMS integrated    |
| **Safety-Monitoring**         | Sentry + Manual Alerts            | Automated Incident-Routing + Real-Time Dashboard      |
| **Performance-Observability** | PostHog Events                    | Token-Budget-Tracking + Latency-SLO                   |
| **Testing**                   | Unit + E2E (Maestro)              | Unit + E2E + Prompt-Eval + Red-Team                   |
| **Documentation**             | README + Architecture-Docs        | Vision + Runbooks + Prompt-Registry + Design-Patterns |

---

## 10. Leitprinzipien

1. **Sicherheit ist Feature-Gate**: Keine neue Intensität-Level, Sprache oder Beziehungs-Typ ohne Safety-Hardening.
2. **Prozess vor Konversation**: Struktur gibt Sicherheit. Offene Chats sind einfacher, aber weniger wirksam.
3. **Asymmetrie-Bewusstsein**: Mediation ist keine symmetrische Technik. Immer erkennen, wer leiser ist.
4. **Grenzen sind ethisch**: Der Mediator sagt nein zu Fällen, die außerhalb des Mandats liegen (z.B. Gewalt, unbehandeltes Trauma).
5. **Mehrsprachigkeit von Anfang**: Nicht „Englisch mit optionalem Deutsch", sondern „21 Sprachen ab Kern-Design".
6. **Datengesteuerte Iteration**: Jeden Prompt-Change mit Eval-Framework validieren; Feedback-Loops kurz halten.

---

**Nächste Schritte:** Siehe Kapitel 6 (Roadmap). Phase 1 startet mit CI-Check und Prompt-Architecture-Dokumentation.
