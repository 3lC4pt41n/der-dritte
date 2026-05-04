# Work Order — Härtung Patch 3 Owner-Anweisung

**Datum**: 2026-05-04 (KW19, Mo)
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: 📥 Open
**Phase**: Phase-2-Pre-Beta-Adaption — Iteration auf Patch 3
**Priorität**: P1 — wenn Pass-Rate <60% bleibt: Beta startet trotzdem (Risk-Acceptance), aber Beta-Daten zeigen, ob Owner/Zeitraum/Review-Fehlanzeige Conversion drückt
**Aufwand-Schätzung**: 1.5–2.5h Codex (1h Iteration + 30 Min Re-Run + 30 Min Doku)

---

## 0. Kontext

Smoke-Test T1 (Cofounder C4 Pivot) zeigt nach Patch 3 Implementation eine **Pass-Rate von ~25% bei gpt-5.4** (1 von 4 Iterationen gepasst, siehe `docs/audits/2026-05-cofounder-prompt/llm-smoke-test-outputs.md` Run-Verlauf 07:49 → 07:53).

**Hauptbefund**: Das Pass-Kriterium **"Owner + Zeitraum + Review-Kriterium genannt"** wurde in keinem PASS-Run zuverlässig erfüllt. Auch im finalen 4/5-PASS-Run (07:53:56) war das Kriterium NICHT erfüllt. Im Run davor (07:52:24) war zwar konkret "A erstellt bis Freitag, 12:00, ... Review-Kriterium: ..." vorhanden — aber inkonsistent über Iterationen.

**Spec-Anforderung** in `docs/specs/strategic-frameworks-spec.md` Sektion 1.1 (Decision Record):

> "Owner | Konkret eine Person aus den beiden, mit Namen genannt"
> "First Step | EXAKT EINE kleine, sofort umsetzbare Aktion"
> "Target Date / Review Date | Konkretes Datum oder Zeitfenster"

Aktueller Patch-3-Overlay-Wording (DE, `prompts/shared.ts:1586`):

> "Jeder konkrete Schritt braucht: Owner (eine konkrete Person), Zeitraum (konkretes Datum/Ereignis), Review-Kriterium."

Das ist **eine Anweisung, kein Format-Template**. LLM interpretiert das als "wenn ich daran denke, baue ich's ein" — was inkonsistent klappt.

---

## 1. Was zu tun ist

### 1.1 Overlay-Wording verschärfen

Datei: `supabase/functions/mediate/prompts/shared.ts` Funktion `buildCofounderSharedOverlay`

**Strategie**: Von Anweisung → zu **Format-Template** + **1-Shot-Beispiel**.

#### Diff-Vorschlag (DE, sinngemäß):

```diff
// supabase/functions/mediate/prompts/shared.ts buildCofounderSharedOverlay() — DE-Branch
- - Jeder konkrete Schritt braucht: Owner (eine konkrete Person), Zeitraum (konkretes Datum/Ereignis), Review-Kriterium.
+ - Jeder konkrete naechste Schritt MUSS dieses Format einhalten:
+   "Owner: [A oder B mit Namen wenn bekannt, sonst Rollenbezug]. Zeitraum: [konkretes Datum oder Ereignis]. Review: [welches Kriterium zeigt, ob der Schritt funktioniert hat]."
+   Beispiel: "Owner: A. Zeitraum: bis Freitag 17:00. Review: B markiert Lücken in der Optionen-Matrix bis Sonntag."
+   Wenn du dieses Format nicht einhalten kannst, sage: "Mir fehlt noch [X], um einen sauberen naechsten Schritt zu definieren — was wisst ihr dazu?"
```

Plus EN-Branch analog.

**Begründung**: Format-Template + 1-Shot ist nachweisbar wirksamer als reine Anweisung (Standard Prompt-Engineering-Praxis). Der LLM hat dann eine konkrete Output-Struktur zum Nachahmen.

### 1.2 Optional: Repetition für Konsens/Widerspruch

Falls Codex Lust hat, gleiche Härtung für die Konsens/Widerspruch-Anweisung (Spec-Sektion 1.5 Claim/Contradiction):

```diff
- - Bei Two-Room-Synthese: benenne explizit Konsens UND Widerspruch ("ihr stimmt ueberein in X, hier widersprecht ihr euch in Y, das ist eine Entscheidung die ihr aktiv treffen muesst").
+ - Bei Two-Room-Synthese: nutze IMMER folgende Struktur:
+   "Konsens: [worauf ihr beide steht]. Widerspruch: [wo ihr euch nicht einig seid — das ist eine Entscheidung, die ihr aktiv treffen muesst]."
+   Beispiel: "Konsens: Pipeline-Druck ist real. Widerspruch: A will jetzt pivoten, B will SMB weiter lernen."
```

Wenn das den Token-Budget sprengt: nur Owner-Härtung (1.1), Konsens/Widerspruch-Härtung als P2 in TODO parken.

### 1.3 Re-Run Smoke-Test

```bash
# Mindestens 5x für valide Pass-Rate-Schätzung, idealerweise 8-10x
for i in {1..8}; do
  echo "Iteration $i"
  deno run --allow-env --allow-net --allow-read --allow-write \
    scripts/cofounder-smoke-test.ts --test 1 --append-output
done
```

Output landet in `llm-smoke-test-outputs.md` mit Timestamp.

**Akzeptanz-Schwelle**: ≥60% PASS-Rate (z.B. 5 von 8 oder 6 von 10). Wenn unter Schwelle: zweite Iteration mit härterem Wording oder Risk-Acceptance dokumentieren.

### 1.4 Doku in llm-smoke-test-outputs.md

Nach Re-Run Codex ergänzt einen kurzen Statistik-Block am Ende:

```markdown
## Pass-Rate-Statistik (post-Härtung 2026-05-04)

| Run-Block              | n   | PASS | FAIL | Rate |
| ---------------------- | --- | ---- | ---- | ---- |
| Pre-Härtung (gpt-5.4)  | 2   | 1    | 1    | 50%  |
| Post-Härtung (gpt-5.4) | 8   | X    | Y    | Z%   |

**Verdict Härtung**: ✅ Schwelle 60% erreicht / ⚠️ unter Schwelle, Risk-Acceptance dokumentiert
```

---

## 2. Reihenfolge

1. Overlay-Wording-Diff anwenden
2. Lokal `deno test` für `prompt-invariants.test.ts` — sicherstellen dass Unit-Tests grün bleiben (der COFOUNDER-Test prüft auf bestimmte Strings im Overlay, ggf. anpassen)
3. Re-Run Smoke-Test 8x
4. Doku-Update
5. PR-Description ergänzen oder neuen Commit auf bestehender Draft-PR (siehe `2026-05-04_cofounder-process-cleanup.md` Item 3)

---

## 3. Risiko-Hinweise

### 3.1 Don't-Touch bleibt eingehalten

`buildCofounderSharedOverlay` ist eine NEUE Funktion (additive zur Don't-Touch-File `shared.ts`). Diese Härtung modifiziert NUR diese neue Funktion, nicht die auditierten `buildSharedBridgePrompt`/`buildDeescalateRewritePrompt`. Codex muss das in der PR-Description erneut belegen.

### 3.2 Test-Bias-Vermeidung

Bei Iteration 1: KEINE Pass-Kriterien-Regex anpassen. Nur Overlay-Wording. Wenn 8 Runs unter 60% bleiben: dokumentieren statt Regex weichzukochen. Tim entscheidet dann Risk-Acceptance vs. weitere Iteration.

### 3.3 Token-Budget

Erweitertes Overlay verbraucht ~150–250 zusätzliche Tokens pro `SHARED_BRIDGE`-Call mit cofounder. Bei 10–20 Beta-Usern × 5–10 Mediation-Turns/Tag: ~10–40k extra Tokens/Tag = ~$0.05–$0.40/Tag bei gpt-5.4. Akzeptabel.

### 3.4 Übertragbarkeit auf EN

EN-Branch parallel härten. Keine asymmetrische Implementation.

---

## 4. Acceptance Criteria

- [ ] Overlay DE-Branch mit Format-Template + 1-Shot ergänzt
- [ ] Overlay EN-Branch parallel ergänzt
- [ ] Optional: Konsens/Widerspruch-Härtung (1.2) — wenn Codex es macht, dokumentieren; wenn nicht, in TODO als P2
- [ ] Unit-Test `COFOUNDER: Shared overlay includes strategic decision scaffolding` läuft grün (ggf. Test-Strings anpassen wenn Format geändert)
- [ ] Smoke-Test T1 mind. 8x re-runnen mit `gpt-5.4`
- [ ] Pass-Rate-Statistik in `llm-smoke-test-outputs.md` ergänzt
- [ ] Verdict-Statement: ✅ ≥60% erreicht ODER ⚠️ Risk-Acceptance dokumentiert
- [ ] PR-Description ergänzt mit Härtungs-Diff + Pass-Rate-Beleg

---

## 5. Definition of Done

Pass-Rate ≥60% über 8+ Smoke-Test-Runs. Tim sagt: "Patch 3 ist beta-tauglich". Dann kann der Merge-Gate aus der Process-Cleanup-WO `2026-05-04_cofounder-process-cleanup.md` geöffnet werden.

Falls Pass-Rate unter Schwelle bleibt: Tim entscheidet Risk-Acceptance (= Beta startet trotzdem, Owner-Anweisung bleibt schwach, Beta-Daten validieren ob das Conversion drückt) ODER zweite Härtungs-Iteration.

---

## 6. Out of Scope

- Andere Patch-3-Anweisungen (Decision-Type, Optionen-Matrix, STOP-Alternative, Phase-Gate) — scoren in den Smoke-Tests bereits gut, keine Härtung nötig
- Tests T2/T3/T4 — bereits PASS, kein Re-Run nötig
- Andere Sprachen außer DE/EN — Folge-Track 24-Sprachen-Native-Review
- Spec-Update — Spec ist okay, der Patch interpretiert sie nur unscharf

---

## 7. Referenzen

- Strategic-Frameworks-Spec: `docs/specs/strategic-frameworks-spec.md` Sektion 1.1 (Decision Record)
- Smoke-Test-Outputs (Run-Verlauf): `docs/audits/2026-05-cofounder-prompt/llm-smoke-test-outputs.md`
- Smoke-Test-Skript: `scripts/cofounder-smoke-test.ts`
- Original-Patch-3-Wording: `supabase/functions/mediate/prompts/shared.ts:1573-1607`
- Process-Cleanup-WO: `work_orders/2026-05-04_cofounder-process-cleanup.md`
- Pre-Härtungs-Audit: Cowork-Bericht 2026-05-04
