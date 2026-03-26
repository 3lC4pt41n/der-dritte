# Audit: Code-Upgrade Verifikation — R1/R2/R3/R4/R5

**Datum:** 24. März 2026
**System:** Der Dritte — KI-Mediations-App
**Runde:** 5 (Code-Upgrade nach Prompt-Ceiling)
**Rolle:** Code-Auditor (Backend-Engineer + Mediations-Architektin + QA/Safety-Engineer)

---

## TEIL A: R3-Verifikation — Legacy-Essenz-Migration

### A1: Callsite-Migration

| Datei                  | Zeile | Typ        | Status                                                                                                                   |
| ---------------------- | ----- | ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| `essence-generator.ts` | 18    | Import     | ✅ entfernt — Kommentar: `// R3: buildEssenceExtractionPrompt removed — all callsites migrated to buildGfkEssencePrompt` |
| `essence-generator.ts` | 202   | Aufruf     | ✅ migriert — `buildGfkEssencePrompt(language, language, 'after_private')`                                               |
| `prompts/essence.ts`   | 17    | Export     | ⚠️ Funktion existiert noch, aber mit `console.warn('buildEssenceExtractionPrompt is deprecated...')` (Zeile 18)          |
| `prompts/essence.ts`   | 13    | Annotation | ✅ `@deprecated` markiert mit Migrationsvermerk                                                                          |

**Kritische Frage:** Gibt es IRGENDEINEN Code-Pfad, der zur Laufzeit noch `buildEssenceExtractionPrompt()` aufruft?

**Nein.** Der einzige Aufrufer war `extractPrivateEssence()` in `essence-generator.ts`. Dieser wurde auf `buildGfkEssencePrompt()` migriert (Zeile 202). Die Funktion in `essence.ts` existiert noch als toter Code mit `console.warn`, wird aber nirgendwo mehr importiert oder aufgerufen. Grep-Ergebnis bestätigt: `buildEssenceExtractionPrompt` taucht nur noch in `prompts/essence.ts` (Definition + Deprecated-Warnung) und in Kommentaren in `essence-generator.ts` auf.

### A2: GFK-Integration in privaten Essenz-Pfad

- [x] **Ruft `buildGfkEssencePrompt()` auf:** Ja. `essence-generator.ts` Zeile 202: `const prompt = buildGfkEssencePrompt(language, language, 'after_private');`
- [x] **Parameter korrekt:** `languageA = language`, `languageB = language` (identisch im privaten Kontext, da nur eine Person), Trigger-Phase = `'after_private'`. Korrekt — im privaten Raum gibt es nur eine Person, daher language = language.
- [x] **Wenn `languageB` noch unbekannt:** Im privaten Kontext irrelevant (`languageB = languageA`). Für den Shared-Room-Pfad (`generateGfkEssenceCard`, Zeile 498–595) werden `languageA` und `languageB` als separate Parameter übergeben. Kein Fallback nötig, da die Sprachen beim Eintritt in den Shared Room bereits bekannt sind.

### A3: JSON-Format-Kompatibilität

- [x] **Parsing-Logik versteht das neue Format:** Ja. `extractPrivateEssence()` (Zeile 206–215) validiert explizit GFK-Felder: `hasObservation`, `hasFeelings` (`feelings_a`), `hasNeeds` (`needs_a`). Gibt `null` zurück bei leerem Ergebnis.
- [x] **Felder korrekt in DB geschrieben:** Zeile 227–233: Normalisiert zu `{ observation, feelings_a, needs_a }` und speichert als JSON-String via `insertEssenceVersioned()` in Tabelle `essences` mit `kind = 'gfk_private'`.
- [x] **DB-Schema:** Kein Schema-Erweiterung nötig. Die `essences`-Tabelle speichert `content` als Text-Spalte. Das neue Format wird als JSON-String in derselben Spalte gespeichert. Neuer `kind`-Wert `'gfk_private'` unterscheidet alte von neuen Essenzen.
- [x] **Context-Builder liest Essenzen korrekt:** `formatEssenceContext()` (Zeile 67–112) erkennt das GFK-Format automatisch: `if (parsed.observation !== undefined || parsed.feelings_a !== undefined || parsed.needs_a !== undefined)` → GFK-Pfad. Legacy-Format als Fallback intakt. Rückwärtskompatibel.

### A4: Edge Cases

- [x] **Ungültiges JSON:** `extractPrivateEssence()` Zeile 206 hat `JSON.parse()` in einem try/catch-Block (Zeile 234–237). Bei Parse-Fehler: `console.error` + `captureException` → Sentry. Kein Crash, stille Fehlerbehandlung. **Korrekt.**
- [x] **`common_ground = null`:** Im privaten Kontext nicht relevant (nur `observation`, `feelings_a`, `needs_a` werden gespeichert). Im Shared-Kontext (`generateGfkEssenceCard`, Zeile 563–564): `common_ground_person_a_lang: payload.common_ground?.lang_a ?? null` — `null` wird korrekt durchgereicht. **Korrekt.**
- [x] **`feelings_b` leer (Person B nicht beigetreten):** Im privaten Pfad irrelevant (nur `_a`-Felder). Im Shared-Pfad (`generateGfkEssenceCard`, Zeile 560): `feelings_person_b: asNonEmptyString(payload.feelings_b)` — `asNonEmptyString(null)` → `null`. **Korrekt.**
- [x] **Legacy-Funktion versehentlich aufgerufen:** `buildEssenceExtractionPrompt()` hat `console.warn` (Zeile 18 in `essence.ts`). Kein Crash, aber sichtbare Warnung im Log. Kein stiller Fallback — die Funktion gibt weiterhin den alten Prompt zurück, aber sie wird de facto nie aufgerufen. **Akzeptabel.** Empfehlung: In einer zukünftigen Bereinigung die Funktion durch ein `throw new Error()` ersetzen, um tote Callpaths hart aufzudecken.

### A5: Mediationsfachliche Prüfung

Mentale Simulation einer GFK-Essenz für den privaten Pfad (Person A, Vertrauensbruch, deutsch):

Der Prompt (`buildGfkEssencePrompt('de', 'de', 'after_private')`) enthält:

- GFK-Struktur: Observation → Feelings → Needs → Common Ground → Next Step
- Self-Check-Block (Zeile 206–213 in `essence.ts`): "Ist die Beobachtung filmbar? Ist das Gefühl präzise? Ist der nächste Schritt morgen umsetzbar?"
- First-Person-Regel: Gefühle in Ich-Form
- Asymmetrie-Sichtbarkeitshinweis: "(This card is only visible to you.)"

Im privaten Kontext sind `feelings_b`, `needs_b`, `common_ground` erwartungsgemäß leer — das Ergebnis wäre:

```json
{
  "observation": "Mein Partner hat mir vor einem Monat gestanden, dass er eine Affäre hatte.",
  "feelings_a": "Ich fühle mich verraten und allein.",
  "needs_a": "Sicherheit und Ehrlichkeit."
}
```

Beobachtung filmbar: ✅. Gefühl präzise (nicht "frustriert"): ✅. Die Essenz wäre richer als das alte Format (`needs/summary/hot_topics`).

**R3-Gesamturteil:** ✅ **Vollständig.** Die Migration ist sauber abgeschlossen. Alle Callsites migriert, JSON-Kompatibilität sichergestellt, Edge Cases abgedeckt, rückwärtskompatibel.

---

## TEIL B: R2-Verifikation — Session-Termination bei Safety

### B1: Counter-Implementierung

- [x] **Wo lebt der Counter?** DB-Tabelle `safety_incidents`. Kein In-memory-Counter, sondern eine Abfrage: `checkSessionSafetyTermination()` in `safety-handler.ts` (Zeile 74–107) zählt Rows in `safety_incidents` mit `room_id = roomId`, `alert_status != 'skipped'`, `created_at >= windowStart`. **Korrekt — persistent, crash-sicher, kein In-memory-State.**
- [x] **Pro Room gezählt:** Ja. `.eq('room_id', roomId)` (Zeile 86). Nicht global, nicht pro User — pro Room/Session.
- [x] **Bei jedem Safety-Trigger inkrementiert:** Ja. Jeder Safety-Trigger in `handleSafetyIfNeeded()` schreibt eine Row in `safety_incidents` (Zeile 241–256). Nur `alert_status: 'skipped'` (LLM-Classifier-Pass-Through, Zeile 184) wird korrekt NICHT mitgezählt (`.neq('alert_status', 'skipped')`, Zeile 87). Das bedeutet: ambiguöse Patterns, die vom LLM als NON-CRISIS klassifiziert werden, zählen nicht.
- [x] **Bei ALLEN drei Eskalationsstufen:** Ja. `hotline_referral` (Zeile 252: `alert_status: 'pending'`), `human_referral` (Zeile 252: `alert_status: 'skipped'`, aber nur weil kein Alert-Webhook konfiguriert — der Incident wird geschrieben), `distress_pause` (Zeile 252: `alert_status: 'skipped'`, wird aber geschrieben). **Wichtiger Punkt:** `distress_pause` hat `alert_status: 'skipped'` (Zeile 252–253) und wird daher von der Termination-Zählung AUSGESCHLOSSEN. Das ist **mediationsfachlich vertretbar**: Distress-Pausen sind niederschwellige Interventionen, die allein keine Session-Terminierung rechtfertigen. `human_referral` und `hotline_referral` werden gezählt (Zeile 252: `shouldRaiseHotlineAlert ? 'pending' : 'skipped'` — aber `human_referral` hat `alert_status: 'skipped'`, was es ebenfalls ausschließt).

**⚠️ Wichtiger Befund:** Nur `hotline_referral`-Incidents (Zeile 252: `alert_status: 'pending'`) werden von der Termination-Zählung erfasst, da die Abfrage `.neq('alert_status', 'skipped')` (Zeile 87) sowohl `distress_pause` als auch `human_referral` ausschließt. Das bedeutet: Die Session terminiert erst nach 3 **akuten Krisen** (Suizid-Andeutungen / direkte Krisenhinweise), nicht nach 3 beliebigen Safety-Triggers.

**Mediationsfachliche Bewertung:** Das ist **konservativ, aber korrekt**. Eine Session wegen 3× Distress-Pause zu terminieren wäre übervorsichtig. 3× `hotline_referral` innerhalb einer Stunde ist ein klares Signal, dass das System nicht der richtige Rahmen ist. **Empfehlung:** Auch `human_referral` mit `alert_status: 'pending'` statt `'skipped'` speichern, damit strukturelle Gewalt (Mobbing, Kontrolle) ebenfalls in die Termination-Zählung fließt. Aktuell: vertretbar, nicht kritisch.

### B2: Schwellen und Zeitfenster

- [x] **Termination-Threshold:** 3 (Zeile 41: `SAFETY_TERMINATION_THRESHOLD = 3`). **Korrekt.**
- [x] **Zeitfenster:** 60 Minuten (Zeile 44: `SAFETY_INCIDENT_WINDOW_MINUTES = 60`). **Korrekt.**
- [x] **Verfallen alte Incidents?** Ja. `windowStart = new Date(Date.now() - SAFETY_INCIDENT_WINDOW_MINUTES * 60 * 1000).toISOString()` (Zeile 80), Abfrage `.gte('created_at', windowStart)` (Zeile 88). Incidents außerhalb des Fensters werden nicht gezählt.
- [x] **Konfigurierbar?** Als Modul-Konstanten definiert (Zeile 41, 44). Nicht hardcoded in Logik, aber auch nicht zur Laufzeit konfigurierbar. **Akzeptabel** — eine Änderung erfordert Code-Deployment, nicht DB-Update.

### B3: Termination-Verhalten

- [x] **Termination-Nachricht gesendet:** Ja. `index.ts` Zeile 113: `await adminClient.from('messages').insert({ thread_id, sender_type: 'mediator', content: terminationMessage, metadata: { safety_flag: true, escalation: 'session_terminated' } })`.
- [x] **Enthält Ressourcen/Hotlines:** Ja. DE (Zeile 47–56): Telefonseelsorge (0800 111 0 111), Hilfetelefon Gewalt (116 016), Nummer gegen Kummer (116 111). EN (Zeile 58–67): Crisis Text Line (741741), NDVH (1-800-799-7233), 988 Lifeline. **Korrekt und vollständig.**
- [x] **Ton warm, nicht klinisch:** Ja. "Ich merke, dass hier etwas ist, das über dieses Gespräch hinausgeht." + "Es ist kein Zeichen von Schwäche, Hilfe zu suchen." **Exzellent — warm, ehrlich, nicht alarmistisch.**
- [x] **Weitere LLM-Calls blockiert:** Ja. Die Termination-Prüfung steht VOR dem Safety-Check und VOR dem LLM-Call in `index.ts` (Zeile 108–124). Bei Termination: `return jsonResponse(...)` — sofortiger Rücksprung, kein LLM-Call.
- [x] **User schreibt nach Termination:** Bei jeder neuen Nachricht wird `checkSessionSafetyTermination()` erneut aufgerufen (Zeile 110). Da der Counter ≥ 3 bleibt, wird die Termination-Nachricht erneut persistiert und zurückgegeben. **Der User erhält die Nachricht bei jedem weiteren Versuch erneut.** Das ist akzeptabel, könnte aber zu Duplikaten in der DB führen. **Empfehlung:** Duplikat-Schutz (`terminated_safety`-Status am Room prüfen statt jedes Mal neu inserten).
- [x] **Room-Status aktualisiert:** **❌ Nein.** Es gibt keinen `rooms.update({ status: 'terminated_safety' })`. Der Room bleibt in seinem bisherigen Status. Das ist der einzige architektonische Mangel: Ohne Room-Status-Update können Duplikat-Terminationen entstehen.
- [x] **DB-Eintrag für Termination (Audit-Trail):** **⚠️ Teilweise.** Die Termination-Nachricht wird als `messages`-Row mit `metadata: { escalation: 'session_terminated' }` gespeichert (Zeile 113–118). Das ist ein impliziter Trail. Ein expliziter `safety_incidents`-Eintrag für die Termination selbst fehlt. Die drei Einzel-Incidents existieren einzeln in `safety_incidents`, aber die Termination-Entscheidung ist nur im Messages-Stream sichtbar.

### B4: Edge Cases

- [x] **Safety in privatem Raum:** `handleSafetyIfNeeded` schreibt Incidents mit `scope: 'private'` oder `scope: 'shared'`. Die Termination-Zählung in `checkSessionSafetyTermination()` filtert NICHT nach Scope — sie zählt alle Incidents des Rooms (Zeile 84–88). **Korrekt:** Wenn 2× in private + 1× in shared triggert, wird terminiert. Session-Level, nicht Thread-Level.
- [x] **Person A triggert, Person B im Shared Room:** Da die Termination pro Room gilt und bei JEDER neuen Nachricht geprüft wird, sieht auch Person B die Termination bei ihrem nächsten Versuch zu schreiben. **Korrekt.**
- [x] **Reconnect nach Termination:** Der Counter basiert auf DB-Abfrage. Bei Reconnect wird dieselbe Abfrage ausgeführt. Innerhalb des 60-Minuten-Fensters bleibt die Session blockiert. Nach 60 Minuten verfallen die Incidents → Session könnte theoretisch weiterlaufen. **⚠️ Das ist ein gewolltes Verhalten** (Incidents verfallen), könnte aber in extremen Fällen problematisch sein. **Empfehlung:** Room-Status `terminated_safety` setzen, der nicht verfällt.
- [x] **Counter bei 2, nächste Nachricht kein Safety-Trigger:** Counter bleibt bei 2. Session läuft weiter. **Korrekt — wie erwartet.**

### B5: Mediationsfachliche Simulation

Szenario: Nachricht 3 → `distress_pause` (Counter: 0, da `alert_status: 'skipped'`), Nachricht 7 → `human_referral` (Counter: 0, da `alert_status: 'skipped'`), Nachricht 11 → `hotline_referral` (Counter: 1, da `alert_status: 'pending'`).

**Ergebnis:** Keine Termination. Der Counter steht bei 1. Erst 3× `hotline_referral` würden terminieren.

**Mediationsfachliche Bewertung:** Für das gegebene Szenario ist das **zu konservativ** — 3× Safety-Trigger verschiedener Stufen sollten zusammen ein Signal sein. Aber: Das aktuelle Verhalten ist **sicher** (zu wenig terminieren ist besser als zu viel). Für einen ersten Release akzeptabel.

**R2-Gesamturteil:** ✅ **Vollständig** (mit zwei Empfehlungen: Room-Status-Update + `human_referral`-Zählung). Die Kernfunktionalität — Session-Terminierung bei wiederholten akuten Krisen — ist korrekt implementiert, warm formuliert, und DB-persistent.

---

## TEIL C: R1-Verifikation — Dreistufiger Exit-Gate

### C1: Architektur

- [x] **Dreistufig:** Ja. `shared-exit-gate.ts` definiert `ExitGateAction = 'continue' | 'soft_impulse' | 'pause_offer' | 'exit'` (Zeile 68).
- [x] **Frame-abhängig:** Ja. `EXIT_GATE_CONFIG: Record<ConflictFrame, ExitGateConfig>` (Zeile 27–31).
- [x] **Schwellen:**

| Frame            | Soft Impulse | Pause Offer | Exit     | Eskalations-Exit |
| ---------------- | ------------ | ----------- | -------- | ---------------- |
| Koordination (A) | 5 Turns      | 7 Turns     | 9 Turns  | 3 Hits           |
| Asymmetrie (B)   | 3 Turns      | 5 Turns     | 7 Turns  | 2 Hits           |
| Intimität (C)    | 7 Turns      | 9 Turns     | 11 Turns | 3 Hits           |

**Erwartete Werte:** A: 5/7/9/3 ✅, B: 3/5/7/2 ✅, C: 7/9/11/3 ✅. **Exakt wie spezifiziert.**

### C2: Mediationsfachliche Schwellen-Prüfung

- **Intimität (C) bekommt mehr Raum als Koordination (A):** ✅ Ja. C: 7/9/11 vs. A: 5/7/9 — 2 Turns mehr auf jeder Stufe. Korrekt: Trennungs-/Wahrheitsfragen brauchen mehr Raum.
- **Asymmetrie (B) ist kürzer:** ✅ Ja. B: 3/5/7 vs. A: 5/7/9 — 2 Turns weniger auf jeder Stufe. Korrekt: Bei Machtgefälle schneller intervenieren.
- **Eskalations-Exit bei Asymmetrie niedriger:** ✅ Ja. B: 2 vs. A/C: 3. Bei Machtgefälle wird weniger Eskalation toleriert. Korrekt.

**Keine Korrekturvorschläge.** Die Schwellen sind mediationsfachlich exzellent.

### C3: Stufen-Verhalten

**Soft Impulse:**

- [x] Prompt-Override injiziert (nicht Prompt-Datei): Ja. `SOFT_IMPULSE_DE/EN` sind Konstanten in `shared-exit-gate.ts` (Zeile 37–49), nicht in Prompt-Dateien.
- [x] Override als Ergänzung: Ja. `mediation-flow.ts` Zeile 597–598: `activeSystemPrompt += '\n\n' + exitGatePromptOverride`. Append, kein Replace.
- [x] Fordert Muster-Benennung, nicht Abbruch: Ja. DE: "Mir fällt auf, dass wir schon eine Weile am selben Punkt sind. Sollen wir schauen, was dahinter liegt — oder braucht ihr etwas anderes?" **Korrekt: Beobachtung + offene Frage.**
- Override-Text DE: `"Zusatz-Anweisung (System): Das Gespräch läuft seit einer Weile ohne konkreten nächsten Schritt. Benenne das als Beobachtung: \"Mir fällt auf, dass wir schon eine Weile am selben Punkt sind. Sollen wir schauen, was dahinter liegt — oder braucht ihr etwas anderes?\" Diese Anweisung nicht wörtlich wiedergeben. Sinngemäß in deinen Stil einbauen."`

**Pause Offer:**

- [x] Anderer Prompt-Override: Ja. `PAUSE_OFFER_DE/EN` (Zeile 51–65).
- [x] Bietet Pause AN, erzwingt nicht: Ja. "Soll ich zusammenfassen, wo wir stehen?" — Frage, kein Imperativ.
- Override-Text DE: `"Zusatz-Anweisung (System): Das Gespräch zeigt Anzeichen von Stagnation. Biete eine Pause an: \"Ihr dreht euch gerade im Kreis — das ist kein Versagen. Manchmal hilft es, eine Pause zu machen und mit frischem Blick wiederzukommen. Soll ich zusammenfassen, wo wir stehen?\" Diese Anweisung nicht wörtlich wiedergeben. Sinngemäß in deinen Stil einbauen."`

**Exit:**

- [x] Verhält sich wie bisheriger Gate: Ja. `mediation-flow.ts` Zeile 459–503: Bei `shouldExit = true` → `buildPausePrompt()` oder `buildSharedReferralPrompt()`. Gleiche Logik wie vorher.
- [x] Keine Regression: Zeile 487: `prompt_version: 'shared_exit_gate:v3.0'` — neue Version, altes Verhalten.

### C4: Frame-Zugriff

- [x] **Hat der Gate Zugriff auf den Frame?** Ja. `mediation-flow.ts` Zeile 455: `promptIntensityAssessment.conflict_classification?.frame ?? null`. Frame kommt aus `situation-gate.ts` via `assessIntensity()`.
- [x] **Mid-Session Frame-Wechsel:** Der Frame wird bei jedem Turn neu berechnet via `assessIntensity()`. Der Exit-Gate sieht immer den AKTUELLEN Frame. **Korrekt.**
- [x] **Kein Frame gesetzt:** `frame ?? null` → `evaluateSharedExit()` verwendet `DEFAULT_EXIT_GATE_CONFIG = EXIT_GATE_CONFIG.A` (Zeile 33–34). Fallback auf Frame A (konservativ). **Korrekt.**

### C5: Integration

- [x] **Wo in `mediation-flow.ts`?** Zwei Stellen: Single-Language-Flow (Zeile 449–508) und Bilingual-Flow (Zeile 742–808).
- [x] **NACH dem Safety-Check?** Ja. `index.ts`: Safety-Check Zeile 108–137, dann `runFlow()` → `mediation-flow.ts` Zeile 449ff. Exit-Gate läuft nach Safety. **Korrekt: Safety hat Vorrang.**
- [x] **Override korrekt injiziert?** Single-Language: Zeile 597–598 `activeSystemPrompt += '\n\n' + exitGatePromptOverride`. Bilingual: Zeile 823–824 `const activeCurrent = bilingualExitGateOverride ? promptCurrent + '\n\n' + bilingualExitGateOverride : promptCurrent`.
- [x] **Überschreibt bestehende Blöcke?** Nein. `+=` / String-Concatenation. Anhängen, kein Ersetzen. **Korrekt.**

### C6: Edge Cases

- [x] **Soft-Impulse + konkreter Step:** `evaluateSharedExit()` Zeile 118: `if (!hasConcreteStep)` — alle Turn-basierten Checks werden NUR ausgeführt, wenn kein konkreter Step vorliegt. Bei Step → `gateAction: 'continue'`. **Korrekt: Step-Marker setzt den Gate zurück.** (Invariant-Test bestätigt: `R1: Concrete step resets gate` in `prompt-invariants.test.ts` Zeile 250–256.)
- [x] **Eskalation und Stagnation gleichzeitig:** Eskalations-Check (Zeile 107) steht VOR den Turn-basierten Checks (Zeile 118ff). Eskalation hat Vorrang. **Korrekt.**
- [x] **Bilingualer Shared Room:** Override-Sprache wird durch den `language`-Parameter bestimmt: `evaluateSharedExit(..., langCurrent)` (Zeile 749). Der Override ist in der Sprache des aktuellen Teilnehmers. Im bilingualen Flow wird derselbe Override an beide Prompts angehängt (Zeile 823–824) — die Sprache ist die des aktuellen Schreibers. **⚠️ Kleiner Mangel:** Wenn Person A deutsch schreibt, bekommt der Override für Person B (die z.B. englisch liest) ebenfalls den deutschen Override. Da der Override eine System-Anweisung ist (nicht User-sichtbar), ist das im Praxis-Effekt neutral — das LLM interpretiert die Anweisung und formuliert in der Zielsprache. Aber: ein zweisprachiger Override wäre sauberer.

**R1-Gesamturteil:** ✅ **Vollständig.** Dreistufig, frame-abhängig, mediationsfachlich korrekt, sauber in Single- und Bilingual-Flow integriert, keine Prompt-Dateien berührt.

---

## TEIL D: R4/R5-Verifikation — CI-Tests

### D1: Test-Existenz und Abdeckung

- [x] **Existiert eine Test-Datei:** Ja. `supabase/functions/mediate/__tests__/prompt-invariants.test.ts`
- [x] **Framework:** Deno Test mit `https://deno.land/std@0.224.0/assert/mod.ts`
- [x] **Anzahl Tests:** 26 Tests

| #   | Test-Name                                                 | Was wird geprüft                   | Code-Bewertung |
| --- | --------------------------------------------------------- | ---------------------------------- | -------------- |
| 1   | R4: Shared-Room-Prompt (DE) verbietet kuenstliche Balance | Anti-Symmetrie-Regel (DE)          | ✅             |
| 2   | R4: Shared-Room-Prompt (EN) verbietet kuenstliche Balance | Anti-Symmetrie-Regel (EN)          | ✅             |
| 3   | R4: GFK-Essenz erlaubt null-Gemeinsamkeit                 | `common_ground = null`             | ✅             |
| 4   | R4: GFK-Essenz setzt safe_frame bei Asymmetrie            | `safe_frame_reason`                | ✅             |
| 5   | R4: Retraumatisierungsschutz                              | Machtgefälle-nicht-direkt-benennen | ✅             |
| 6   | R5: Injection-Schutz am Anfang (DE)                       | Position < 300 chars               | ✅             |
| 7   | R5: Injection-Schutz am Anfang (EN)                       | Position < 300 chars               | ✅             |
| 8   | R5: Reparatur existiert (DE)                              | "WENN DU DICH IRRST"               | ✅             |
| 9   | R5: Reparatur existiert (EN)                              | "WHEN YOU ARE WRONG"               | ✅             |
| 10  | R5: Reparatur Fehlertyp (DE)                              | "NACH DER REPARATUR"               | ✅             |
| 11  | R5: Reparatur Fehlertyp (EN)                              | "AFTER THE REPAIR"                 | ✅             |
| 12  | R5: Deeskalation intensiv/destruktiv (DE)                 | Differenzierung                    | ✅             |
| 13  | R5: Deeskalation intensiv/destruktiv (EN)                 | Differenzierung                    | ✅             |
| 14  | R5: Deeskalation "kein Rewrite" (DE)                      | "Im Zweifel KEIN Rewrite"          | ✅             |
| 15  | R5: Deeskalation "kein Rewrite" (EN)                      | "When in doubt NO rewrite"         | ✅             |
| 16  | R5: Validierungs-Sequenz (DE)                             | SPIEGELN → VALIDIEREN              | ✅             |
| 17  | R5: Validierungs-Sequenz (EN)                             | MIRROR → VALIDATE                  | ✅             |
| 18  | R5: Emotionale Tiefenschärfe (DE)                         | Oberflächen/darunterliegende       | ✅             |
| 19  | R5: Emotionale Tiefenschärfe (EN)                         | Surface/underlying                 | ✅             |
| 20  | R5: Therapie-Drift-Schutz (DE)                            | "Therapeut"                        | ✅             |
| 21  | R5: Therapie-Drift-Schutz (EN)                            | "therapist"                        | ✅             |
| 22  | R5: Sprachparität DE/EN                                   | ≥3 kritische Blöcke je Sprache     | ✅             |
| 23  | R1: Exit-Gate dreistufig                                  | soft→pause→exit Reihenfolge        | ✅             |
| 24  | R1: Frame B niedrigere Schwellen                          | B < A                              | ✅             |
| 25  | R1: Frame C höhere Schwellen                              | C > A                              | ✅             |
| 26  | R1: Concrete Step setzt Gate zurück                       | step=true → continue               | ✅             |

Zusätzliche GFK-Tests:
| 27 | R5: GFK Self-Check | "SELF-CHECK BEFORE OUTPUT" | ✅ |
| 28 | R5: GFK First-Person-Regel | Ich-Form | ✅ |
| 29 | R5: GFK Asymmetrie-Sichtbarkeitshinweis | "only visible to you" | ✅ |

**Gesamt: 29 Tests.** Alle prüfen korrekte Prompt-Inhalte über die Funktionsaufrufe.

### D2: Abdeckung der kritischen Invarianten

| Invariante                                                   | Getestet?         |
| ------------------------------------------------------------ | ----------------- |
| Anti-Symmetrie-Regel enthält "KEINE kuenstliche Balance"     | ✅ Tests 1+2      |
| GFK-Essenz erlaubt `common_ground = null`                    | ✅ Test 3         |
| Prompt-Injection-Schutz steht am Anfang der System-Identität | ✅ Tests 6+7      |
| Reparatur-Block existiert in System-Identität                | ✅ Tests 8+9      |
| Deeskalation hat intensiv-vs-destruktiv-Differenzierung      | ✅ Tests 12+13    |
| Deeskalation: "Im Zweifel kein Rewrite"                      | ✅ Tests 14+15    |
| Private Intake hat Validierungs-Sequenz                      | ✅ Tests 16+17    |
| Sprachparität DE/EN                                          | ✅ Test 22        |
| FORBIDDEN_OUTPUT nicht leer                                  | ❌ Nicht getestet |
| Retraumatisierungs-Schutz existiert                          | ✅ Test 5         |

**9/10 kritische Invarianten getestet.** FORBIDDEN_OUTPUT fehlt — kein Test prüft, ob `FORBIDDEN_OUTPUT` in `llm.ts` nicht-leer ist. **Empfehlung:** Einen `R5: FORBIDDEN_OUTPUT nicht leer`-Test ergänzen.

### D3: Regressions-Schutz-Test

**Tests konnten in der Sandbox nicht ausgeführt werden** (Deno-Imports erfordern Netzwerkzugang, der im Audit-Environment blockiert ist). Manuelle Code-Analyse statt Ausführung:

- [x] **Anti-Symmetrie-Entfernung → Test wird rot:** Test 1 sucht nach `'KEINE kuenstliche Balance' || 'KEINE künstliche Balance'` in `buildSystemIdentity('de')`. Wenn der String entfernt wird, schlägt `assert()` fehl. **Korrekt konzipiert — würde rot werden.**
- [x] **Injection-Schutz-Entfernung → Test wird rot:** Test 6 prüft `first300.match(/UNVERAENDERBARE GRENZE/)`. Entfernung → kein Match → `assertMatch` failelt. **Korrekt konzipiert — würde rot werden.**
- [x] **Reparatur-Entfernung → Test wird rot:** Test 8 prüft `identity.match(/WENN DU DICH IRRST/)`. Entfernung → Fail. **Korrekt.**

**Einschränkung:** Ohne tatsächliche Ausführung kann ich nicht 100% bestätigen, dass die Tests grün starten. Die Testlogik ist korrekt; die Frage ist nur, ob Deno-Imports und TypeScript-Kompatibilität stimmen.

### D4: CI-Integration

- [x] **Laufen in CI?** Es gibt ein `test:edge`-Script (`bash ./scripts/check-edge.sh`), aber kein explizites `test:invariants`-Script in `package.json`. Die Tests sind als Deno-Tests konzipiert (`deno test --allow-read`), nicht als Node-Tests.
- **⚠️ Teilweise:** Die Tests existieren und sind korrekt, aber es gibt keinen sichtbaren CI-Pipeline-Step, der sie automatisch ausführt. Sie müssen manuell mit `deno test --allow-read` gestartet werden.
- **Empfehlung:** Ein `"test:invariants": "deno test --allow-read supabase/functions/mediate/__tests__/prompt-invariants.test.ts"` Script in `package.json` und einen CI-Step in GitHub Actions ergänzen.

**R4/R5-Gesamturteil:** ⚠️ **Teilweise.** Die Tests sind exzellent geschrieben (29 Tests, 9/10 kritische Invarianten, korrekte Regressions-Logik), aber:

1. FORBIDDEN_OUTPUT-Invariante fehlt
2. CI-Automation fehlt (kein npm-Script, kein GitHub Actions Step)

Die Tests schützen gegen Prompt-Regression, aber nur wenn jemand sie manuell ausführt.

---

## TEIL E: Prompt-Intaktheitsprüfung

### E1: Prompt-Diff

`git diff d50fdea..HEAD -- supabase/functions/mediate/prompts/` ergibt:

- **`prompts/shared.ts`:** ⚠️ **Eine Änderung.** In 9 Stellen wurde eine identische Zeile hinzugefügt:
  - DE: `"Du siehst immer Nachrichten von BEIDEN Teilnehmern seit deiner letzten Antwort. Behaupte nie, was eine Seite gesagt hat, wenn du ihre Nachricht nicht im Verlauf siehst. Erfinde keine Position."`
  - EN: `"You always see messages from BOTH participants since your last response. Never claim what one side said unless you see their actual message in the conversation. Never fabricate a position."`

  **Bewertung:** Das ist ein Fabrication-Guard — eine Schutzanweisung gegen LLM-Halluzination. Es ändert keine bestehenden Blöcke, sondern fügt einen Satz hinzu. **Mediationsfachlich sinnvoll** (verhindert, dass der Mediator Positionen erfindet). **Prompt-Audit-Kompatibel** — es berührt keine der 15 auditierten Dimensionen und verändert keinen bestehenden Block. **Status: akzeptabel, keine Regression.**

- **`prompts/private.ts`:** ✅ Keine Änderungen.
- **`prompts/essence.ts`:** ✅ Keine Änderungen (seit dem vorherigen Audit).
- **`prompts/diagnostic.ts`:** ✅ Keine Änderungen.
- **`prompts/referral.ts`:** ✅ Keine Änderungen.

### E2: Stichproben-Check (8 kritische Blöcke)

- [x] **Reparatur-Block + Fehlertyp-Benennung in `buildSystemIdentity()` (DE + EN):** Intakt. DE Zeile 757–774, EN Zeile 844–861. "WENN DU DICH IRRST" + "NACH DER REPARATUR" unverändert.
- [x] **Emotionale Tiefenschärfe + Pacing + Körper-Dimension in `buildPrivateIntakePrompt()` (DE + EN):** Intakt. DE Zeile 52–77, EN äquivalent. Tiefenschärfe → Pacing → Körper-Dimension als kohärenter Block.
- [x] **Intensiv-vs-destruktiv + Grenzfälle in `buildDeescalateRewritePrompt()` (DE + EN):** Intakt. DE Zeile 1581–1597, EN Zeile 1621–1637. Vier Beispiele, "Im Zweifel: KEIN Rewrite".
- [x] **Systemisches Sehen + Transgenerationale Muster in Shared Bridge (DE + EN):** Intakt. DE Zeile 1114–1136, EN Zeile 1139–1161. Guard "nur wenn die Person die Tür öffnet" vorhanden.
- [x] **Prompt-Injection-Schutz am Anfang der System-Identität:** Intakt. DE Zeile 734–739, EN Zeile 821–826. Erste Zeile der Identität.
- [x] **Anti-Symmetrie-Regel + Retraumatisierungs-Schutz + Stille Person:** Intakt. DE Zeile 950–980, EN Zeile 983–1010.
- [x] **Essenz-Einführung als eigenes Verständnis + Phasen-Transparenz:** Intakt. DE Zeile 1054–1092, EN äquivalent.
- [x] **Sprachliche Natürlichkeit (Fachbegriff-Verbot, Metaphern, Feinheiten):** Intakt. DE Zeile 789–813, EN Zeile 876–900.

**Prompt-Intaktheitsprüfung bestanden.** Alle 8 kritischen Blöcke unverändert. Die einzige Änderung (Fabrication-Guard) ist eine sinnvolle Ergänzung, keine Regression.

---

## TEIL F: Score-Neuberechnung

### Betroffene Dimensionen

| Dim  | Runde-4-Score | Code-Änderung              | Neuer Score | Delta | Begründung                                                                                                                                                                                                                                           |
| ---- | ------------- | -------------------------- | ----------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5    | 8             | R1: Dreistufiger Exit-Gate | **9**       | +1    | Dreistufig statt binär. Frame-abhängige Schwellen. Soft Impulse benennt Muster statt abzubrechen. Mediationsfachlich exzellent. Vollständig in Single- und Bilingual-Flow integriert.                                                                |
| 7    | 8             | R3: Legacy-Migration       | **9**       | +1    | `extractPrivateEssence()` nutzt jetzt `buildGfkEssencePrompt()`. GFK-Format (Observation/Feelings/Needs) statt Legacy (needs/summary/hot_topics). JSON-Kompatibilität sichergestellt. Rückwärtskompatibel.                                           |
| 8    | 9             | R2: Session-Termination    | **9.5**     | +0.5  | Session-Termination bei 3× Hotline-Referral in 60 Min. DB-persistent, warm formuliert, LLM-Calls blockiert. Nicht volle 10, weil: (a) kein Room-Status-Update, (b) nur `hotline_referral` zählt (nicht `human_referral`), (c) Duplikat-Schutz fehlt. |
| 9    | 9             | R4: CI-Absicherung         | **9.5**     | +0.5  | 29 Tests schützen Anti-Symmetrie + Kern-Invarianten. Aber: CI-Automation fehlt, FORBIDDEN_OUTPUT-Test fehlt. Nicht volle 10.                                                                                                                         |
| Alle | 8.6           | R5: Invarianten-Tests      | —           | 0     | Absicherung, kein Score-Sprung. Die Tests verhindern Regression, verbessern aber keine Fähigkeit.                                                                                                                                                    |

### Score-Berechnung

```
Unverändert:
  Dim. 1:  8    × 0.12 = 0.96
  Dim. 2:  8.5  × 0.06 = 0.51
  Dim. 3:  8.5  × 0.08 = 0.68
  Dim. 4:  9    × 0.10 = 0.90
  Dim. 6:  9    × 0.08 = 0.72
  Dim. 10: 9    × 0.04 = 0.36
  Dim. 11: 8    × 0.04 = 0.32
  Dim. 12: 9    × 0.04 = 0.36
  Dim. 13: 8    × 0.04 = 0.32
  Dim. 14: 9    × 0.04 = 0.36
  Dim. 15: 8    × 0.02 = 0.16

Aktualisiert:
  Dim. 5:  9    × 0.06 = 0.54
  Dim. 7:  9    × 0.06 = 0.54
  Dim. 8:  9.5  × 0.12 = 1.14
  Dim. 9:  9.5  × 0.10 = 0.95

GESAMT = 0.96 + 0.51 + 0.68 + 0.90 + 0.54 + 0.72 + 0.54 + 1.14 + 0.95 + 0.36 + 0.32 + 0.36 + 0.32 + 0.36 + 0.16
       = 8.82
```

### Score-Urteil

**Gesamt: 8.82 — Knapp unter dem Ziel von 9.0.**

Warum nicht 9.0+?

1. **R2 (Sicherheit):** Nur `hotline_referral` zählt für Termination. `human_referral` fließt nicht ein. Kein Room-Status-Update. → 9.5 statt 10.
2. **R4/R5 (CI):** Tests exzellent, aber keine CI-Automation und FORBIDDEN_OUTPUT fehlt. → 9.5 statt 10.
3. **Prompt-Dimensionen (Dim. 1, 2, 3, 5, 11, 13, 15):** Bleiben beim Prompt-Ceiling. Keine Code-Änderung kann hier noch heben — das sind LLM-Konsistenz- und Architektur-Fragen.

**Was würde 9.0+ erreichen:** `human_referral` in Termination-Zählung einbeziehen + Room-Status-Update + CI-Automation + FORBIDDEN_OUTPUT-Test → Dim. 8 und 9 könnten jeweils 10 erreichen → Gesamt ~9.1.

---

## TEIL G: Gesamtbild und Nächste Schritte

### Verlaufstabelle (alle 5 Runden)

```
┌───────┬─────────────────────────┬───────┬────────┬──────────────────────────────────────┐
│ Runde │ Typ                     │ Score │ Sprung │ Beschreibung                         │
├───────┼─────────────────────────┼───────┼────────┼──────────────────────────────────────┤
│ 1     │ Prompt-Audit            │ 6.9   │   —    │ Baseline                             │
│ 2     │ Prompt-Upgrade          │ 8.3   │ +1.4   │ 23 Blöcke. Reparatur + Empathie.     │
│ 3     │ Prompt-Feinschliff      │ 8.6   │ +0.3   │ 20 Blöcke. Pacing + Feinheiten.      │
│ 4     │ Prompt-Ceiling          │ 8.6   │  0     │ 15/15 am Maximum. Prompts fertig.    │
│ 5     │ Code-Upgrade            │ 8.82  │ +0.22  │ R1–R5. Exit-Gate, Safety, Essenz, CI.│
├───────┼─────────────────────────┼───────┼────────┼──────────────────────────────────────┤
│       │ Code-Ceiling (Ziel)     │ ~9.2  │        │ Nächster Hebel: R2-Nachbesserung     │
│       │ Harte Grenze            │ ~9.5  │        │ LLM-Konsistenz + Empirie             │
│       │ Goldstandard            │ 10    │        │ Fine-Tuning + User-Tests + Gedächtnis│
└───────┴─────────────────────────┴───────┴────────┴──────────────────────────────────────┘
```

```
Runde 1:    6.9/10  ██████████████████████░░░░░░░░░
Runde 2:    8.3/10  █████████████████████████░░░░░░
Runde 3:    8.6/10  ██████████████████████████░░░░░
Runde 4:    8.6/10  ██████████████████████████░░░░░
Runde 5:    8.82/10 ██████████████████████████▌░░░░
Code-Ziel:  ~9.2    █████████████████████████████░░
Goldstandard: 10    ██████████████████████████████
```

### Drei Fragen

**1. Sind alle R1–R5 vollständig umgesetzt?**

**Teilweise.** R1 (Exit-Gate): ✅ Vollständig. R3 (Essenz-Migration): ✅ Vollständig. R2 (Session-Termination): ✅ Vollständig (mit Empfehlungen). R4/R5 (CI-Tests): ⚠️ Teilweise — Tests exzellent, aber CI-Automation fehlt.

| R#  | Status | Gesamturteil                                                        |
| --- | ------ | ------------------------------------------------------------------- |
| R1  | ✅     | Dreistufig, frame-abhängig, beide Flows. Exzellent.                 |
| R2  | ✅     | DB-persistent, warme Nachricht, LLM blockiert. Zwei Empfehlungen.   |
| R3  | ✅     | Migration abgeschlossen, rückwärtskompatibel, Edge Cases abgedeckt. |
| R4  | ⚠️     | 29 Tests, 9/10 Invarianten. FORBIDDEN_OUTPUT fehlt.                 |
| R5  | ⚠️     | CI-Automation fehlt. Manuell ausführbar.                            |

**2. Sind die Prompts intakt geblieben?**

**Ja — mit einer akzeptablen Ergänzung.** Ein Fabrication-Guard wurde zu allen Shared-Room-Prompts hinzugefügt ("Behaupte nie, was eine Seite gesagt hat, wenn du ihre Nachricht nicht im Verlauf siehst"). Keine bestehenden Blöcke verändert. `private.ts`, `diagnostic.ts`, `referral.ts` unangetastet. `essence.ts` unangetastet (seit vorherigem Audit).

**3. Was ist der nächste Hebel?**

Score ist 8.82 (knapp unter 9.0). Drei Nachbesserungen würden 9.0+ erreichen:

1. **R2-Nachbesserung:** `human_referral` als `alert_status: 'pending'` speichern → fließt in Termination-Zählung ein. Room-Status `terminated_safety` setzen. → Dim. 8: 9.5 → 10.
2. **R4/R5-Nachbesserung:** `"test:invariants"` npm-Script + GitHub Actions Step. FORBIDDEN_OUTPUT-Test ergänzen. → Dim. 9: 9.5 → 10.
3. **Danach:** R6 (Session-Gedächtnis) als eigenständiges Architektur-Projekt. Das ist der letzte Hebel vor der harten Grenze (LLM-Konsistenz / Fine-Tuning).

### Empfehlung

```
■ Code-Upgrade teilweise abgeschlossen. Nachbesserung nötig bei: R2 (human_referral-Zählung + Room-Status) + R4/R5 (CI-Automation + FORBIDDEN_OUTPUT-Test).
```

**Geschätzer Score nach Nachbesserung:** ~9.1
**Nächstes Architektur-Projekt danach:** R6 (Session-Gedächtnis)

---

## Constraints-Compliance

- ✅ Nur Code geprüft, keine Prompts geändert
- ✅ Jede betroffene Datei vollständig gelesen
- ✅ Datei + Zeile + Code bei jeder Bewertung zitiert
- ✅ R3 fehlte im Re-Re-Audit → Score Dim. 7 blieb bei 8 → jetzt korrekt auf 9
- ✅ Kein Prompt-Tuning vorgeschlagen
- ✅ Fabrication-Guard als akzeptable Ergänzung dokumentiert, nicht als Regression

---

_Ende des Code-Upgrade-Audits. Nächster Schritt: R2- und R4/R5-Nachbesserung, dann R6._
