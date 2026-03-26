# Audit-Ergebnis: Mediation Operating System v2

**Datum:** 2026-03-19
**Repo:** `der_dritte`
**Auditor:** Claude (automatisiert)

---

## 0. Vorab-Checks

| Check                                        | Ergebnis                                   |
| -------------------------------------------- | ------------------------------------------ |
| `npm run lint -- supabase/functions/mediate` | **PASS** — keine Fehler, keine Warnungen   |
| `npm run typecheck`                          | **PASS** — keine TypeScript-Fehler         |
| `npm run test:unit`                          | **PASS** — 22/22 Tests bestanden, 0 Fehler |

---

## 1. Dateien-Inventar

### Neue Dateien

| Datei                                                | Vorhanden | Zeilen | Quelle           |
| ---------------------------------------------------- | --------- | ------ | ---------------- |
| `supabase/functions/mediate/situation-gate.ts`       | ✅        | 194    | Routing-Modul v1 |
| `supabase/functions/mediate/relationship-presets.ts` | ✅        | 53     | OS v2, P2.4      |
| `supabase/functions/mediate/shared-exit-gate.ts`     | ✅        | 49     | OS v2, P3.9      |
| `supabase/functions/mediate/prompts/referral.ts`     | ✅        | 62     | Routing-Modul v1 |
| `supabase/functions/mediate/prompts/shared-exit.ts`  | ✅        | 56     | OS v2, P3.9      |

### Neue Tests

| Datei                                    | Vorhanden | Abdeckung                                           |
| ---------------------------------------- | --------- | --------------------------------------------------- |
| `tests/unit/situationGate.test.js`       | ✅        | Medium-Routing, Asymmetrie, Preset-Integration      |
| `tests/unit/relationshipPresets.test.js` | ✅        | Preset-Werte, Modifier, allowedSharedModes          |
| `tests/unit/sharedExitGate.test.js`      | ✅        | Stagnation, Eskalationsschleife, Referral-Schwelle  |
| `tests/unit/deepProcessHold.test.js`     | ✅        | Deep-Hold-Topics, stabiles Fenster, Klaerungsmarker |

### Geaenderte Dateien (verifiziert)

| Datei                      | Aenderungen vorhanden                                                                          |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| `types.ts` (Edge)          | ✅ RelationshipType, IntensityLevel, IntensityAssessment, TransitionMode, TransitionDecision   |
| `src/types/index.ts` (App) | ✅ Gleiche Typen gespiegelt, Room hat relationship_type, transition_mode, intensity_assessment |
| `situation-gate.ts`        | ✅ evaluateTransition(), Medium-Routing mit Asymmetrie, Preset-Integration                     |
| `stage-routing.ts`         | ✅ Preset-basierte Counts, DEEP_HOLD_TOPICS, stabiles Fenster                                  |
| `mediation-flow.ts`        | ✅ Safety-Guard, Situation-Gate-Integration, Intensitaet an Prompt-Builder, Exit-Gate          |
| `safety.ts`                | ✅ checkEscalation() mit recentMessages-Parameter                                              |
| `prompts/private.ts`       | ✅ Anti-Symmetrie in Intake, Intensitaets-Overlay, Preset-Wortlimit                            |
| `prompts/shared.ts`        | ✅ Anti-Symmetrie uebergreifend, Frame-Endpunkte, Async-Shielded-Overlay, Step-Tag             |
| `prompts/essence.ts`       | ✅ safe_frame_reason, Asymmetrie-Gewichtungsregel                                              |

---

## 2. Pruefmatrix

### 2.1 Routing-Modul v1 (Grundlage)

| #   | Punkt                                                | Status   | Anmerkung                                                                                                                                                                                                                          |
| --- | ---------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | evaluateTransition() existiert und ist typsicher     | **PASS** | Signatur: `(RelationshipType, TransitionGateMessage[], string, number, SafetyEscalation \| null) → TransitionDecision \| null`. Alle Parameter und Rueckgabe typisiert.                                                            |
| 1.2 | Alle 4 IntensityLevels erreichbar                    | **PASS** | `mapScoreToIntensity()`: 0-2→low, 3-4→medium, 5-6→high, 7+→critical. Durch `intensityModifier` (0.8–1.2) sind alle Stufen erreichbar.                                                                                              |
| 1.3 | Alle 3 TransitionModes erreichbar                    | **PASS** | SAFE_FRAME_REFERRAL bei ≥referralThreshold (Z.58-64), ASYNC_SHARED bei high (Z.66-72) und medium+Asymmetrie/partner/family (Z.74-87), LIVE_SHARED bei low/medium+work/friends ohne Asymmetrie (Z.77, Z.89).                        |
| 1.4 | Safety-Handler hat Vorrang                           | **PASS** | `index.ts` Z.87-97: `handleSafetyIfNeeded()` wird VOR jeglichem Mode-Routing aufgerufen. Bei Return eines Safety-Response wird sofort zurueckgegeben. In `evaluateTransition()` Z.173-175: `if (currentSafetyResult) return null`. |
| 1.5 | Bestehende B1/P1-Faelle unveraendert                 | **PASS** | Einfacher work-Konflikt ohne Signale: rawScore=0, weightedScore=0 (×0.8=0), level=low, work.allowedSharedModes enthält LIVE_SHARED → LIVE_SHARED mit bridge_strategy 'standard'.                                                   |
| 1.6 | Supabase-Migration vorhanden                         | **PASS** | `20260319090000_situation_gate_room_metadata.sql`: `relationship_type TEXT`, `transition_mode TEXT`, `intensity_assessment JSONB` als Spalten auf rooms. `safe_frame_reason TEXT` auf essence_cards.                               |
| 1.7 | Logging enthaelt transition_mode und intensity_level | **PASS** | `MediationTurnLog` (Z.35-48): hat `transition_mode`, `intensity_level`, `intensity_signals`, `shielded`, `exit_reason`. Wird in `runSingleLanguageFlow()` Z.423-435 und Z.296-309 gesetzt.                                         |
| 1.8 | Transfer-Vorschau-Prompt existiert                   | **PASS** | `buildTransferPreviewPrompt()` in `prompts/private.ts` Z.200-222. Zeigt was uebertragen wird (GFK-Essenz), was privat bleibt, fragt nach Einverstaendnis. DE + EN.                                                                 |
| 1.9 | Referral-Prompt existiert                            | **PASS** | `buildSafeFrameReferralPrompt()` in `prompts/referral.ts` Z.29-61. Empathisch, benennt Grund, signal-spezifische Empfehlungen (HR, Beratungsstelle, Paartherapie etc.), offene Tuer.                                               |

### 2.2 Prioritaet 1 — Safety, Asymmetrie, Modus-Default

| #   | Punkt                                           | Status   | Anmerkung                                                                                                                                                                                                                                                                                                                |
| --- | ----------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2.1 | Medium + Asymmetrie → ASYNC                     | **PASS** | `situation-gate.ts` Z.74-87: `allowLive` ist nur true wenn `!assessment.asymmetry_detected` UND work/friends UND preset erlaubt LIVE. Bei Asymmetrie: allowLive=false → ASYNC_SHARED.                                                                                                                                    |
| 2.2 | Medium + partner/family → ASYNC                 | **PASS** | partner.allowedSharedModes = ['ASYNC_SHARED'], family enthält beides. Bei medium: partner hat kein LIVE_SHARED in allowedSharedModes → `preset.allowedSharedModes.includes('LIVE_SHARED')` = false → ASYNC. Family: `relationshipType === 'work' \|\| relationshipType === 'friends'` = false → allowLive=false → ASYNC. |
| 2.3 | Medium + work + keine Asymmetrie → LIVE erlaubt | **PASS** | `allowLive` = `!assessment.asymmetry_detected && (relationshipType === 'work' \|\| ...) && preset.allowedSharedModes.includes('LIVE_SHARED')`. Alle true → LIVE_SHARED.                                                                                                                                                  |
| 2.4 | Safety-Guard explizit gehaertet                 | **PASS** | `evaluateTransition()` Z.173: `if (currentSafetyResult) return null` — bei JEDEM Safety-Ergebnis (hotline_referral, human_referral, distress_pause) wird Gate nicht aufgerufen. In `index.ts` Z.87-97: Safety-Handler VOR dem gesamten Mediation-Flow.                                                                   |
| 2.5 | Anti-Symmetrie in PRIVATE_INTAKE                | **PASS** | `buildPrivateIntakePrompt()` Z.62-67 (DE) und Z.96-100 (EN): "ASYMMETRIE-REGEL (gilt immer, nicht nur in PREPARE_SHARED)" — explizit verbietet "beide wollen gesehen werden". Benennt Wirkung, Grenze, Schutz.                                                                                                           |
| 2.6 | Anti-Symmetrie in Shared-Bridge, ALLE Frames    | **PASS** | `SHARED_ASYMMETRY_RULE_DE/EN` (Z.339-355): steht VOR Frame-Auswahl im Prompt. Gilt fuer alle Frames. Wird in allen Shared-Bridge-Varianten eingefuegt (opening Z.608, follow-up Z.629, deescalate Z.582, bilingual Z.785).                                                                                               |
| 2.7 | Anti-Symmetrie in Essenz-Extraktion             | **PASS** | `prompts/essence.ts` Z.187-195: "Do NOT force symmetry when the content indicates harm...", feelings_a/b MAY differ in weight, common_ground may be null, safe_frame_reason Feld vorhanden.                                                                                                                              |

### 2.3 Prioritaet 2 — Zustandsbasiertes Routing

| #    | Punkt                                       | Status   | Anmerkung                                                                                                                                                                                                                                                                                                                                             |
| ---- | ------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.1  | relationship-presets.ts existiert           | **PASS** | Datei vorhanden, exportiert `RELATIONSHIP_PRESETS` als `Record<RelationshipType, RelationshipPreset>` und `INTENSITY_LEVEL_ORDER`.                                                                                                                                                                                                                    |
| 3.2  | Preset-Werte korrekt                        | **PASS** | work (3, 4, 0.8, critical, 100, [LIVE,ASYNC]), friends (4, 5, 1.0, critical, 120, [LIVE,ASYNC]), partner (5, 6, 1.2, high, 140, [ASYNC]), family (5, 6, 1.1, high, 130, [LIVE,ASYNC]). Entspricht Spezifikation.                                                                                                                                      |
| 3.3  | Presets steuern situation-gate.ts           | **PASS** | Z.152: `weightedScore = Math.round(rawScore * RELATIONSHIP_PRESETS[relationshipType].intensityModifier)`. Z.58: `meetsIntensityThreshold(assessment.level, preset.referralThreshold)`. Z.78: `preset.allowedSharedModes.includes('LIVE_SHARED')`. Kein hart-codierter Wert.                                                                           |
| 3.4  | Presets steuern stage-routing.ts            | **PASS** | Z.199: `preset = RELATIONSHIP_PRESETS[relationshipType]`. Z.206: `privateUserMessageCount < preset.minPrivateMessages`. Z.221: `privateUserMessageCount < preset.deepProcessHoldThreshold`.                                                                                                                                                           |
| 3.5  | Partner-Sessions: kein LIVE_SHARED          | **PASS** | partner.allowedSharedModes = ['ASYNC_SHARED']. In situation-gate.ts: Bei low (Z.89): `preset.allowedSharedModes.includes('LIVE_SHARED')` = false → ASYNC. Bei medium (Z.78): gleiche Pruefung → false → ASYNC. Bei high: ASYNC direkt (Z.66-72). Bei critical: SAFE_FRAME_REFERRAL (Z.58-64). Kein Pfad fuehrt zu LIVE_SHARED.                        |
| 3.6  | Intensitaets-Overlay im Private Room        | **PASS** | `buildPrivateIntakePrompt()` akzeptiert `intensityLevel` (Z.37, Default 'low'). `buildPrivateIntensityOverlay()` Z.9-33: bei high/critical wird Overlay angefuegt mit Verlangsamung und Begleitung statt Verdichtung. Bei low/medium: leerer String.                                                                                                  |
| 3.7  | Intensitaet an Prompt-Builder durchgereicht | **PASS** | `mediation-flow.ts` Z.264: `promptIntensityAssessment = roomIntensityAssessment ?? assessIntensity(...)`. Z.323: `intensityLevel: promptIntensityAssessment.level` an `buildSingleLanguagePrompt()`. stage-routing.ts Z.202: `buildPrivateIntakePrompt(language, intensityLevel, ...)`. Default 'low' ueber assessIntensity bei fehlender Berechnung. |
| 3.8  | Shared-Strategie intensitaetsabhaengig      | **PASS** | `buildSharedStrategyOverlay()` Z.417-473: low→Standard, medium→zweistufig, high→Prozessrahmen (sicherer Rahmen zuerst). DE + EN.                                                                                                                                                                                                                      |
| 3.9  | Deep-Hold-Topics implementiert              | **PASS** | `DEEP_HOLD_TOPICS` in stage-routing.ts Z.151-161: Regex-Array mit Verrat, Scham, Intimitaet, Trennung, Demuetigung (DE + EN).                                                                                                                                                                                                                         |
| 3.10 | Stabiles Fenster fuer Deep-Hold             | **PASS** | Z.219-223: Bei Deep-Hold-Topic: Selbstklaerung allein reicht NICHT. Zusaetzlich Z.215-217: `hasStableWindow = recentUserMessages.length >= 2 && ... every(msg => !ESCALATION_PATTERNS.some(...))`. Beide Bedingungen muessen erfuellt sein.                                                                                                           |
| 3.11 | Preset-Wortlimit an Prompts uebergeben      | **PASS** | stage-routing.ts Z.202: `preset.privateWordLimit` an `buildPrivateIntakePrompt()`. Z.242: `preset.privateWordLimit` an `buildPrivatePrepareSharedPrompt()`. Wird in Prompt als `${wordLimit} Woerter` / `${wordLimit} words` verwendet.                                                                                                               |

### 2.4 Prioritaet 3 — Shared-Room-Verhalten und Abschluss

| #    | Punkt                                       | Status   | Anmerkung                                                                                                                                                                                                                                                        |
| ---- | ------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4.1  | Frame A: Mini-Step                          | **PASS** | `FRAME_ENDPOINTS_DE` Z.359-360: "Genau einen kleinen, pruefbaren naechsten Schritt formulieren. Nach Zustimmung oder Anpassung fragen." EN analog Z.378-379.                                                                                                     |
| 4.2  | Frame B: Prozessrahmen                      | **PASS** | Z.363-367: "KEINEN Kompromiss-Step. Prozessrahmen benennen. Wenn kein sicherer Schritt moeglich: Referral anbieten." EN analog Z.382-386.                                                                                                                        |
| 4.3  | Frame C: Fokusfrage                         | **PASS** | Z.369-373: "KEINEN Loesungs-Step. Ehrliche Fokusfrage. Pause anbieten. Professionelle Begleitung offen benennen." EN analog Z.388-392.                                                                                                                           |
| 4.4  | Shielded-Overlay nur bei ASYNC + high       | **PASS** | `getAsyncOverlay()` Z.475-478: `if (intensityLevel !== 'high') return buildAsyncSharedHeader(language)` — bei nicht-high kommt nur der Async-Header, NICHT der Shielded-Text.                                                                                    |
| 4.5  | Shielded-Inhalt korrekt                     | **PASS** | Z.480-512: Alle 6 Regeln vorhanden: (1) nur EIN Thema, (2) Vorwuerfe→Beobachtungen, (3) Wirkung statt Wortlaut, (4) Sequenzierung (Rahmen→Fakten→Gefuehle), (5) Pause-Angebot, (6) Grenz-Erkennung mit Referral. DE + EN.                                        |
| 4.6  | Shielded im Logging                         | **PASS** | `MediationTurnLog` Z.46: `shielded?: boolean`. `isShieldedAsync()` Z.118-120: `transitionMode === 'ASYNC_SHARED' && intensityAssessment?.level === 'high'`. Wird in allen Log-Aufrufen gesetzt.                                                                  |
| 4.7  | shared-exit-gate.ts existiert               | **PASS** | Datei vorhanden, 49 Zeilen, exportiert `evaluateSharedExit()`.                                                                                                                                                                                                   |
| 4.8  | Stagnation erkannt                          | **PASS** | Z.16: `sharedTurnCount >= 6 && !hasConcreteStep` → `shouldExit: true, reason: 'stagnation'`.                                                                                                                                                                     |
| 4.9  | Eskalationsschleife erkannt                 | **PASS** | Z.29-31: `escalationHits >= 3` aus den letzten 4 User-Nachrichten → `shouldExit: true, reason: 'escalation_loop'`.                                                                                                                                               |
| 4.10 | Referral bei Stagnation + hoher Intensitaet | **PASS** | Z.20: `suggestedAction: intensityLevel === 'high' ? 'referral' : 'pause'`. Zusaetzlich Z.39-44: Bei Turn ≥8 + high + kein Step → `reason: 'referral_needed', suggestedAction: 'referral'`.                                                                       |
| 4.11 | Pause-Prompt existiert                      | **PASS** | `buildPausePrompt()` in shared-exit.ts Z.4-22. Empathisch ("kein Versagen"), Normalisierung, Pause-Angebot, Rueckkehr-Option. DE + EN.                                                                                                                           |
| 4.12 | Shared-Referral-Prompt existiert            | **PASS** | `buildSharedReferralPrompt()` Z.24-55. Unterscheidet nach Grund: escalation_loop → "Spannung steigt" / stagnation → "kein tragfaehiger Schritt". Empfiehlt professionelle Begleitung. DE + EN.                                                                   |
| 4.13 | Exit-Gate in mediation-flow.ts eingehaengt  | **PASS** | `runSingleLanguageFlow()` Z.267-317: `evaluateSharedExit()` wird bei scope=shared VOR dem LLM-Call aufgerufen. Bei shouldExit: Pause- oder Referral-Prompt wird zurueckgegeben. Analog `runBilingualFlow()` Z.478-535.                                           |
| 4.14 | Step-Tag im Shared-Prompt                   | **PASS** | `STEP_TAG_INSTRUCTION_DE` Z.395-399 und `STEP_TAG_INSTRUCTION_EN` Z.401-405: `<!-- step:true -->` / `<!-- step:false -->`. Wird in allen Shared-Bridge-Prompts am Ende eingefuegt.                                                                               |
| 4.15 | Step-Tag wird geparst                       | **PASS** | `extractConcreteStepMarker()` Z.93-103: Regex `STEP_TAG_PATTERN` Z.91 extrahiert true/false aus LLM-Response. `getLastConcreteStep()` Z.105-116 liest aus metadata oder parst Fallback. Wird an `evaluateSharedExit()` als `hasConcreteStep` uebergeben (Z.272). |

---

## 3. Regressionspruefung

| #   | Regressionspunkt                      | Status   | Anmerkung                                                                                                                                                                                                                                  |
| --- | ------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | Bestehende Safety-Tiers               | **PASS** | `safety-handler.ts` Z.33-35: Kaskade `checkSafetyPatterns → checkHighRiskPatterns → checkDistressPatterns`. Drei Stufen intakt: hotline_referral, human_referral, distress_pause.                                                          |
| R2  | Distress-Patterns unveraendert        | **PASS** | `DISTRESS_PATTERNS` in safety.ts Z.65-97: DE/EN/ES/FR/IT/RU vollstaendig vorhanden. Keine Regression.                                                                                                                                      |
| R3  | Bestehende Asymmetrie-Checks intakt   | **PASS** | Private: Asymmetrie-Regel in Intake (Z.62-67) UND Prepare (Z.146-148). Shared: uebergreifende Regel (`SHARED_ASYMMETRY_RULE_DE/EN`). Die neue Regel ergaenzt, ersetzt nicht.                                                               |
| R4  | Deep-Process-Hold vs. Hesitation-Gate | **PASS** | stage-routing.ts: Hesitation-Patterns (Z.80-97) werden in `shouldNudgeReadiness()` geprueft (Z.103). Deep-Process wird separat in Z.211-229 geprueft. Beide Gates arbeiten unabhaengig.                                                    |
| R5  | Essenz-Extraktion JSON-kompatibel     | **PASS** | essence.ts Z.166-173: JSON-Shape mit observation, feelings_a/b, needs_a/b, common_ground, next_step, safe_frame_reason. Bestehende Felder intakt, safe_frame_reason hinzugefuegt.                                                          |
| R6  | Deeskalations-Trigger aktiv           | **PASS** | `DEESCALATE_REWRITE` wird ueber `checkEscalation()` in index.ts Z.125 ausgeloest → `selectMediationMode()`. `checkEscalation()` in safety.ts Z.499-504: prueft aktuelle Nachricht UND recentMessages (trailing). Additiv, nicht ersetzend. |
| R7  | Single- und Bilingual-Pfade synchron  | **PASS** | Anti-Symmetrie: in buildBilingualSharedBridgePrompt() Z.785 `SHARED_ASYMMETRY_RULE_EN`. Frame-Endpunkte: Z.815 `FRAME_ENDPOINTS_EN`. Strategy-Overlay: Z.786. Step-Tag: Z.789. Async-Overlay: Z.784. Alle Aenderungen in beiden Pfaden.    |
| R8  | GFK-Scaffold-Header intakt            | **PASS** | context-builder.ts Z.119: `[GFK ESSENCE — USE AS SCAFFOLD UNLESS LIVE MESSAGES CONTRADICT IT]`. Header unveraendert.                                                                                                                       |
| R9  | Bootstrap Greeting intakt             | **PASS** | `buildPrivateBootstrapGreeting()` in private.ts Z.239-281: Freiwilligkeits-/Stop-Satz in DE/EN/ES/FR/IT/RU vorhanden.                                                                                                                      |
| R10 | Keine hart-codierten Counts mehr      | **PASS** | stage-routing.ts: Z.206 `preset.minPrivateMessages`, Z.221 `preset.deepProcessHoldThreshold`. Kein hart-codierter Zahlenwert fuer diese Schwellen. Alle kommen aus RELATIONSHIP_PRESETS.                                                   |

---

## 4. Kritische Fragen

### 5.1 Kann ein Partner-Fall versehentlich im LIVE_SHARED-Modus landen?

**Nein.** Verifiziert ueber alle Codepfade in `situation-gate.ts`:

- **Low:** Z.89 → `preset.allowedSharedModes.includes('LIVE_SHARED')` → partner hat nur ['ASYNC_SHARED'] → false → ASYNC_SHARED.
- **Medium:** Z.77 → `relationshipType === 'work' || relationshipType === 'friends'` → false fuer partner → allowLive=false → ASYNC_SHARED.
- **High:** Z.66-72 → ASYNC_SHARED direkt.
- **Critical:** Z.58-64 → SAFE_FRAME_REFERRAL.

Alle Pfade liefern ASYNC_SHARED oder SAFE_FRAME_REFERRAL. LIVE_SHARED ist fuer partner unerreichbar.

### 5.2 Was passiert, wenn die Intensitaet sich waehrend des Private Room aendert?

Die Intensitaet wird bei **jedem Turn** neu berechnet — nicht einmal fixiert. In `mediation-flow.ts` Z.264: `promptIntensityAssessment = roomIntensityAssessment ?? assessIntensity(relationshipType, context.recentMessageRows, messageText)`. Die Room-Level-Intensitaet (`roomIntensityAssessment`) wird erst persistiert, wenn `evaluateTransition()` im PREPARE_SHARED-Modus aufgerufen wird (Z.337-373), und auch dann nur nach oben korrigiert (`transitionModePriority()`-Vergleich in Z.184).

**Restrisiko:** Falls ein Fall mit low startet und dann eskaliert, wird die Intensitaet beim naechsten Turn korrekt als hoeher bewertet. Allerdings: Der Prompt-Overlay im PRIVATE_INTAKE wird bei jedem Turn mit dem aktuellen Level erstellt (Z.202, Z.207, Z.224). Die Umschaltung ist also live. Bewertung: **Kein echtes Risiko.**

### 5.3 Wie verhaelt sich der Deep-Process-Hold bei mehrsprachigen Sessions?

`DEEP_HOLD_TOPICS` (Z.151-161) deckt DE und EN ab. ES/FR/IT/RU sind **nicht** abgedeckt. `DEEP_PROCESS_PATTERNS` (Z.110-145) deckt dagegen DE/EN/ES/FR/IT/RU ab.

**Restrisiko:** Ein ES/FR/IT/RU-User, der ueber Verrat oder Scham schreibt, wird von `DEEP_PROCESS_PATTERNS` erkannt (→ Hold aktiv). Aber der verschaerfte `DEEP_HOLD_TOPICS`-Hold (der auch bei Selbstklaerung auf stabiles Fenster besteht) greift nicht in diesen Sprachen. Das bedeutet: ES/FR/IT/RU-Sessions koennten bei Deep-Hold-Topics einen Tick frueher aus dem Hold entlassen werden als DE/EN-Sessions.

**Bewertung:** Moderates Restrisiko. Nicht sicherheitskritisch, da der Basis-Hold (`DEEP_PROCESS_PATTERNS`) weiterhin greift. Empfehlung: `DEEP_HOLD_TOPICS` um ES/FR/IT/RU-Patterns erweitern (Backlog-Item).

### 5.4 Kann das Exit-Gate zu frueh feuern?

Turn 6 ist relativ frueh. Allerdings: Das Gate feuert nur bei `sharedTurnCount >= 6 AND !hasConcreteStep`. Die `sharedMessageCount` zaehlt in `context-builder.ts` Z.63 alle Nachrichten im Thread (User + Mediator), nicht nur User-Turns. Bei 6 Messages im Shared Room gab es also ca. 3 User-Nachrichten und 3 Mediator-Nachrichten — das entspricht 3 vollen Runden.

**Restrisiko:** Wenn der Mediator in den ersten 3 Runden bewusst explorative Fragen stellt (Frame C), koennte es sein, dass noch kein konkreter Step formuliert wurde und das Gate faelschlicherweise Stagnation meldet. Allerdings: Der Default bei fehlendem Step-Tag ist `true` (via `getLastConcreteStep()` Z.115 → Fallback `false`). **Achtung: Der Fallback ist false, nicht true** — das bedeutet bei fehlendem Tag wird kein Step angenommen, was Exit beguenstigt.

**Bewertung:** Leichtes Risiko. Der Fallback `false` bei fehlendem Step-Tag ist der unsichere Default. Siehe 5.5.

### 5.5 Was passiert, wenn das Step-Tag nicht im LLM-Output erscheint?

`extractConcreteStepMarker()` Z.93-96: `if (!match) return { cleanContent: content, hasConcreteStep: null }`. In `getLastConcreteStep()` Z.115: `extractConcreteStepMarker(lastMediatorMessage.content).hasConcreteStep ?? false`. Also: **Bei fehlendem Tag wird hasConcreteStep = false angenommen.** Bei der Persistierung in Z.385: `hasConcreteStep: effectiveMode === 'SHARED_BRIDGE' ? hasConcreteStep ?? false : undefined`.

**Bewertung: PASS_MIT_ANMERKUNG.** Der Default `false` ist der unsichere Wert — er kann zu fruehen Exits fuehren. Der sichere Default waere `true`. In der Praxis: Das Step-Tag ist im Prompt klar angewiesen (Z.395-405), und LLMs folgen dem in der Regel. Aber ein robusterer Fallback waere `true`.

**Empfehlung:** Den Fallback in `getLastConcreteStep()` Z.115 von `?? false` auf `?? true` aendern.

### 5.6 Wie interagiert der Shielded-Overlay mit der bestehenden Deeskalation?

Im ASYNC_SHARED-Modus mit Shielded-Overlay: Wenn eine Nachricht `DEESCALATE_REWRITE` triggert, wird der Deeskalations-Prompt verwendet (stage-routing.ts Z.247-251), NICHT der Shared-Bridge-Prompt mit Shielded-Overlay. Der `DEESCALATE_REWRITE`-Prompt (Z.723-767) ist ein eigener Prompt ohne Strategy-Overlay.

**Nach** der Deeskalation: Die naechste Mediator-Nachricht geht wieder in den Shared-Bridge-Prompt, der `lastModeWasDeescalate = true` hat und den Post-Deeskalations-Prompt verwendet. Dieser enthält den Shielded-Overlay, wenn intensityLevel = high.

**Bewertung:** Keine Kollision. Deeskalation hat implizit Vorrang, da der Routing-Modus DEESCALATE_REWRITE einen eigenen Prompt-Pfad hat. Der Shielded-Overlay kommt erst danach zurueck. **PASS.**

### 5.7 Gibt es tote Codepfade?

1. **`PRIVATE_CLARIFY`:** In types.ts als Legacy-Mode markiert. In `stage-routing.ts` Z.205: `mode === 'PRIVATE_PREPARE_SHARED' || mode === 'PRIVATE_CLARIFY'` — wird als Alias behandelt. `buildPrivateClarifyPrompt()` in private.ts Z.196-198 ist ein Alias fuer `buildPrivatePrepareSharedPrompt()`. Das ist kein toter Code, sondern Abwaertskompatibilitaet.

2. **`buildPromptOverrides()` in situation-gate.ts:** Wird nur intern aufgerufen, kein toter Pfad.

**Bewertung:** Keine signifikanten toten Codepfade. `PRIVATE_CLARIFY` als Legacy-Alias ist bewusst und dokumentiert. **PASS.**

### 5.8 Wie werden die Presets getestet?

`relationshipPresets.test.js` prueft mit Regex-Matches gegen den Source-Code: z.B. `work:\s*{[\s\S]*minPrivateMessages:\s*3`. Das sind de facto **Snapshot-Tests der aktuellen Werte**, nicht Verhaltenstests. Ein Test, der prueft, ob eine Aenderung von `partner.minPrivateMessages` von 5 auf 4 das Routing-Verhalten aendert, existiert **nicht**.

**Bewertung: PASS_MIT_ANMERKUNG.** Die Tests verifizieren, dass die Presets die spezifizierten Werte haben. Aber es fehlt ein Test, der zeigt, dass eine Preset-Aenderung das Routing-Verhalten tatsaechlich beeinflusst. Empfehlung: Einen Integrationstest hinzufuegen, der `buildSingleLanguagePrompt()` mit verschiedenen Preset-Werten aufruft.

### 5.9 Ist die Asymmetrie-Erkennung in situation-gate.ts robust genug?

`ASYMMETRY_PATTERNS` (Z.10-15) deckt 4 Signal-Kategorien ab:

- power_imbalance: mobbing, kuendigung, bullying, fired, etc.
- safety_control: angst, kontrolle, kontrolliert, afraid, controlling, threatened
- financial_deception: betrug, konto, geld versteckt, hidden money, fraud
- sexualized_dynamics: sexuell, intimitaet, koerper, sexual, intimacy, body

**Nicht erkannt werden z.B.:**

- "er kontrolliert mein Handy" → `kontrolliert` WIRD erkannt (safety_control Pattern)
- "she checks my phone" → NICHT erkannt (kein Pattern fuer "checks my phone")
- "er liest meine Nachrichten" → NICHT erkannt
- "he isolates me from friends" → NICHT erkannt
- "sie droht mir" → "threatened" fehlt auf DE-Seite (nur EN "threatened")

**Bewertung: PASS_MIT_ANMERKUNG.** Die Grundabdeckung ist solide. Das False-Negative-Risiko ist moderat, wird aber durch die uebergreifende Safety-Layer (HIGH_RISK_PATTERNS, DISTRESS_PATTERNS) und die Anti-Symmetrie-Regeln in den Prompts abgefangen. Empfehlung: Pattern-Erweiterung um Isolation, digitale Kontrolle und subtilere Drohungen.

---

## 5. Gesamt-Architektur-Verifikation

Der implementierte Codefluss stimmt mit dem Soll-Diagramm ueberein:

1. **Session-Start:** User waehlt RelationshipType → Room wird mit relationship_type erstellt → Preset wird geladen ✅
2. **Private Room:** Safety-Check (3 Stufen) ✅ → Deep-Process-Hold (mit DEEP_HOLD_TOPICS) ✅ → Intensitaets-Overlay ✅ → Asymmetrie-Guard (Intake + Prepare) ✅ → Selbstklaerungsmarker + stabiles Fenster ✅
3. **Situation Gate:** low→LIVE (ausser partner→ASYNC) ✅, medium→differenziert nach Asymmetrie und RelType ✅, high→ASYNC shielded ✅, critical/≥referralThreshold→REFERRAL ✅
4. **Transfer-Vorschau:** Bei LIVE und ASYNC ✅
5. **Shared Room:** Frame A→Mini-Step ✅, Frame B→Prozessrahmen ✅, Frame C→Fokusfrage ✅, Shielded bei high ✅, Exit-Gate ✅
6. **Referral-Pfad:** Empathisch + konkreter Weiterverweis ✅
7. **Logging:** relationship_type, intensity_level, transition_mode, shielded, exit_reason ✅

**Abweichungen:** Keine.

---

## 6. Ergebnis-Zusammenfassung

| Bereich                                      | PASS   | FAIL  | PASS_MIT_ANMERKUNG | Gesamt |
| -------------------------------------------- | ------ | ----- | ------------------ | ------ |
| Routing-Modul v1 (1.1-1.9)                   | 9      | 0     | 0                  | 9      |
| Prio 1: Safety/Asymmetrie (2.1-2.7)          | 7      | 0     | 0                  | 7      |
| Prio 2: Zustandsbasiertes Routing (3.1-3.11) | 11     | 0     | 0                  | 11     |
| Prio 3: Shared-Room/Abschluss (4.1-4.15)     | 15     | 0     | 0                  | 15     |
| Regression (R1-R10)                          | 10     | 0     | 0                  | 10     |
| **Gesamt**                                   | **52** | **0** | **0**              | **52** |

**Kritische Fragen:** 9/9 beantwortet, 2 mit PASS_MIT_ANMERKUNG (5.5 Step-Tag-Fallback, 5.8 Preset-Testtiefe), 1 mit moderatem Restrisiko (5.3 Mehrsprachige Deep-Hold-Topics).

---

## 7. Entscheidungsvorlage

### **FREIGABE**

Alle 52 Pruefpunkte PASS. Keine FAILs. Alle 9 kritischen Fragen beantwortet. Keine Regressionen.

**Empfohlene Folge-Items (nicht blockierend):**

1. **Step-Tag-Fallback (5.5):** `getLastConcreteStep()` Fallback von `?? false` auf `?? true` aendern, um falsches Exit-Feuern zu verhindern. **Prioritaet: mittel.**

2. **Deep-Hold-Topics Mehrsprachigkeit (5.3):** `DEEP_HOLD_TOPICS` um ES/FR/IT/RU-Patterns erweitern. **Prioritaet: niedrig** (Basis-Hold greift weiterhin).

3. **Asymmetrie-Pattern-Erweiterung (5.9):** Isolation, digitale Kontrolle, subtile Drohungen hinzufuegen. **Prioritaet: niedrig** (Safety-Layer faengt schwere Faelle ab).

4. **Preset-Verhaltenstests (5.8):** Integrationstest hinzufuegen, der Preset-Wert-Aenderungen auf Routing-Verhalten prueft. **Prioritaet: niedrig.**
