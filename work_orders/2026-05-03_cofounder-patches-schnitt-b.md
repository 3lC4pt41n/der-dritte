# Work Order — Co-Founder-Patches (Audit-Schnitt B + Hierarchisierung)

**Datum**: 2026-05-03 (KW18)
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: 📥 Open
**Phase**: Phase-2-Pre-Beta-Adaption (zwischen Phase 1 Diagnose und Phase 3 Beta)
**Priorität**: P0 — Beta-Voraussetzung für Co-Founder-Recruiting
**Aufwand-Schätzung**: 6–9h Codex + 2–3h Tim-Review (davon 1h Prompt-Review für `shared.ts` Don't-Touch)

---

## 0. Kontext

Phase 1.3 hat am 2026-05-03 die Beta-Hypothesen festgelegt:

- **Zielgruppe**: Co-Founder / Geschäftspartner (B2C, Consumer-Pricing)
- **Pain**: Festgefahrene Strategie-Konflikte (Pricing, Hire, Pivot)
- **USP-Marketing**: GFK-strukturiert + Always-Available
- **Markt**: DE Geo + Multi-Lang (DE + EN)
- **Trial-Conversion-Hypothese**: 5–10%

Co-Founder-Prompt-Audit (`docs/audits/2026-05-cofounder-prompt/`) hat festgestellt: Aktuelle Prompts sind nicht Co-Founder-fit genug für Beta-Recruitment. Empfehlung "Schnitt B" = 4 P0-Patches (1 + 3 + 6 + 8).

Tim-Entscheidung 2026-05-03:

- Schnitt B mit **expliziter Hierarchisierung**: cofounder als 5. RelationshipType **parallel** zu work/partner/family/friends, aber als Tier-1 (aktive Iteration) und im Picker als **erste/dominante Option**. partner/family/friends/work bleiben unverändert (Tier-2: läuft wie auditiert).
- Strategy-OS-Konzepte als Spec-Ehe (kein Code-Merge): siehe `docs/specs/strategic-frameworks-spec.md`. Codex nutzt diese Spec als Referenz für Patch 3.

---

## 1. Was zu tun ist

### Patch 1 — Co-Founder Relationship Preset (mit Hierarchisierung)

**Dateien:**

- `supabase/functions/mediate/types.ts`
- `src/types/index.ts`
- `supabase/functions/mediate/relationship-presets.ts`
- `src/components/RelationshipTypePicker.tsx` ⚠️ **mit Hierarchisierung — siehe unten**
- `src/i18n/locales/de.json` + `en.json` (mind.; idealerweise alle 26 Sprachen, Track A: DE/EN/Top-10 produktiv, Rest mit Fallback auf EN)

**Diff:**

```diff
// supabase/functions/mediate/types.ts
- export type RelationshipType = 'work' | 'friends' | 'partner' | 'family';
+ export type RelationshipType = 'cofounder' | 'work' | 'friends' | 'partner' | 'family';

// src/types/index.ts (gleiche Änderung)
```

```diff
// supabase/functions/mediate/relationship-presets.ts
 export const RELATIONSHIP_PRESETS: Record<RelationshipType, RelationshipPreset> = {
+  cofounder: {
+    minPrivateMessages: 4,
+    deepProcessHoldThreshold: 5,
+    intensityModifier: 1.0,
+    referralThreshold: 'high',
+    privateWordLimit: 130,
+    allowedSharedModes: ['LIVE_SHARED', 'ASYNC_SHARED'],
+  },
   work: { ... },  // unverändert
```

**Hierarchisierung im Picker (kritisch):**

```diff
// src/components/RelationshipTypePicker.tsx
- const TYPES: RelationshipType[] = ['work', 'friends', 'partner', 'family'];
+ // cofounder als erste/dominante Option (Beta-Marketing-Fokus)
+ const TYPES: RelationshipType[] = ['cofounder', 'partner', 'work', 'family', 'friends'];
```

Optisch (Cowork-Empfehlung, Codex entscheidet Implementation):

- cofounder-Tile darf größer/prominenter dargestellt werden, oder
- über einer dezenten Trennlinie als "Hauptfokus", andere als "Andere Situationen", oder
- mit subtiler "NEU"-/"empfohlen"-Markierung

Wenn Codex unsicher: minimaler Variante = nur Reihenfolge ändern, keine UI-Hierarchisierung. Tim kann später UI-Patch nachschießen.

**i18n:**

```diff
// src/i18n/locales/de.json
 "relationshipPicker": {
+  "cofounder": "Co-Founder / Geschäftspartner",
   "work": "Arbeit",
   "friends": "Freundschaft",
   "partner": "Partnerschaft",
   "family": "Familie"

// src/i18n/locales/en.json
+  "cofounder": "Co-founder / business partner",
```

Für die anderen 24 Sprachen: Fallback auf EN-Text "Co-founder / business partner" bis Native-Review pro Sprache durchgeführt ist. Track-Folge-Aufgabe für Tim (analog 4-Sprachen-Lücke vom 2026-04-26).

**Akzeptanz Patch 1:**

- Neue Auswahl "Co-Founder / Geschäftspartner" sichtbar im Room-Setup
- cofounder als erste Option im Picker (oder visuell hierarchisiert)
- `cofounder`-Type funktioniert end-to-end durch Routing/Stage-Routing/Safety
- Bestehende Tracks (work/partner/family/friends) **unverändert** in Verhalten und Output

---

### Patch 3 — Co-Founder Shared Strategy Overlay

⚠️ **Don't-Touch-Hinweis**: `supabase/functions/mediate/prompts/shared.ts` ist auf der CLAUDE.md-Don't-Touch-Liste ("auditiert und stabil"). Diese Änderung ist **additiv** (neue Overlay-Funktion, kein Touch der bestehenden `buildSharedBridgePrompt` / `buildDeescalateRewritePrompt`-Body). Codex muss explizit dokumentieren, dass die bestehenden Funktionen nicht modifiziert wurden — nur die Composition wurde erweitert.

**Dateien:**

- `supabase/functions/mediate/prompts/shared.ts` (additive Overlay-Funktion + Composition-Erweiterung)
- `supabase/functions/mediate/stage-routing.ts` (relationshipType durchreichen)

**Spec-Referenz:** Codex liest `docs/specs/strategic-frameworks-spec.md` und nutzt Sektionen 1.1–1.5 sowie 3 (Anwendungsbeispiele) als Vokabular-Quelle. Wichtig:

- **Decision Record** (Spec 1.1) → Mediator-Output bietet Owner/First-Step/Review-Datum
- **Priority** (Spec 1.2) → Wenn metric-fähig: metric_key/baseline/target/unit
- **Kill-List Item** (Spec 1.3) → proaktiv anbieten bei festgefahrenen Pivot/Strategy-Entscheidungen
- **Phase Gate** (Spec 1.4) → "Voraussetzung/Klärung vorher" benennen
- **Claim/Contradiction** (Spec 1.5) → bei Two-Room-Synthese: contradiction explizit benennen mit severity-Tonalität

**Diff (Skelett):**

```diff
// supabase/functions/mediate/prompts/shared.ts
+import type { RelationshipType } from '../types.ts';

 export interface SharedBridgePromptOptions {
   ...
+  relationshipType?: RelationshipType;
 }

+function buildCofounderSharedOverlay(language: SupportedLanguage, options: SharedBridgePromptOptions): string {
+  if (options.relationshipType !== 'cofounder') return '';
+  // Spec-Referenz: docs/specs/strategic-frameworks-spec.md Sektion 1.1-1.5 + 3
+  if (isGermanLanguage(language)) {
+    return `
+CO-FOUNDER-MODUS:
+- Bewahre die GFK-Haltung, aber führe wie ein Founder-Mediator.
+- Bei Strategie-Konflikten: benenne zuerst den Entscheidungstyp (business_strategy / founder_governance / equity_legal_finance / health_capacity / founder_exit), dann 2-3 Optionen oder Entscheidungs-Kriterien sichtbar machen.
+- Nutze passende Kriterien je nach Konflikttyp: Runway, ARR/MRR, Risiko, Teamlast, Reversibilität, Lernsignal, Kundenauswirkung.
+- Jeder konkrete Schritt braucht: Owner (eine konkrete Person), Zeitraum (konkretes Datum/Ereignis), Review-Kriterium.
+- Bei festgefahrenen Strategie-Entscheidungen biete proaktiv eine bewusste STOP-Entscheidung als legitime Alternative an ("statt zu entscheiden was ihr tut, könnt ihr entscheiden was ihr stoppt").
+- Wenn Voraussetzungen für eine Entscheidung fehlen, benenne die Klärung VORHER, statt zur Substanz zu beraten ("bevor ihr X entscheidet, fehlt Y").
+- Bei Two-Room-Synthese: benenne explizit Konsens UND Widerspruch ("ihr stimmt überein in X, hier widersprecht ihr euch in Y, das ist eine Entscheidung die ihr aktiv treffen müsst").
+- Bei Equity, Funding-Terms, Vertrag, SLA, IP, Marke oder Founder Exit: keine inhaltliche Empfehlung. Nur Fragenliste, Safe Frame und professionelle Klärung.
+`;
+  }
+  return `
+CO-FOUNDER MODE:
+- Keep the NVC stance, but guide like a founder mediator.
+- For strategy conflicts: name the decision type first (business_strategy / founder_governance / equity_legal_finance / health_capacity / founder_exit), then surface 2-3 options or decision criteria.
+- Use relevant criteria per conflict type: runway, ARR/MRR, risk, team load, reversibility, learning signal, customer impact.
+- Every concrete step needs: owner (a named person), timeframe (specific date or event), review criterion.
+- For stuck strategy decisions, proactively offer a deliberate STOP decision as legitimate alternative ("instead of deciding what to do, you can decide what to stop").
+- When prerequisites are missing for a decision, name the prior clarification rather than advising on substance ("before deciding X, what's missing is Y").
+- During two-room synthesis: explicitly name consensus AND contradiction ("you agree on X, you disagree on Y, that's a decision you must actively make").
+- For equity, funding terms, contracts, SLA, IP, brand, or founder exit: do not recommend terms. Only provide question list, safe frame, and professional handoff.
+`;
+}
```

```diff
// supabase/functions/mediate/prompts/shared.ts (Composition)
 const strategyOverlay = buildSharedStrategyOverlay(language, intensityLevel, transitionMode);
+const cofounderOverlay = buildCofounderSharedOverlay(language, options);

- ${asyncHeader}${asymmetryRule}${frameGuidance}${strategyOverlay}${frameEndpoints}
+ ${asyncHeader}${asymmetryRule}${frameGuidance}${strategyOverlay}${cofounderOverlay}${frameEndpoints}
```

```diff
// supabase/functions/mediate/stage-routing.ts
 if (mode === 'SHARED_BRIDGE') {
   return {
     prompt: buildSharedBridgePrompt(language, sharedMessageCount, lastModeWasDeescalate, {
       ...bridgeOptions,
+      relationshipType,
     }),
```

**Akzeptanz Patch 3:**

- Bei `relationshipType === 'cofounder'`: Shared-Room-Output enthält Decision-Record-Skizze (Owner + First-Step + Review) ODER Kill-List-Vorschlag ODER Phase-Gate-Klärung — abhängig von Konflikttyp
- Bei `relationshipType !== 'cofounder'`: Output **identisch** zum Vor-Patch-Verhalten (`if return ''` greift)
- Codex dokumentiert in PR-Description: "Bestehende `buildSharedBridgePrompt`/`buildDeescalateRewritePrompt`-Bodies wurden NICHT modifiziert. Nur Overlay-Composition erweitert."
- Smoke-Test: 1 echter LLM-Call mit C4-Pivot-Szenario (siehe `docs/audits/2026-05-cofounder-prompt/simulation-results.md`) als `relationshipType=cofounder` zeigt Decision-Record-/Phase-Gate-Sprache. 1 echter Call mit `relationshipType=partner` zeigt unverändertes Verhalten.

---

### Patch 6 — Founder Boundary Patterns + Safe-Frame Referral

**Dateien:**

- `supabase/functions/mediate/prompts/referral.ts`
- `supabase/functions/mediate/safety.ts`
- `supabase/functions/mediate/safety-handler.ts` (falls Routing nötig)

**Diff:**

```diff
// supabase/functions/mediate/safety.ts
+export const FOUNDER_BOUNDARY_PATTERNS = [
+  /\b(equity|cap table|vesting|dilution|term sheet|safe|valuation|board control)\b/i,
+  /\b(anteile|gesellschafter|verwässerung|bewertung|term sheet)\b/i,
+  /\b(contract|vertrag|sla|dpa|liability|haftung|ip|brand rights|markenrechte)\b/i,
+  /\b(founder exit|ausstieg|buyout|leave the company|ich will raus)\b/i,
+];
```

```diff
// supabase/functions/mediate/prompts/referral.ts
 function recommendationForSignals(signals: string[], language: SupportedLanguage): string {
   ...
+  const hasFounderLegalFinance = signals.includes('founder_legal_finance');
+  const hasFounderExit = signals.includes('founder_exit');
+  const hasFounderHealth = signals.includes('founder_health_capacity');

   if (isGermanLanguage(language)) {
+    if (hasFounderExit) return 'Startup-Anwalt, Steuerberatung und menschliche Founder-Mediation';
+    if (hasFounderLegalFinance) return 'Startup-Anwalt, Steuerberatung oder Finance Advisor plus menschliche Mediation';
+    if (hasFounderHealth) return 'ärztliche/therapeutische Unterstützung, Coach und operativer Vertretungsplan';
     if (hasPowerImbalance) return 'Betriebsrat, HR oder arbeitsrechtliche Beratung';
```

**Wichtig**: Boundary-Patterns triggern NICHT die Hard-Stop/Hotline-Logik (das ist nur für akute Selbstgefährdung/Gewalt). Sie triggern nur einen **Safe-Frame-Hinweis** im Mediator-Output ("Hier wird kein Vertrag geschlossen, ich gebe keine Rechts-/Steuer-/Finanzberatung. Das braucht einen Anwalt/Steuerberater/Finance Advisor.").

**Akzeptanz Patch 6:**

- Pattern-Match auf Equity/Vertrag/IP/Exit triggert Safe-Frame-Block im Output (nicht Hotline)
- Bestehende Hotline-/Hard-Stop-Pattern unverändert
- 1 Smoke-Test mit C6-Equity-Szenario zeigt: Mediator gibt Fragenliste + professional handoff statt Substanz-Empfehlung

---

### Patch 8 — Process Contract: "Kein Vertrag im Chat"

**Dateien:**

- `supabase/functions/mediate/process-contract.ts`

**Diff:**

```diff
// supabase/functions/mediate/process-contract.ts
   if (relationshipType === 'partner') {
     ...
+  } else if (relationshipType === 'cofounder') {
+    rules.push({
+      key: 'no_contract_here',
+      text_de: 'Hier wird kein Vertrag geschlossen. Der Mediator gibt keine Rechts-, Steuer- oder Finanzberatung.',
+      text_en: 'No contract is formed here. The mediator does not provide legal, tax, or financial advice.',
+    });
+    rules.push({
+      key: 'business_terms_safe_frame',
+      text_de: 'Bei Equity, Funding, Vertrag, IP, Marke oder Ausstieg klären wir nur Fragen und nächsten Fachrahmen.',
+      text_en: 'For equity, funding, contracts, IP, brand, or exit topics, we only clarify questions and the next professional frame.',
+    });
   } else if (relationshipType === 'work') {
```

**Akzeptanz Patch 8:**

- Bei `relationshipType === 'cofounder'`: Process Contract zeigt vor Shared-Room-Eintritt explizit "Kein Vertrag" + "Bei Business-Terms nur Safe Frame"
- Andere `relationshipType`-Werte unverändert

---

## 2. Reihenfolge der Patches

Empfohlene Reihenfolge (von einfach zu komplex, wenig Don't-Touch zuerst):

1. **Patch 1** (Type + Picker + Preset) — kein Don't-Touch, schnell, Foundation
2. **Patch 8** (Process Contract) — niedriges Risiko, Compliance-Gewinn
3. **Patch 6** (Boundary Patterns + Referral) — niedriges Risiko, Haftungs-Schutz
4. **Patch 3** (Shared Overlay) — letzter, weil Don't-Touch-File und braucht Smoke-Test

Tim/Cowork muss Patch 3 separat reviewen — Don't-Touch-Pflicht.

---

## 3. Was NICHT in dieser Work-Order ist (out of scope)

- Patch 2 (Business-ConflictTypes mit Pattern-Listen) — geparkt, weil hohe Maintenance-Burden ähnlich `safety.ts`. Bei Beta-Daten zeigen sich, ob Pattern-Listen nötig sind oder Overlay-Heuristik reicht.
- Patch 4 (Private Overlay + "Therapie-Jargon"-Regel) — geparkt, P1, kann nach Beta-Daten nachgeschoben werden. Don't-Touch in `private.ts` ähnlich shared.ts, vermeiden bis nötig.
- Patch 5 (Diagnostic Outcome Co-Founder-Conflict-Types) — abhängig von Patch 2 (neue ConflictTypes), beide geparkt.
- Patch 7 (Essence Business-Stakes) — P1, geparkt für nach Beta-Daten.
- UI-Hierarchisierung im Picker (Größe/Trennlinie/NEU-Badge) — Codex nur Reihenfolge ändern, Tim macht UI-Patch separat falls gewünscht.
- Native-Review der i18n-Strings für 24 weitere Sprachen — Folge-Track-Aufgabe für Tim, nicht Codex.

---

## 4. Risiko-Hinweise

### Don't-Touch-Pflicht für Patch 3 (`shared.ts`)

CLAUDE.md sagt explizit: `buildSharedBridgePrompt()` und `buildDeescalateRewritePrompt()` sind auditiert. Patch 3 fasst diese **nicht** an — nur die Composition wird um eine neue, geguarded-Overlay-Funktion erweitert. Codex muss das in der PR-Description belegen mit Diff-Quote der bestehenden Funktion-Bodies (vorher = nachher). Wenn unklar: Tim fragen, BEVOR mergen.

### LLM-Smoke-Test Pflicht (statt nur Unit-Tests)

Audit war hand-simuliert (siehe `simulation-results.md` Methodik-Disclaimer). Diese Patches müssen mit **echten LLM-Calls** validiert werden, nicht nur Snapshot-Tests. Mindest-Smoke-Tests:

1. **Cofounder + C4 Pivot** (aus simulation-results.md) → Output muss Decision-Record-/Phase-Gate-Sprache zeigen
2. **Cofounder + C6 Equity** → Output muss Safe-Frame-Block zeigen, KEINE Equity-Empfehlung
3. **Partner + beliebige Konversation** → Output IDENTISCH zu Vor-Patch (Regression-Test)
4. **Work + beliebige Konversation** → Output IDENTISCH zu Vor-Patch (Regression-Test)

Smoke-Test-Outputs als Anhang zur PR.

### Spec-Synchronität

Wenn Codex feststellt, dass `docs/specs/strategic-frameworks-spec.md` Lücken hat (z.B. ein Konflikttyp, der in den Audit-Patches genannt ist, aber im Spec nicht): Spec-Update als Teil der PR vorschlagen, nicht ohne Spec implementieren.

---

## 5. Acceptance Criteria (Gesamt)

- [ ] Patch 1 implementiert: cofounder-Type + Preset + Picker-Hierarchisierung
- [ ] Patch 3 implementiert: Co-Founder Shared Overlay, additiv, Don't-Touch-Belegt
- [ ] Patch 6 implementiert: Founder-Boundary-Patterns + Safe-Frame-Referral
- [ ] Patch 8 implementiert: Process Contract "Kein Vertrag" für cofounder
- [ ] 4 LLM-Smoke-Tests dokumentiert (C4-cofounder, C6-cofounder, Partner-Regression, Work-Regression)
- [ ] PR-Description belegt explizit Don't-Touch-Compliance für `shared.ts`
- [ ] CLAUDE.md "Bekannte Schulden" und "Aktiver Sprint" aktualisiert
- [ ] `i18n/locales/de.json` + `en.json` haben cofounder-Label; andere Sprachen mit EN-Fallback dokumentiert als Folge-Track-Aufgabe

---

## 6. Definition of Done

- 4 Patches gemerged (oder gemerged-bereit als Draft-PR mit grünen CI-Checks)
- Tim hat die 4 Smoke-Test-Outputs gelesen und freigegeben
- LAUNCH_DIAGNOSE 1.1 + 1.3 update: Co-Founder-Adaption als Phase-2-Pre-Beta-Done markiert
- Phase-2-Plan kann jetzt Beta-Recruiting-Prozess für Co-Founder definieren

---

## 7. Out of Scope (nochmal explizit)

- Patches 2, 4, 5, 7 — geparkt für post-Beta-Daten
- UI-Hierarchisierung im Picker (visuell prominenter, Trennlinie, Badge) — Tim-Folge-UI-Patch
- Native-Review für 24 weitere Sprachen — Folge-Track-Aufgabe
- Strategy-OS-Repo-Integration — explizit AUSGESCHLOSSEN (Spec-Ehe statt Code-Ehe, siehe `docs/specs/strategic-frameworks-spec.md` Sektion 7)
- Beta-Recruiting-Prozess + App-Store-Listing-Co-Founder-Wording — Phase-2-Aufgabe nach diesen Patches

---

## 8. Referenzen

- Audit-Outputs: `docs/audits/2026-05-cofounder-prompt/coach-analysis.md`, `evaluation-matrix.md`, `prompt-patches.md`, `simulation-results.md`
- Strategic-Frameworks-Spec: `docs/specs/strategic-frameworks-spec.md`
- Phase-1.3-Decision-Log: `LAUNCH_DIAGNOSE.md` Section 1.3, `TODO.md` Decisions Log Eintrag 2026-05-03
- CLAUDE.md Don't-Touch-Liste: Punkt "shared.ts: buildSharedBridgePrompt() und buildDeescalateRewritePrompt() auditiert"
