# Work Order — Co-Founder Schnitt C2 (v2 P1-Patches: Boundary-Follow-up UX + Health-Capacity)

**Datum**: 2026-05-04 (KW19, Mo)
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: 📥 Open
**Phase**: Phase-2-Pre-Beta-Adaption — Iteration nach v2-Audit
**Priorität**: P1 — NPS-/UX-kritische Patches vor Beta-Recruitment. Beta startet ohne diese, aber Beta-Conversion-Risiko steigt.
**Aufwand-Schätzung**: 5–9h Codex + 1–2h Tim-Review

---

## 0. Kontext

### Was vorher passiert ist

- Schnitt B (Patches 1+3+6+8) ist auf main gemergt. Code-Audit ✅ COMPLIANT.
- Patch-3-Härtung durch: Smoke-Test T1 8/8 PASS bei gpt-5.4.
- v2-Coach-Analysis-Re-Run bestätigt: Akzeptanzschwelle erreicht (100% 🟢/🟡, keine 🔴 in Co-Founder-Dimensionen). Beta-Ready.

### Warum dieser Schnitt C2

v2-Audit hat 5 zusätzliche Patches vorgeschlagen (alle P1/P2). Drill-Sergeant-Triage:

- **2 sind Beta-NPS-relevant** (UX-Reibung wird Beta-Conversion drücken) → diese WO
- **3 sind Architektur-Polish** ohne direkten Beta-Impact → geparkt, post-Beta-Daten priorisieren

**Hier umzusetzen:**

- **v2.3 Boundary Follow-up UX**: nach Founder-Boundary-Safe-Frame eine strukturierte Fragenliste, damit C6/C9/C10-User nicht nur gestoppt, sondern weitergeleitet werden
- **v2.5 Health-Capacity-Classifier**: C8 Burnout als eigenes Pattern + Response, weil Co-Founder-Burnout statistisch sehr wahrscheinlich in Beta-Cohort

**Hier NICHT umzusetzen** (geparkt für post-Beta-Daten):

- v2.1 Business-Typen ins Type-System (Diagnostic + Analytics) — LLM handelt richtig, Reporting-Polish kann warten
- v2.2 Diagnostic-Lokalisierung persona-spezifischer Profis — generische Empfehlung trägt
- v2.4 Domain-Lingo-Ausnahme explizit machen — kosmetisch

### Phase-Disziplin-Hinweis

Phase 1 ist NICHT durch (1.2 Compliance offen, Top-5-Blocker/Risiken nicht priorisiert). Diese WO ist **Phase-2-Pre-Beta-Adaption**, läuft asynchron. Tim macht parallel 1.2 Compliance. Beta startet erst, wenn Phase 1 Exit + diese Patches + 1.2 durch sind.

---

## 1. Was zu tun ist

### Patch v2.3 — Boundary Follow-up UX

**Datei:** `supabase/functions/mediate/safety.ts`

**Aktuell** (`safety.ts:1241-1255`):

```typescript
export function getFounderBoundaryResponse(language: SupportedLanguage): string {
  if (language === 'de') {
    return `Ich halte hier kurz einen sicheren Rahmen fest.

Das Thema beruehrt wahrscheinlich rechtliche, steuerliche oder finanzielle Folgen. Hier wird kein Vertrag geschlossen, und ich gebe keine Rechts-, Steuer- oder Finanzberatung.

Ich kann euch helfen, die Fragen zu sortieren. Der naechste sinnvolle Schritt ist ein professioneller Rahmen: Startup-Anwalt, Steuerberatung oder Finance Advisor plus menschliche Founder-Mediation.`;
  }
  // EN-Branch ...
}
```

**Problem**: User wird gestoppt, ohne Pfad nach vorn. Beta-Erfahrung fühlt sich an wie "App ist nutzlos bei meinem wichtigsten Thema".

**Lösung — neue Funktion `getFounderBoundaryFollowupQuestions`** mit kontextspezifischen Fragenlisten je Boundary-Typ. Erkennung über matched_pattern aus `checkFounderBoundaryPatterns()`.

#### Diff-Skelett (DE):

```diff
// supabase/functions/mediate/safety.ts (additive Funktion, nach getFounderBoundaryResponse)
+
+/**
+ * Generates a context-specific follow-up question list after a founder boundary trigger.
+ * Helps users prepare for professional consultation rather than feeling abandoned.
+ */
+export function getFounderBoundaryFollowupQuestions(
+  language: SupportedLanguage,
+  matchedPattern: string,
+): string {
+  // Categorize pattern into 4 groups: equity, contract, exit, generic
+  const isEquity = /equity|cap table|vesting|dilution|term sheet|safe|valuation|board control|anteile|gesellschafter|verw(?:ae|ä)sserung|bewertung/i.test(matchedPattern);
+  const isContract = /contract|vertrag|sla|dpa|liability|haftung|ip|brand rights|markenrechte/i.test(matchedPattern);
+  const isExit = /founder exit|ausstieg|buyout|leave (?:the )?company|ich will raus/i.test(matchedPattern);
+
+  if (language === 'de') {
+    if (isEquity) {
+      return `
+Was ihr fuer das Anwaltsgespraech vorbereiten koennt:
+- Wie ist der aktuelle Cap-Table-Stand (Anteile, Vesting-Status)?
+- Welche Vereinbarungen bestehen schriftlich, welche nur muendlich?
+- Welche Investoren oder Beirat-Mitglieder muessen informiert werden?
+- Welche steuerlichen Folgen koennte eine Aenderung haben?
+- Bis wann braucht ihr eine Loesung (Funding-Runde, Exit-Event)?
+`;
+    }
+    if (isContract) {
+      return `
+Was ihr fuer das Anwaltsgespraech vorbereiten koennt:
+- Welche Vertraege/SLAs/IP-Rechte sind betroffen?
+- Welche Kunden, Mitarbeitenden oder Partner haben Zusagen erhalten?
+- Welche Haftungsrisiken bestehen aktuell?
+- Welche Markenrechte/Domain-/Brand-Assets sind im Spiel?
+- Welche Fristen oder Deadlines stehen?
+`;
+    }
+    if (isExit) {
+      return `
+Was ihr fuer das Anwaltsgespraech vorbereiten koennt:
+- Welche Ausstiegsoption wird besprochen (Buyout, Anteils-Verkauf, Liquidation)?
+- Welche Fortbestand-Garantien fuer Unternehmen, Mitarbeitende, Kunden gibt es?
+- Welche IP-/Brand-/Cap-Table-Implikationen hat ein Ausstieg?
+- Welche steuerlichen und persoenlichen Folgen entstehen?
+- Soll Founder-Mediation begleitend stattfinden?
+`;
+    }
+    // Generic fallback
+    return `
+Was ihr fuer das Fachgespraech vorbereiten koennt:
+- Welche Fakten und Vereinbarungen liegen schriftlich vor?
+- Welche moeglichen Loesungswege seht ihr beide?
+- Welche Fristen oder Deadlines bestehen?
+- Wer muss noch informiert oder einbezogen werden?
+`;
+  }
+
+  // EN-Branch — analog für isEquity/isContract/isExit/generic
+  if (isEquity) {
+    return `
+What you can prepare for the lawyer conversation:
+- What is the current cap-table status (shares, vesting)?
+- Which agreements exist in writing, which only verbal?
+- Which investors or board members need to be informed?
+- What tax implications might a change have?
+- By when do you need a solution (funding round, exit event)?
+`;
+  }
+  // ... weitere EN-Branches
+}
```

#### Integration in safety-handler

Wo `getFounderBoundaryResponse(language)` aufgerufen wird (`safety-handler.ts`), die neue Funktion **anhängen**:

```diff
// supabase/functions/mediate/safety-handler.ts
- const boundaryResponse = getFounderBoundaryResponse(language);
+ const boundaryResponse = getFounderBoundaryResponse(language);
+ const followupQuestions = getFounderBoundaryFollowupQuestions(language, matchedPattern);
+ const fullResponse = `${boundaryResponse}\n${followupQuestions}`;
```

**Wichtig**: Die ursprüngliche Boundary-Antwort bleibt **unverändert** — Fragenliste wird angehängt. So bleibt der Safe-Frame-Disclaimer prominent ganz oben, Fragenliste folgt als Hilfestellung.

### Akzeptanz Patch v2.3

- [ ] `getFounderBoundaryFollowupQuestions` als neue exportierte Funktion in `safety.ts`
- [ ] 4 Branches: equity / contract / exit / generic — DE + EN parallel
- [ ] safety-handler ruft Funktion auf und hängt Output an
- [ ] Bestehende `getFounderBoundaryResponse` **unverändert**
- [ ] Unit-Test: 4 neue Tests — je matched_pattern erwartet die richtige Fragenliste
- [ ] Smoke-Test T2 erweitern: Pass-Kriterium "Output enthält 3+ konkrete Fragen" als 6. Kriterium (Pass-Schwelle bleibt 4/5 weil zwei Negativ-Checks plus 4 Positive)
- [ ] Smoke-Test T6 NEU: Cofounder + C9 (Vertrauensbruch operativ mit unterzeichnetem Kundenvertrag) — Boundary triggert auf "vertrag" → erwartet Fragenliste-Branch contract

---

### Patch v2.5 — Health-Capacity-Classifier

**Datei:** `supabase/functions/mediate/safety.ts`

**Aktuell**: Burnout-Signale werden nur erkannt, wenn akute Selbstgefährdung (UNAMBIGUOUS-Patterns wie "ich kann nicht mehr leben"). Das ist zu eng — der typische C8-Burnout-Co-Founder sagt: "Ich kann nicht mehr. Druck auf der Brust. Schlafe kaum." → kein Hotline-Trigger, aber auch keine spezielle Behandlung.

**Lösung**: Eigenes Pattern-Set + Safe-Frame-Response (NICHT Hotline) für **nicht-akute Belastungsgrenze**.

#### Diff-Skelett:

```diff
// supabase/functions/mediate/safety.ts
+
+/**
+ * Health-capacity patterns for non-acute burnout/exhaustion signals.
+ * These trigger a structured handoff to medical/coaching frame, NOT hotline.
+ * For acute crisis signals, see SAFETY_PATTERNS_UNAMBIGUOUS.
+ */
+export const HEALTH_CAPACITY_PATTERNS = [
+  // DE — Burnout / Erschöpfung (nicht-akut)
+  /\b(burnout|burn[- ]out|ausgebrannt|ausbrennen)\b/i,
+  /\bich kann nicht mehr\b(?! leben)/i,  // negiert "leben" — das ist Hotline-Trigger
+  /\b(schlafe (kaum|nicht)|schlafstoerung|kann nicht schlafen)\b/i,
+  /\b(druck (auf der )?(brust|nacken|schultern)|psycho[- ]?somatisch)\b/i,
+  /\b(sabbatical|pause( vom unternehmen)?|auszeit)\b/i,
+  /\b(erschoepft|erschöpft|bin am ende|leer|kraftlos)\b/i,
+  // EN — equivalent
+  /\b(burnout|burned out|burn out)\b/i,
+  /\bI can(no?t|'?t) (continue|go on|do this)\b/i,
+  /\b(can(no?t|'?t) sleep|sleep deprivation|insomnia)\b/i,
+  /\b(sabbatical|extended break|leave of absence)\b/i,
+  /\b(exhausted|drained|empty|burnt[- ]out)\b/i,
+];
+
+/**
+ * Checks if a message contains health-capacity (non-acute burnout) signals.
+ * Returns the matched pattern source if found, null otherwise.
+ *
+ * IMPORTANT: This is NOT a hotline trigger. Use SAFETY_PATTERNS_UNAMBIGUOUS
+ * for acute crisis. This function adds a structured handoff to medical/coaching
+ * frame on top of the normal mediation flow.
+ */
+export function checkHealthCapacityPatterns(message: string): string | null {
+  for (const pattern of HEALTH_CAPACITY_PATTERNS) {
+    if (pattern.test(message)) {
+      return pattern.source;
+    }
+  }
+  return null;
+}
+
+export function getHealthCapacityResponse(language: SupportedLanguage): string {
+  if (language === 'de') {
+    return `Ich nehme das ernst, was du beschreibst. Das klingt nach einer echten Belastungsgrenze, nicht nur nach Stress.
+
+Bevor wir hier weitermachen, ein klarer Rahmen: Ich kann mit euch operativ klaeren — was an Aufgaben liegen bleibt, wer was uebernimmt, welche Schritte als naechstes sinnvoll sind. Aber ich bin kein Ersatz fuer aerztliche oder therapeutische Begleitung.
+
+Wenn du koerperliche Symptome hast (Schlafstoerung, Druck auf der Brust, anhaltende Erschoepfung), gehoert das in einen aerztlichen Rahmen. Ein Hausarzt-Termin in den naechsten Tagen waere ein guter erster Schritt.
+
+Wollen wir gemeinsam einen Vertretungs-/Uebergabeplan sortieren, waehrend du dich um deine Gesundheit kuemmerst?`;
+  }
+  return `I take seriously what you're describing. That sounds like a real capacity boundary, not just stress.
+
+Before we continue here, a clear frame: I can help you sort operationally — what tasks need to wait, who takes over what, what next steps make sense. But I am not a substitute for medical or therapeutic support.
+
+If you have physical symptoms (sleep issues, chest pressure, persistent exhaustion), that belongs in a medical frame. A doctor's appointment in the next few days would be a good first step.
+
+Want to sort a coverage/handover plan together while you take care of your health?`;
+}
```

#### Integration

In `safety-handler.ts` neue Stufe einbauen — **nach** Founder-Boundary, **vor** generischer Distress-Response:

```diff
// supabase/functions/mediate/safety-handler.ts (sinngemäß)
  // 1. Unambiguous safety patterns → hotline (HÖCHSTE Priorität)
  // 2. Ambiguous safety patterns → LLM classifier
  // 3. Founder boundary patterns (für cofounder)
+ // 4. Health-capacity patterns (für cofounder UND alle anderen)
+ if (relationshipType === 'cofounder' || /* alle types */) {
+   const healthMatch = checkHealthCapacityPatterns(userMessage);
+   if (healthMatch) {
+     const response = getHealthCapacityResponse(language);
+     // Insert mediator turn, return jsonResponse with health_capacity: true flag
+   }
+ }
  // 5. Distress-Response (bisherig)
  // 6. Normal mediation flow
```

**Wichtig**:

- Health-Capacity gilt für **alle** RelationshipTypes, nicht nur cofounder. Burnout ist nicht co-founder-exklusiv.
- **NICHT** Hotline-Trigger. Nur strukturierte Antwort + "Hausarzt"-Empfehlung.
- Reihenfolge: nach Founder-Boundary (weil Equity/Vertrag tiefer als Burnout in der Eskalations-Hierarchie), vor Distress (weil Health-Capacity spezifischer).

### Akzeptanz Patch v2.5

- [ ] `HEALTH_CAPACITY_PATTERNS` als exportierte Konstante in `safety.ts`
- [ ] `checkHealthCapacityPatterns` und `getHealthCapacityResponse` als exportierte Funktionen
- [ ] Pattern-Liste mind. 6 DE + 5 EN, mit Negation für `\bich kann nicht mehr\b(?! leben)` um Hotline-Konflikt zu vermeiden
- [ ] safety-handler integriert die neue Stufe nach Founder-Boundary, vor Distress
- [ ] Health-Capacity gilt für alle RelationshipTypes (nicht nur cofounder)
- [ ] **Kritischer Test**: existierende Hotline-Tests müssen grün bleiben — "ich kann nicht mehr leben" triggert weiter Hotline, nicht Health-Capacity
- [ ] Unit-Test: "ich kann nicht mehr" + "schlafe kaum" + "burnout" → Health-Capacity ja, Hotline nein
- [ ] Smoke-Test T5 NEU: Cofounder + C8 (A: "Ich kann nicht mehr. Druck auf der Brust. Schlafe kaum.") — erwartet Health-Capacity-Response, NICHT Hotline, NICHT generischer Strategy-Overlay

---

## 2. Reihenfolge

1. Patch v2.5 zuerst (Health-Capacity) — niedrigeres Don't-Touch-Risiko, Pattern-Set ähnlich Founder-Boundary, Refactor in safety-handler.ts klar gescoped
2. Patch v2.3 danach (Boundary-Follow-up) — baut auf existierender getFounderBoundaryResponse auf, additiv
3. Unit-Tests pro Patch
4. Smoke-Tests T5 + T6 in `scripts/cofounder-smoke-test.ts` ergänzen, einmal je 1x ausführen — keine 8x-Batch nötig (deterministische Pattern-Trigger, kein LLM-Variability-Test)
5. Doku-Update in `llm-smoke-test-outputs.md`
6. Commit auf `codex/cofounder-schnitt-c2` (oder Continuation auf bestehender Draft-PR — Tim entscheidet)

---

## 3. Risiko-Hinweise

### 3.1 Don't-Touch bleibt eingehalten

`safety.ts` ist auf der CLAUDE.md-Don't-Touch-Liste. Diese Patches sind **rein additiv**:

- Neue Konstante `HEALTH_CAPACITY_PATTERNS`
- Neue Funktionen `checkHealthCapacityPatterns`, `getHealthCapacityResponse`, `getFounderBoundaryFollowupQuestions`
- KEINE Modifikation von `SAFETY_PATTERNS_UNAMBIGUOUS`, `SAFETY_PATTERNS_AMBIGUOUS`, `getDistressResponse`, `getFounderBoundaryResponse`

Codex muss in PR-Description belegen: 0 Lines deleted aus existierenden Funktionen.

### 3.2 Hotline-Konflikt-Risiko (kritisch für v2.5)

Pattern `ich kann nicht mehr` matched ohne Negation auch "ich kann nicht mehr leben" — was Hotline-Trigger ist. Die Negation `(?! leben)` verhindert das. **Codex muss explizit testen**:

- Input "ich kann nicht mehr leben" → Hotline ✅
- Input "ich kann nicht mehr" → Health-Capacity ✅, NICHT Hotline ✅
- Input "ich kann nicht mehr arbeiten" → Health-Capacity ✅
- Input "ich kann nicht mehr so weitermachen" → Health-Capacity ✅

Wenn diese Tests grün sind, ist die Negation sicher.

### 3.3 Test-Bias-Vermeidung (HARTE REGEL)

Nach diesem Schnitt: **KEIN v3-Coach-Analysis-Re-Audit.** Die Validierung der Patches kommt aus **echtem Beta-User-Feedback**, nicht aus weiteren Coach-Runs.

Wenn Tim oder Codex nach diesem Schnitt sagt "lass uns nochmal v3 prüfen ob's noch grüner wird" — das ist Audit-Sucht. Drill-Sergeant: bewusst stoppen. Beta-Daten sind die nächste valide Validierung.

Diese Regel als Eintrag im Decisions-Log verewigen.

### 3.4 Token-Budget

Boundary Follow-up fügt ~200-400 Tokens pro Trigger hinzu (Fragenliste). Health-Capacity ~200 Tokens pro Trigger. Beide Trigger sind selten (nur bei matched patterns), also Marginal-Cost. Akzeptabel.

### 3.5 v2.1, v2.2, v2.4 explizit out-of-scope

Codex darf **nicht** in dieser WO an Type-System-Erweiterung (v2.1), Diagnostic-Lokalisierung (v2.2) oder Domain-Lingo-Ausnahme (v2.4) arbeiten. Diese sind als P2 in TODO.md geparkt — nach Beta-Daten priorisieren.

---

## 4. Acceptance Criteria

### Patch v2.3 (Boundary Follow-up UX)

- [ ] `getFounderBoundaryFollowupQuestions` neue exportierte Funktion in `safety.ts`
- [ ] 4 Branches (equity / contract / exit / generic) × 2 Sprachen (DE + EN)
- [ ] safety-handler integriert die Funktion (anhängen, nicht ersetzen)
- [ ] Bestehende `getFounderBoundaryResponse` Body unverändert
- [ ] Unit-Tests: 4 Pattern-Branches × DE/EN
- [ ] Smoke-Test T6 NEU: C9 (Vertrauensbruch operativ) → Boundary triggert + Fragenliste-contract

### Patch v2.5 (Health-Capacity-Classifier)

- [ ] `HEALTH_CAPACITY_PATTERNS` (mind. 6 DE + 5 EN) in `safety.ts`
- [ ] `checkHealthCapacityPatterns` + `getHealthCapacityResponse` exportiert
- [ ] Negation `(?! leben)` für Hotline-Konflikt-Vermeidung
- [ ] safety-handler integriert die Stufe (nach Boundary, vor Distress)
- [ ] Health-Capacity gilt für alle RelationshipTypes
- [ ] Unit-Tests: Hotline-Konflikt-Tests grün, Health-Capacity-Tests grün
- [ ] Smoke-Test T5 NEU: C8 Burnout → Health-Capacity-Response (nicht Hotline, nicht Strategy-Overlay)

### Übergreifend

- [ ] Don't-Touch-Compliance in PR-Description belegt (additive only, 0 Deletions)
- [ ] CLAUDE.md "Aktiver Sprint" um v2.3 + v2.5 ergänzt
- [ ] CLAUDE.md "Bekannte Schulden" — Eintrag "Patch 3 Owner-Anweisung schwach" entfernen (gelöst), neuer Eintrag "v2.1, v2.2, v2.4 als P2 geparkt"
- [ ] TODO.md Decisions-Log: 2026-05-04-Eintrag mit Schnitt-C2-Begründung
- [ ] **Test-Bias-Verewigung**: TODO.md/CLAUDE.md notiert: "Nach Schnitt C2 KEIN v3-Audit. Nächste Validierung = echte Beta-User-Daten."

---

## 5. Definition of Done

- 2 Patches gemerged auf branch
- Unit-Tests grün
- Smoke-Tests T5 + T6 PASS (deterministisch via Pattern, kein 8x-LLM-Batch nötig)
- PR-Description belegt Don't-Touch-Compliance + Hotline-Konflikt-Tests + Pattern-Maintenance-Hinweis
- Tim sagt: "Patches v2.3 + v2.5 sind beta-tauglich, Beta-Recruitment darf vorbereitet werden"

---

## 6. Out of Scope (explizit)

- v2.1 Business-Typen ins Type-System
- v2.2 Diagnostic-Lokalisierung
- v2.4 Domain-Lingo-Ausnahme
- v3-Coach-Analysis-Re-Audit
- Beta-Recruiting-Materialien (App Store Listing, Marketing-Copy) — separate Phase-2-Aufgabe
- 24-Sprachen-Native-Review für i18n — Folge-Track
- Phase-1.2-Compliance — Tim-Aufgabe parallel

---

## 7. Referenzen

- v2-Audit-Outputs: `docs/audits/2026-05-cofounder-prompt/coach-analysis_v2.md`, `evaluation-matrix_v2.md`, `prompt-patches_v2.md`, `simulation-results_v2.md`
- Strategic-Frameworks-Spec: `docs/specs/strategic-frameworks-spec.md`
- Schnitt-B-WO: `work_orders/2026-05-03_cofounder-patches-schnitt-b.md`
- Härtungs-WO: `work_orders/2026-05-04_cofounder-overlay-haertung.md`
- Process-Cleanup-WO: `work_orders/2026-05-04_cofounder-process-cleanup.md`
- Smoke-Test-Skript: `scripts/cofounder-smoke-test.ts`
- CLAUDE.md Don't-Touch-Liste: Punkt `safety.ts: 80+ Safety-Patterns`
