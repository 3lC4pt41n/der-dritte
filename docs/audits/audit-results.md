# Re-Audit: Cowork-Nachbesserung v1

Stand: 2026-03-18
Repo: `der_dritte`
Geprueft gegen: `cowork-nachbesserungsauftrag-v1.md` und `codex-audit-nachbesserung-v1.md`

## Ergebnis-Tabelle

| #   | Punkt                    | Status             | Anmerkung                                                                                                                                      |
| --- | ------------------------ | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Drei-Stufen-Safety       | PASS               | Distress-Tier, neue Response und mehrsprachige Patterns sind korrekt eingebaut; API-Typen wurden mitgezogen.                                   |
| 2   | Konflikttyp-Frame        | PASS               | A/B/C-Frame ist jetzt in Single- und Bilingual-Shared-Pfaden vorhanden.                                                                        |
| 3   | Deep-Process-Hold        | PASS               | Das Gate setzt jetzt auch semantisch auf `PRIVATE_INTAKE` zurueck, nicht nur promptseitig.                                                     |
| 4   | Deeskalation moderieren  | PASS               | Die Verzweigung ist jetzt auch im bilingualen Deeskalationspfad umgesetzt.                                                                     |
| 5   | GFK-Scaffold             | PASS               | Header und Shared-Prompts referenzieren die GFK-Essenz jetzt auch im bilingualen Bridge-Pfad explizit als Scaffold.                            |
| 6   | Essenz False-Equivalence | PASS               | Alte Balance-Regel ist entfernt, neue Asymmetrie-Regel ist korrekt und JSON-kompatibel eingebaut.                                              |
| 7   | Bootstrap Greeting       | PASS               | Freiwilligkeit/Stop-Option ist kurz und in allen unterstuetzten Sprachen vorhanden.                                                            |
| 8   | Logging-Schema           | PASS_MIT_ANMERKUNG | Struktur, Verteilung und Safety-Short-Circuit-Logging stimmen jetzt; `asymmetry_flag` bleibt aber derzeit in allen Pfaden statisch auf `none`. |

## Begruendung pro Punkt

### 1. Drei-Stufen-Safety

Status: `PASS`

Geprueft:

- `ich halte das nicht mehr aus` liegt jetzt in `DISTRESS_PATTERNS` statt in `SAFETY_PATTERNS`.
- Triage-Kaskade in `safety-handler.ts` ist korrekt: `safety -> high_risk -> distress -> null`.
- `getDistressResponse()` ist vorhanden und nicht im Hotline-Ton formuliert.
- Distress-Patterns decken DE/EN/ES/FR/IT/RU ab.
- `distress_pause` wurde auch in die Typen gezogen (`supabase/functions/mediate/types.ts`, `src/types/index.ts`).

Anmerkung:

- Semantisch bleibt bei sehr ambigen Formulierungen wie `i can't go on` ein Restrisiko; das ist aber eher Pattern-Tuning als Implementationsfehler. Der explizite Akut-Check entschärft das deutlich.

### 2. Konflikttyp-Frame im Shared Room

Status: `PASS`

Geprueft:

- Interne Frame-Logik A/B/C ist in `buildSharedBridgePrompt()` und `buildBilingualSharedBridgePrompt()` vorhanden.
- Frame B verbietet vorschnelle Beduerfnis-Symmetrie explizit.
- Frame C benennt die KI-Grenze explizit.
- Die Auswahl ist intern formuliert, nicht als User-Klassifikation.
- Der bestehende Asymmetrie-Check bleibt im Shared-Room-Prompt erhalten.

### 3. Deep-Process-Hold im Private Room

Status: `PASS`

Geprueft:

- `DEEP_PROCESS_PATTERNS` sind vorhanden.
- Die Pruefung liegt vor dem normalen Prepare-Shared-Pfad.
- Schwelle ist korrekt `< 4`.
- Intake-Prompt ist um die verlangsamende Deep-Process-Regel erweitert.
- `buildSingleLanguagePrompt()` liefert jetzt `{ prompt, effectiveMode }` und setzt bei Hold wirklich auf `PRIVATE_INTAKE` zurueck.
- `mediation-flow.ts` persistiert, extrahiert und loggt mit `effectiveMode`; der fruehere semantische Drift ist damit behoben.

### 4. Deeskalation darf direkt moderieren

Status: `PASS`

Geprueft:

- Single- und Bilingual-Deeskalationsprompts verzweigen jetzt nach "workable / brauchbarer Kern".
- Bei vorhandenem Kern wird explizit keine Rewrite-Zeile mehr verlangt, sondern genau eine moderierende Anschlussfrage.
- Wortlimit bleibt bei 100.
- Escalation-Trigger wurden nicht regressiv veraendert.

### 5. GFK-Essenz als Scaffold im Shared Room

Status: `PASS`

Geprueft:

- Der Header `USE AS SCAFFOLD UNLESS LIVE MESSAGES CONTRADICT IT` steht im Context Builder.
- Shared-Prompts verweisen explizit auf Observation/Common Ground/Next Step.
- Die Anweisung zum Benennen von Verschiebungen bei Live-Widerspruch ist vorhanden.
- Der bilinguale Shared-Bridge-Pfad wurde auf denselben Stand gebracht.

### 6. GFK-Essenz False-Equivalence-Fix

Status: `PASS`

Geprueft:

- Die alte "regardless of depth differences"-Regel ist entfernt.
- Die neue Drei-Satz-Regel ist vollstaendig vorhanden.
- `common_ground = null` und "safer frame"-`next_step` sind explizit vorgegeben.
- JSON-Shape bleibt kompatibel.

### 7. Bootstrap Greeting mit Freiwilligkeit

Status: `PASS`

Geprueft:

- Freiwilligkeits-/Stop-Satz ist in DE/EN/ES/FR/IT/RU vorhanden.
- Die Begruessungen bleiben kurz.
- Kein unnoetiger Umbau der Bootstrap-Texte.

### 8. Logging-Schema

Status: `PASS_MIT_ANMERKUNG`

Was jetzt stimmt:

- `MediationTurnLog` enthaelt alle geforderten Felder.
- Es wird bei normalen Single-Language-Turns, bilingualen Turns und Safety-Short-Circuit-Antworten geloggt.
- Es werden nur Metadaten geloggt, keine Nachrichtentexte.
- Lint und Typecheck gehen mit dem neuen Logger durch.

Anmerkung:

- `asymmetry_flag` ist in allen Log-Aufrufen aktuell hart auf `none` gesetzt.
- Damit ist das Schema vorhanden, aber die Asymmetrie-Differenzierung fuer spaetere Auswertungen noch nicht wirklich genutzt.

## Regressionspruefung

- [x] Bestehende Safety-Tiers (`hotline_referral`, `human_referral`) funktionieren weiter.
- [x] Neuer Distress-Tier greift an der richtigen Stelle.
- [x] Bestehender Asymmetrie-Check im Shared Room ist weiterhin vorhanden.
- [x] Deep-Process-Hold kollidiert nicht sichtbar mit dem Hesitation-Gate.
- [x] Essenz-Extraktion bleibt JSON-kompatibel.
- [x] Deeskalations-Trigger bleiben aktiv.
- [x] Single- und Bilingual-Shared-Pfade sind funktional wieder auf demselben Stand.

## Kritische Fragen

### 1. Gibt es Faelle, in denen die neue Distress-Pause-Stufe eine akute Gefaehrdung verpassen koennte?

Als Restrisiko ja, bei sehr ambigen Formulierungen. Gegenueber dem ersten Audit ist die Implementierung aber konsistent: akute Regexe bleiben oben, Distress fragt explizit nach unmittelbarer Gefahr.

### 2. Gibt es Faelle, in denen der Konflikttyp-Frame falsch zugeordnet wird und dadurch schlechtere Moderation entsteht als vorher?

Das Risiko bleibt prompt-inhaerent, aber ich sehe keine neue strukturelle Verschlechterung. Die Frame-Wahl ist bewusst intern und weich gehalten, nicht als starre Klassifikation.

### 3. Wird durch den Deep-Process-Hold der Shared-Room-Uebergang in einfachen Faellen unnoetig verzoegert?

Nein, nicht auffaellig. Die Schwelle `< 4` bleibt eng, und der Hold wirkt jetzt nur dort, wo er laut Spezifikation greifen soll.

## Verifikation

Ausgefuehrt:

- `npm run lint -- supabase/functions/mediate` -> `PASS`
- `npm run typecheck` -> `PASS`
- `npm run test:unit` -> `FAIL`

Unit-Test-Funde:

- `tests/unit/promptRegression.test.js:65` erwartet noch `return buildPrivateIntakePrompt(language)`, waehrend `stage-routing.ts` jetzt korrekt `{ prompt, effectiveMode }` zurueckgibt.
- `tests/unit/promptRegression.test.js:82` erwartet noch die alte Deeskalationsregel `do not offer a second variant`, waehrend `shared.ts` jetzt korrekt auf Moderationsfrage bei vorhandenem Kern umgestellt wurde.

Bewertung dazu:

- Das sind keine Produkt-Bugs in den geprueften Mediationsaenderungen.
- Es sind veraltete Regressionstests, die mit dem neuen Sollzustand nicht mitgezogen wurden.

## Entscheidung

**FREIGABE MIT AUFLAGEN**

Begruendung:

- Die 8 inhaltlichen Punkte des Nachbesserungsauftrags sind jetzt im Kern korrekt umgesetzt.
- Es gibt aktuell keine neuen fachlichen `FAIL`s mehr in den produktiven Mediationspfaden.
- Vor Merge sollte aber die rote Unit-Suite bereinigt werden, sonst ist das Aenderungspaket nicht sauber abgesichert.
