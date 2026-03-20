# Codex-Audit: i18n-Vollstaendigkeitspruefung

Repo: `der_dritte`  
Stand: 2026-03-20

## 0. Kurzfazit

Die i18n-Basis ist vorhanden, aber die Umsetzung ist nicht ganzheitlich konsistent.

- Backend-Prompts sind im Kern zweisprachig aufgesetzt: explizit `de` und `en`, fuer `es/fr/it/ru` meist englische Instruktionsprompts mit Zielsprachenvorgabe.
- Safety- und Distress-Erkennung sind fuer alle 6 Sprachen brauchbar abgesichert, die meisten Routing- und Klassifikations-Regexe aber nicht.
- Frontend-Locales sind fast vollstaendig, aber 4-5 Keys fehlen in allen Nicht-DE-Locales, mehrere UI-Texte fallen per `defaultValue` oder Fallback auf Deutsch zurueck.
- Die gravierendste FE/BE-Inkonsistenz: die gespeicherte Sprache wird beim App-Start nicht wieder auf `i18n` angewandt, waehrend das Profil gleichzeitig mit der aktuellen Device-/Default-Sprache ueberschrieben werden kann.
- Bilinguale Shared-Flows haben einen echten Sprachzuordnungsfehler bei GFK-Essenz-Scaffold und `after_shared`-Essenzgenerierung.

## 1. Inventar

### 1.1 Backend - Prompt-Dateien

| Datei                                               | Funktion(en) mit Sprachwahl                                                                                                                                                              | Sprachen                                                                                                                                                                       | Fallback                                                                                                         |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `supabase/functions/mediate/prompts/private.ts`     | `buildPrivateIntakePrompt`, `buildPrivatePrepareSharedPrompt`, `buildStructureSurfacingOverlay`, `buildTransferPreviewPrompt`, `buildPrivateBootstrapGreeting`, `buildTranslationPrompt` | Meist DE + EN Instruktionsvarianten; `buildPrivateBootstrapGreeting` explizit DE/EN/ES/FR/IT/RU; `buildTranslationPrompt` EN-only Instruktion mit beliebigem Ziel `targetLang` | Nicht-DE -> EN bei allen `isGermanLanguage(...)`-Switches; `buildPrivateBootstrapGreeting` faellt auf DE zurueck |
| `supabase/functions/mediate/prompts/shared.ts`      | `buildAsyncSharedHeader`, `getAsyncOverlay`, `buildSharedBridgePrompt`, `buildDeescalateRewritePrompt`, `buildBilingualSharedBridgePrompt`, `buildBilingualDeescalatePrompt`             | Shared/Deeskalation: DE + EN Instruktionsvarianten; bilinguale Prompts EN-only mit Zielsprachenkontext                                                                         | Nicht-DE -> EN                                                                                                   |
| `supabase/functions/mediate/prompts/essence.ts`     | `buildEssenceExtractionPrompt`, `buildSharedEssenceExtractionPrompt`, `buildPostConflictSummaryPrompt`, `essenceInputLabel`, `essenceHint`, `buildGfkEssencePrompt`                      | Legacy-/Shared-/Summary-Prompts DE + EN; `buildGfkEssencePrompt` EN-only                                                                                                       | Nicht-DE -> EN; GFK-Prompt hat keine DE-Variante                                                                 |
| `supabase/functions/mediate/prompts/referral.ts`    | `buildSafeFrameReferralPrompt`                                                                                                                                                           | DE + EN Instruktionsvarianten                                                                                                                                                  | Nicht-DE -> EN; Empfehlungstexte nur DE vs generisches EN                                                        |
| `supabase/functions/mediate/prompts/shared-exit.ts` | `buildPausePrompt`, `buildSharedReferralPrompt`                                                                                                                                          | DE + EN Instruktionsvarianten                                                                                                                                                  | Nicht-DE -> EN                                                                                                   |
| `supabase/functions/mediate/prompts/diagnostic.ts`  | `buildDiagnosticOutcomePrompt`                                                                                                                                                           | DE + EN Instruktionsvarianten                                                                                                                                                  | Nicht-DE -> EN                                                                                                   |

### 1.2 Backend - Regex-Pattern-Arrays

| Datei               | Array-Name                     | Zweck                                        | DE  | EN  | ES   | FR        | IT        | RU   |
| ------------------- | ------------------------------ | -------------------------------------------- | --- | --- | ---- | --------- | --------- | ---- |
| `safety.ts`         | `SAFETY_PATTERNS`              | Akute Selbst-/Fremdgefaehrdung               | ja  | ja  | ja   | ja        | ja        | ja   |
| `safety.ts`         | `DISTRESS_PATTERNS`            | Starke Belastung ohne akute Gewaltmarker     | ja  | ja  | ja   | ja        | ja        | ja   |
| `safety.ts`         | `HIGH_RISK_PATTERNS`           | Hochrisiko fuer sicheren menschlichen Rahmen | ja  | ja  | nein | nein      | nein      | nein |
| `safety.ts`         | `ESCALATION_PATTERNS`          | Eskalierende Formulierungen                  | ja  | ja  | ja   | ja        | ja        | ja   |
| `stage-routing.ts`  | `SELF_CLARIFICATION_PATTERNS`  | Explizite Selbstklaerung                     | ja  | ja  | ja   | ja        | nein      | nein |
| `stage-routing.ts`  | `clarityPatterns`              | Readiness-Nudge: Klarheit/Eigentuemerschaft  | ja  | ja  | ja   | nein      | nein      | ja   |
| `stage-routing.ts`  | `escalationPatterns`           | Readiness-Nudge: Eskalationsblocker          | ja  | ja  | nein | nein      | nein      | ja   |
| `stage-routing.ts`  | `hesitationPatterns`           | Readiness-Nudge: Scham/Angst/Ambivalenz      | ja  | ja  | ja   | ja        | ja        | ja   |
| `stage-routing.ts`  | `DEEP_PROCESS_PATTERNS`        | Verrat/Scham/Intimitaet/Trennung/Ambivalenz  | ja  | ja  | ja   | ja        | ja        | ja   |
| `stage-routing.ts`  | `DEEP_HOLD_TOPICS`             | Themen, die Distillation ausbremsen          | ja  | ja  | ja   | ja        | ja        | ja   |
| `situation-gate.ts` | `ASYMMETRY_PATTERNS`           | Machtgefaelle, Kontrolle, Isolation etc.     | ja  | ja  | nein | teilweise | teilweise | nein |
| `situation-gate.ts` | `COORDINATION_PATTERNS`        | Koordination/Ablauf                          | ja  | ja  | nein | nein      | nein      | nein |
| `situation-gate.ts` | `EXPECTATION_GAP_PATTERNS`     | Unerwartete/unausgesprochene Erwartungen     | ja  | ja  | nein | nein      | nein      | nein |
| `situation-gate.ts` | `TRUST_BREAK_PATTERNS`         | Vertrauensbruch/Taeuschung                   | ja  | ja  | nein | nein      | nein      | nein |
| `situation-gate.ts` | `VALUE_CONFLICT_PATTERNS`      | Werte-/Prioritaetskonflikt                   | ja  | ja  | nein | nein      | nein      | nein |
| `situation-gate.ts` | `LIFE_DESIGN_PATTERNS`         | Lebensentwurf/Zukunft/Kinder                 | ja  | ja  | nein | nein      | nein      | nein |
| `situation-gate.ts` | `RESOURCE_CONSTRAINT_PATTERNS` | Zeit/Geld/Unterstuetzung                     | ja  | ja  | nein | nein      | nein      | nein |

### 1.3 Frontend - UI-Texte

Vollstaendige 298-Key-Inventur: `docs/audits/i18n-key-inventory-2026-03-20.md`

Locale-Delta gegen `de`:

| Sprache | Fehlende Keys                                                                                                           |
| ------- | ----------------------------------------------------------------------------------------------------------------------- |
| `de`    | -                                                                                                                       |
| `en`    | `chat.privateInputLabel`, `chat.transparencyHint`, `home.roomCardHint`, `safety.needHelp`                               |
| `es`    | `chat.privateInputLabel`, `chat.transparencyHint`, `gfkEssence.safeFrameReason`, `home.roomCardHint`, `safety.needHelp` |
| `fr`    | `chat.privateInputLabel`, `chat.transparencyHint`, `gfkEssence.safeFrameReason`, `home.roomCardHint`, `safety.needHelp` |
| `it`    | `chat.privateInputLabel`, `chat.transparencyHint`, `gfkEssence.safeFrameReason`, `home.roomCardHint`, `safety.needHelp` |
| `ru`    | `chat.privateInputLabel`, `chat.transparencyHint`, `gfkEssence.safeFrameReason`, `home.roomCardHint`, `safety.needHelp` |

### 1.4 Backend - Supabase-Responses direkt an User

| Datei                                          | Stelle                                                                          | Sprachabdeckung                        | Bewertung          |
| ---------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------- | ------------------ |
| `supabase/functions/mediate/prompts/shared.ts` | `ERROR_MESSAGES`                                                                | DE/EN/ES/FR/IT/RU                      | PASS               |
| `supabase/functions/mediate/middleware.ts`     | `getRateLimitMessage()`                                                         | DE/EN/ES/FR/IT/RU                      | PASS               |
| `supabase/functions/mediate/safety.ts`         | `getSafetyResponse()`, `getHighRiskReferralResponse()`, `getDistressResponse()` | DE/EN/ES/FR/IT/RU                      | PASS               |
| `supabase/functions/mediate/middleware.ts`     | Shared-room-not-active `mediator_message`                                       | Nur DE vs EN                           | FAIL               |
| `supabase/functions/mediate/routing.ts`        | Shared-room-not-active `mediatorMessage`                                        | Nur DE vs EN                           | FAIL               |
| `supabase/functions/mediate/actions.ts`        | Bootstrap-/Translate-Responses                                                  | Usertext kommt aus Prompt-/LLM-Schicht | PASS_MIT_ANMERKUNG |

## 2. Pruefmatrix - Backend-Prompts

| Funktion                                                                                               | P1 DE                    | P2 EN | P3 Fallback           | P4 Aequivalenz                                                                  | P5 Ton | Status             |
| ------------------------------------------------------------------------------------------------------ | ------------------------ | ----- | --------------------- | ------------------------------------------------------------------------------- | ------ | ------------------ |
| `buildPrivateIntakePrompt`                                                                             | PASS                     | PASS  | PASS (`non-de -> en`) | PASS                                                                            | PASS   | PASS               |
| `buildPrivatePrepareSharedPrompt`                                                                      | PASS                     | PASS  | PASS                  | PASS_MIT_ANMERKUNG: DE-Readiness-Hinweis validiert die Essenz expliziter als EN | PASS   | PASS_MIT_ANMERKUNG |
| `buildStructureSurfacingOverlay`                                                                       | PASS                     | PASS  | PASS                  | PASS                                                                            | PASS   | PASS               |
| `buildTransferPreviewPrompt`                                                                           | PASS                     | PASS  | PASS                  | PASS                                                                            | PASS   | PASS               |
| `buildTranslationPrompt`                                                                               | FAIL: keine DE-Variante  | PASS  | PASS                  | PASS_MIT_ANMERKUNG                                                              | PASS   | FAIL               |
| `buildPrivateBootstrapGreeting`                                                                        | PASS                     | PASS  | PASS                  | PASS                                                                            | PASS   | PASS               |
| `buildSharedBridgePrompt`                                                                              | PASS                     | PASS  | PASS                  | PASS                                                                            | PASS   | PASS               |
| `buildDeescalateRewritePrompt`                                                                         | PASS                     | PASS  | PASS                  | PASS                                                                            | PASS   | PASS               |
| `buildBilingualSharedBridgePrompt`                                                                     | FAIL: nur EN-Instruktion | PASS  | PASS                  | PASS_MIT_ANMERKUNG                                                              | PASS   | FAIL               |
| `buildBilingualDeescalatePrompt`                                                                       | FAIL: nur EN-Instruktion | PASS  | PASS                  | PASS_MIT_ANMERKUNG                                                              | PASS   | FAIL               |
| `buildEssenceExtractionPrompt`, `buildSharedEssenceExtractionPrompt`, `buildPostConflictSummaryPrompt` | PASS                     | PASS  | PASS                  | PASS                                                                            | PASS   | PASS               |
| `buildGfkEssencePrompt`                                                                                | FAIL: nur EN-Instruktion | PASS  | PASS                  | PASS_MIT_ANMERKUNG                                                              | PASS   | FAIL               |
| `buildSafeFrameReferralPrompt`                                                                         | PASS                     | PASS  | PASS                  | PASS_MIT_ANMERKUNG: Regionsempfehlungen nur DE vs generisches EN                | PASS   | PASS_MIT_ANMERKUNG |
| `buildPausePrompt`, `buildSharedReferralPrompt`                                                        | PASS                     | PASS  | PASS                  | PASS                                                                            | PASS   | PASS               |
| `buildDiagnosticOutcomePrompt`                                                                         | PASS                     | PASS  | PASS                  | PASS                                                                            | PASS   | PASS               |

Beobachtung:

- Die Prompt-Schicht ist nicht 6-sprachig, sondern primar 2-sprachig (DE/EN) plus Zielsprachenvorgaben.
- Fuer das Auditziel "DE + EN vollstaendig, ES/FR/IT/RU mindestens als Fallback abgesichert" ist das fuer viele Builder ausreichend.
- Die englisch-only Builder (`buildTranslationPrompt`, `buildGfkEssencePrompt`, bilinguale Shared-Prompts) bleiben aber formell FAIL bei P1.

## 3. Pruefmatrix - Regex-Patterns

| Array                            | R1 DE+EN | R2 ES/FR/IT/RU | R3 Qualitaet                                                                                            | R4 Konsistenz | Status |
| -------------------------------- | -------- | -------------- | ------------------------------------------------------------------------------------------------------- | ------------- | ------ |
| `SAFETY_PATTERNS`                | PASS     | PASS           | PASS                                                                                                    | PASS          | PASS   |
| `DISTRESS_PATTERNS`              | PASS     | PASS           | PASS                                                                                                    | PASS          | PASS   |
| `HIGH_RISK_PATTERNS`             | PASS     | FAIL           | PASS_MIT_ANMERKUNG                                                                                      | FAIL          | FAIL   |
| `ESCALATION_PATTERNS`            | PASS     | PASS           | PASS                                                                                                    | PASS          | PASS   |
| `SELF_CLARIFICATION_PATTERNS`    | PASS     | FAIL           | PASS_MIT_ANMERKUNG                                                                                      | FAIL          | FAIL   |
| `clarityPatterns`                | PASS     | FAIL           | FAIL: russische `\b`-Patterns matchen nicht                                                             | FAIL          | FAIL   |
| `escalationPatterns` (Readiness) | PASS     | FAIL           | FAIL: `\bненавижу\b` matcht nicht                                                                       | FAIL          | FAIL   |
| `hesitationPatterns`             | PASS     | PASS           | FAIL: `\bя не знаю\b`, `\bмне страшно\b` matchen nicht                                                  | FAIL          | FAIL   |
| `DEEP_PROCESS_PATTERNS`          | PASS     | PASS           | FAIL: z.B. `traicion` ohne Akzent verpasst `traición`; `\btromp[eé]\b` scheitert an Unicode-Wortgrenzen | FAIL          | FAIL   |
| `DEEP_HOLD_TOPICS`               | PASS     | PASS           | FAIL: z.B. `traicion` matcht nicht `traición`; Unicode-Wortgrenzen heikel                               | FAIL          | FAIL   |
| `ASYMMETRY_PATTERNS`             | PASS     | FAIL           | FAIL: Kategorien `isolation`, `digital_control`, `subtle_threats` fast nur DE/EN                        | FAIL          | FAIL   |
| `COORDINATION_PATTERNS`          | PASS     | FAIL           | PASS                                                                                                    | FAIL          | FAIL   |
| `EXPECTATION_GAP_PATTERNS`       | PASS     | FAIL           | PASS                                                                                                    | FAIL          | FAIL   |
| `TRUST_BREAK_PATTERNS`           | PASS     | FAIL           | PASS                                                                                                    | FAIL          | FAIL   |
| `VALUE_CONFLICT_PATTERNS`        | PASS     | FAIL           | PASS                                                                                                    | FAIL          | FAIL   |
| `LIFE_DESIGN_PATTERNS`           | PASS     | FAIL           | PASS                                                                                                    | FAIL          | FAIL   |
| `RESOURCE_CONSTRAINT_PATTERNS`   | PASS     | FAIL           | PASS                                                                                                    | FAIL          | FAIL   |

Spezifische Auditpunkte:

- `DISTRESS_PATTERNS`: ja, 6-sprachig vorhanden.
- `DEEP_HOLD_TOPICS`: ES/FR/IT/RU wurden erweitert, aber Spanisch/French leiden teils an Akzent-/Wortgrenzenproblemen.
- `SELF_CLARIFICATION_PATTERNS`: ES und FR vorhanden, IT/RU fehlen.
- `ASYMMETRY_PATTERNS`: `isolation`, `digital_control`, `subtle_threats` nicht konsistent mehrsprachig umgesetzt.

## 4. Pruefmatrix - Frontend

### 4.1 i18n-System

| #   | Pruefpunkt                   | Ergebnis                                                                                     |
| --- | ---------------------------- | -------------------------------------------------------------------------------------------- |
| F1  | i18n-Library identifiziert   | PASS: `i18next` + `react-i18next` in `src/i18n/index.ts`                                     |
| F2  | Sprachdateien-Struktur       | PASS: JSON-Dateien unter `src/i18n/locales/*.json`                                           |
| F3  | Fallback-Sprache definiert   | PASS_MIT_ANMERKUNG: `fallbackLng: 'de'`; fehlende Keys fallen auf Deutsch zurueck            |
| F4  | Sprache wird korrekt erkannt | FAIL: Device-Locale wird initial verwendet, gespeicherte Sprache aber nicht wieder angewandt |

### 4.2 Hardcoded Strings

| Datei                                  | Zeile   | Hardcoded Text                                                              | Bewertung                       |
| -------------------------------------- | ------- | --------------------------------------------------------------------------- | ------------------------------- |
| `App.tsx`                              | 101     | `Loading...`                                                                | KRITISCH                        |
| `src/screens/HomeScreen.tsx`           | 164     | `Tippe, um den Raum zu oeffnen`                                             | KRITISCH                        |
| `src/screens/SharedRoomScreen.tsx`     | 346-350 | `defaultValue: 'Versetzter gemeinsamer Raum'` / deutsche Async-Beschreibung | KRITISCH                        |
| `src/screens/PrivateRoomScreen.tsx`    | 369-379 | `defaultValue` fuer Referral-/Async-Titel und Beschreibung auf Deutsch      | KRITISCH                        |
| `src/screens/RoomOverviewScreen.tsx`   | 377-395 | `defaultValue` fuer Referral-/Async-Titel und Beschreibung auf Deutsch      | KRITISCH                        |
| `src/screens/PasswordResetScreen.tsx`  | 50      | `OK`                                                                        | GRENZFALL                       |
| `src/screens/PaywallScreen.tsx`        | 44      | `OK`                                                                        | GRENZFALL                       |
| `src/screens/LanguagePickerScreen.tsx` | 25      | `Der Dritte`                                                                | OK (Produktname)                |
| `src/components/ReferralScreen.tsx`    | 27      | `Der Dritte`                                                                | OK (Produktname)                |
| `src/screens/PrivateRoomScreen.tsx`    | 348     | `Der Dritte`                                                                | OK (Mediator-Label/Produktname) |
| `src/screens/SharedRoomScreen.tsx`     | 316     | `Der Dritte`                                                                | OK (Mediator-Label/Produktname) |

### 4.3 Neue Komponenten

| Komponente                   | Alle Texte via i18n?                                                                   | Keys in DE vorhanden? | Keys in EN vorhanden? |
| ---------------------------- | -------------------------------------------------------------------------------------- | --------------------- | --------------------- |
| `RelationshipTypePicker.tsx` | ja                                                                                     | ja                    | ja                    |
| `PrivateRoomStatus.tsx`      | ja                                                                                     | ja                    | ja                    |
| `TransferPreview.tsx`        | ja, bis auf neutralen Platzhalter `-`                                                  | ja                    | ja                    |
| `EssenceEditor.tsx`          | ja                                                                                     | ja                    | ja                    |
| `PauseScreen.tsx`            | PASS_MIT_ANMERKUNG: Texte via i18n, Zeitformat nicht app-lokalisiert                   | ja                    | ja                    |
| `ReferralScreen.tsx`         | PASS_MIT_ANMERKUNG: Texte via i18n, Senderlabel hardcoded                              | ja                    | ja                    |
| Session-Liste / neue Badges  | PASS_MIT_ANMERKUNG: Badge-Texte via i18n, aber `home.roomCardHint` fehlt ausserhalb DE | ja                    | nein                  |

## 5. Pruefmatrix - Konsistenz Backend <-> Frontend

| #   | Pruefpunkt             | Ergebnis                                                                                                                                                                                                                                                                                    |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Sprachauswahl synchron | FAIL: Chat-Requests schicken `i18n.language`, aber gespeicherte Sprache wird beim Start nicht rehydriert; `syncProfileLanguage(i18n.language)` kann deshalb das Profil mit Device-/Default-Locale ueberschreiben                                                                            |
| C2  | Bilingual-Sessions     | FAIL: pro User werden zwar eigene Mediator-Nachrichten gespeichert, aber der Shared-Essence-Scaffold nimmt fuer beide Seiten `person_a_lang`; ausserdem wird `triggerGfkEssenceGeneration(..., langCurrent, langOther)` in Current/Other-Reihenfolge statt A/B-Rollenreihenfolge aufgerufen |
| C3  | Bootstrap Greeting     | PASS_MIT_ANMERKUNG: `buildPrivateBootstrapGreeting()` ist 6-sprachig; falsch bleibt nur der vorgelagerte FE-Sprachzustand                                                                                                                                                                   |
| C4  | Referral-Texte         | FAIL: Empfehlungen sind nicht region-/kulturspezifisch ausser DE vs generisches EN; Safety-Kontakte werden per Sprache, nicht per Region gemappt                                                                                                                                            |
| C5  | Essenz-Felder          | FAIL: private Sicht ueber `essence_cards_view` ist korrekt, aber Shared-Scaffold und bilinguale `after_shared`-Generierung reichen Sprachen nicht sauber weiter                                                                                                                             |

## 6. Kritische Fragen

### 6.1 Was passiert bei nicht unterstuetzter Sprache?

Antwort:

- Frontend: `src/i18n/index.ts` faellt in `getDeviceLanguage()` und `fallbackLng` auf `de` zurueck.
- Backend: `supabase/functions/mediate/essence-generator.ts` normalisiert unbekannte Sprachen auf `de`.
- Safety-Kontakte: `src/lib/safetyContacts.ts` faellt ebenfalls auf `de` zurueck.
- Essenz-/Promptsprache: ebenfalls `de`.

Konsequenz:

- Portugiesisch, Tuerkisch, Arabisch etc. landen derzeit auf Deutsch, nicht auf Englisch.
- Regex-Arrays greifen nur, wenn die Nachricht zufaellig DE/EN/ES/FR/IT/RU-Trigger enthaelt.

Bewertung: FAIL fuer robustes Fallback-Verhalten ausserhalb der 6 unterstuetzten Sprachen.

### 6.2 Gibt es Regex-Patterns, die bei Umlauten/Akzenten brechen?

Ja.

Repo-Nachweis:

- `\bмне важно\b`, `\bмне нужно\b`, `\bя не знаю\b`, `\bмне страшно\b` in `stage-routing.ts` sind in JavaScript keine verlaesslichen Wortgrenzen fuer Kyrillisch.
- Spanisch/French: `traicion` ohne Akzent verpasst `traición`; `\btromp[eé]\b` verpasst `trompé` am Wortende mit Nicht-ASCII.

Beobachtete Tests:

- `/\bмне важно\b/i.test('мне важно') === false`
- `/\bненавижу\b/i.test('ненавижу') === false`
- `/\b(enga[ñn]o|infiel|infidelidad|traicion)\b/i.test('traición') === false`
- `/\b(tromp[eé]|infid[eè]le|trahison)\b/i.test('trompé') === false`

Bewertung: FAIL.

### 6.3 Sind die Wortlimits sprachgerecht?

Antwort:

- Nein, sprachspezifisch sind sie nicht.
- Private/Shared/Transfer/Referral-Prompts nutzen dieselben numerischen Limits fuer DE und EN.
- Beispiele: `buildPrivateIntakePrompt(..., wordLimit = 150)`, `buildTransferPreviewPrompt` `80`, Shared Opening `170/220`, Follow-up `120`, Deeskalation `100`.

Bewertung:

- Kein unmittelbarer Laufzeitfehler.
- Aber klarer P3-Risiko-Punkt: deutsche Antworten geraten unter identischen Limits schneller in Telegrammstil als englische.

Status: PASS_MIT_ANMERKUNG.

### 6.4 Werden Datums- und Zeitformate lokalisiert?

Teilweise.

- PASS: `HomeScreen` nutzt `getDateLocale()`.
- FAIL: `AsyncMessageWrapper` nutzt harte englische Kurzformen (`< 1 min`, `${minutes} min`, `${hours}h`) und `toLocaleString([])`.
- FAIL: `PauseScreen` nutzt `toLocaleTimeString([])`.
- FAIL: `GfkEssenceCard` nutzt `toLocaleDateString(undefined, ...)`.
- FAIL: `EssenceTimelineScreen` nutzt `toLocaleString()` ohne App-Locale.
- Auffaellig: `async.timeAgo` existiert in den JSON-Locales, wird aber nicht verwendet.

## 7. Ergebnis-Zusammenfassung

| Bereich            | Geprueft                                           | PASS | FAIL | PASS_MIT_ANMERKUNG |
| ------------------ | -------------------------------------------------- | ---- | ---- | ------------------ |
| Backend-Prompts    | 15 Builder/Gruppen                                 | 9    | 4    | 2                  |
| Regex-Patterns     | 17 Arrays                                          | 3    | 14   | 0                  |
| Frontend-UI        | i18n-System + Hardcoded Strings + neue Komponenten | 2    | 3    | 3                  |
| Konsistenz BE<->FE | 5 Pruefpunkte                                      | 0    | 4    | 1                  |
| Gesamt             | kompletter Auditumfang                             | 14   | 25   | 6                  |

Gesamtstatus: FAIL

## 8. Massnahmenvorschlag

### P0

1. App-Start korrigieren: gespeicherte Sprache vor Rendern und vor `syncProfileLanguage(...)` per `i18n.changeLanguage(storedLanguage)` anwenden.
2. Fehlende Locale-Keys in `en/es/fr/it/ru` nachziehen: `chat.privateInputLabel`, `chat.transparencyHint`, `home.roomCardHint`, `safety.needHelp`, `gfkEssence.safeFrameReason`.
3. Alle `defaultValue`-Texte fuer Async/Referral in `PrivateRoomScreen`, `SharedRoomScreen`, `RoomOverviewScreen` durch echte Locale-Keys ersetzen.
4. Hardcoded UI-Texte `Loading...` und `OK` i18nisieren.
5. Datums-/Zeitformatierung zentral auf App-Locale umstellen; `async.timeAgo` wirklich verwenden.

### P1

1. `HIGH_RISK_PATTERNS` fuer ES/FR/IT/RU vervollstaendigen; das ist safety-relevant.
2. Bilinguale Essenzweitergabe reparieren:
   - `context-builder.ts`: Scaffold nicht starr auf `person_a_lang`.
   - `mediation-flow.ts`: `triggerGfkEssenceGeneration()` mit Rollenreihenfolge A/B statt Current/Other aufrufen.
3. Direct backend mediator messages in `middleware.ts` und `routing.ts` auf 6 Sprachen ausweiten.

### P2

1. `ASYMMETRY_PATTERNS`, `SELF_CLARIFICATION_PATTERNS`, `clarityPatterns`, `hesitationPatterns` und alle Konfliktklassifikations-Arrays (`COORDINATION_*`, `EXPECTATION_GAP_*`, `TRUST_BREAK_*`, `VALUE_CONFLICT_*`, `LIFE_DESIGN_*`, `RESOURCE_CONSTRAINT_*`) auf ES/FR/IT/RU erweitern.
2. Unicode-/Akzentprobleme beheben:
   - keine ASCII-`\\b`-Grenzen fuer Kyrillisch/akzentreiche Treffer verlassen
   - fehlende Akzentvarianten ergaenzen (`traición`, `trompé`, etc.)
3. Routing-spezifische russische Patterns ohne `\\b` oder mit Unicode-tauglichen Lookarounds formulieren.

### P3

1. Wortlimits DE vs EN pruefen und ggf. fuer deutsche Antworten lockern.
2. Referral- und Safety-Kontakte von Sprach- auf Locale-/Region-Mapping umstellen.
3. Englisch-only Prompt-Builder (`buildTranslationPrompt`, `buildGfkEssencePrompt`, bilinguale Shared-Prompts) entweder bewusst dokumentieren oder um explizite DE-Varianten ergaenzen.

## 9. Wichtige Code-Verweise

- FE-Sprachrehydrierung fehlt: `App.tsx:29-38`, `App.tsx:44-53`, `src/i18n/index.ts:70-80`
- FE-Fallback auf Deutsch: `src/i18n/index.ts:72-73`
- Fehlende Async/Referral-UI-Keys werden ueber deutsche `defaultValue` kaschiert: `src/screens/PrivateRoomScreen.tsx:365-380`, `src/screens/SharedRoomScreen.tsx:344-351`, `src/screens/RoomOverviewScreen.tsx:374-395`
- Fehlende Locale-Keys schlagen in sichtbaren Komponenten auf: `src/components/SafetyBanner.tsx:36`, `src/screens/HomeScreen.tsx:164`
- Nicht lokalisierte Zeit-/Datumsformate: `src/components/AsyncMessageWrapper.tsx:12-24`, `src/components/PauseScreen.tsx:15-18`, `src/components/GfkEssenceCard.tsx:39-44`, `src/screens/EssenceTimelineScreen.tsx:87-88`
- Bilinguale Essenz-Inkonsistenz: `supabase/functions/mediate/context-builder.ts:93-110`, `supabase/functions/mediate/mediation-flow.ts:774-775`
- Unicode-/Akzentprobleme in Regexen: `supabase/functions/mediate/stage-routing.ts:64-110`, `supabase/functions/mediate/stage-routing.ts:140-196`
- Asymmetrie-/Konfliktklassifikation nur teilweise mehrsprachig: `supabase/functions/mediate/situation-gate.ts:26-107`
- Safety High Risk nur DE/EN: `supabase/functions/mediate/safety.ts:101-119`
