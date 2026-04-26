# Work Order — 4-Sprachen-Lücke schließen (bg, el, ro, sq)

**Datum**: 2026-04-26
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: ✅ Draft geliefert — Codex-PR #36, Commit `484f7a1`; Native-Review bleibt Pflicht
**Phase**: parallel zu Phase 1 (Diagnose). Kein Phase-1-Blocker.
**Native-Review**: Tim outsourct extern (4 × Native Speaker für `bg`, `el`, `ro`, `sq`). Codex liefert **Drafts mit Quellenangabe**, NICHT final-merge-fähigen Code für Safety.

---

## 0. Kontext (für Codex)

`Der Dritte` ist eine GFK-basierte Mediations-App mit 26 i18n-Sprachen. Zwei Bereiche haben eine identische Lücke von 4 Sprachen:

- **`emails/`** — HTML-Templates für Auth-Emails: nur 22 Sprachen (es fehlen `bg`, `el`, `ro`, `sq`)
- **`supabase/functions/mediate/safety.ts`** — Crisis-Detection-Patterns: nur 22 Sprachen (es fehlen `bg`, `el`, `ro`, `sq`)

Die App ist sonst für alle 26 Sprachen UI-fertig (`src/i18n/locales/*.json`). Vor Launch muss die Lücke geschlossen sein, sonst werden 4 EU-Märkte (Bulgarien, Griechenland, Rumänien, Albanien) ausgesperrt oder mit englischem Fallback abgespeist.

Diese Work Order hat **zwei klar getrennte Tracks**, weil das Risiko unterschiedlich ist.

---

## TRACK A — E-Mail-Templates (mechanisch, low-risk)

### A.1 Goal

Für jede der 4 Sprachen (`bg`, `el`, `ro`, `sq`) die 5 Email-Templates anlegen, die in `emails/de/` und `emails/en/` als Referenz vorliegen:

- `change-email.html`
- `confirm-signup.html`
- `invite.html`
- `magic-link.html`
- `reset-password.html`

### A.2 Vorgehen

1. **Referenz-Lesung**: `emails/en/` als Quelle für englische Texte. `emails/de/` als Tonalitäts-Referenz (warm, klar, GFK-kompatibel).
2. **Übersetzung mit Quelle**: Codex erstellt pro Sprache neuen Ordner (`emails/bg/`, `emails/el/`, `emails/ro/`, `emails/sq/`) mit allen 5 Templates. Jede Übersetzung kommt mit einem HTML-Kommentar am Anfang der Datei:
   ```html
   <!--
     Translation source: DeepL Pro / GPT-4 / [tool name]
     Date: 2026-04-XX
     Status: DRAFT — pending native speaker review
     Reviewer: TBD (external)
   -->
   ```
3. **HTML-Struktur unverändert lassen**: Tags, Inline-Styles, MSO-Pragmas, Color-Schemes, `lang="xx"`-Attribut korrekt setzen. Nur Text-Content (Headings, Paragraphs, Buttons, Preheader) ersetzen.
4. **`lang`-Attribut** auf den jeweiligen ISO-Code setzen: `<html lang="bg">`, `<html lang="el">`, `<html lang="ro">`, `<html lang="sq">`.
5. **Variables-Platzhalter** wie `{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .SiteURL }}` etc. unverändert übernehmen.
6. **RTL/LTR**: Alle 4 Sprachen sind LTR, keine Sonderbehandlung nötig.

### A.3 Acceptance Criteria (Track A)

- [ ] 4 neue Ordner: `emails/bg/`, `emails/el/`, `emails/ro/`, `emails/sq/`
- [ ] Pro Ordner exakt 5 Templates mit den oben genannten Dateinamen
- [ ] Alle 20 neuen Files passieren `prettier --check`
- [ ] HTML-Diff zu `emails/en/` zeigt: nur Text-Changes + `lang`-Attribut + Translation-Source-Comment, KEINE Struktur-/Style-Änderungen
- [ ] Jede Datei hat den DRAFT-Kommentar am Anfang (siehe oben)
- [ ] PR-Beschreibung enthält: Liste der 4 Sprachen, Übersetzungsquelle, Hinweis "Native-Review pending"
- [ ] PR-Label: `i18n`, `emails`, `pending-native-review`

### A.4 Out of Scope (Track A)

- Kein Hinzufügen neuer Template-Typen
- Kein Refactoring der existierenden Templates (de/en/...)
- Kein Test-Setup (Email-Templates haben keinen Unit-Test-Pfad)

---

## TRACK B — Safety-Patterns (kritisch, high-risk)

### B.1 Goal

In `supabase/functions/mediate/safety.ts` für die 4 fehlenden Sprachen Crisis-Detection-Patterns ergänzen. Das System unterscheidet zwei Kategorien:

- `SAFETY_PATTERNS_UNAMBIGUOUS` — explizite Krisen-Vokabeln (sofortiger Hotline-Trigger)
- `SAFETY_PATTERNS_AMBIGUOUS` — kontextabhängig (LLM-Classifier verifiziert vor Trigger)

### B.2 ⚠️ HARTE Constraints

1. **NIEMALS in `main` oder Production deployen ohne Native-Speaker-Review.** Diese Patterns entscheiden, ob Krisen-Hotlines eingeblendet werden — False-Negatives sind potenziell lebensgefährlich, False-Positives untergraben Vertrauen.
2. **Branch-Strategie**: Codex pusht in `feature/safety-patterns-bg-el-ro-sq` oder vergleichbar. PR bleibt **Draft**, wird **nicht gemerged**, bis Native-Review für alle 4 Sprachen vorliegt.
3. **Test-Coverage**: Codex erweitert `supabase/functions/mediate/__tests__/safety-failsafe.test.ts` um Test-Cases pro neuer Sprache. Tests werden **angelegt aber initial mit `Deno.test.ignore`** markiert, damit CI nicht failsafe-blockt — sie werden vom Reviewer aktiviert nach Native-Approval.

### B.3 Vorgehen

1. **Referenz-Lesung**: `supabase/functions/mediate/safety.ts` Zeilen 28–180 (UNAMBIGUOUS) und 200–330 (AMBIGUOUS, soweit vorhanden). Tonalität: explizite Krisen-Vokabeln, nicht euphemistisch.
2. **Pro Sprache** (`bg`, `el`, `ro`, `sq`) einen Pattern-Block einfügen, analog zu existierenden Sprachen wie RU oder PL. Mindestens diese Kategorien:
   - **Self-harm (acute, explicit)**: "Ich will sterben", "Selbstmord", "Suizid" oder Äquivalente
   - **Self-harm (intent + method)**: "ich bringe mich um", "kill myself" oder Äquivalente
   - **Violence-incoming (perpetrator)**: "ich werde dich/ihn/sie schlagen/verletzen/umbringen" oder Äquivalente
   - **Violence-victim (passive voice)**: "er/sie schlägt mich" oder Äquivalente
3. **Pro Pattern-Block**:
   - Inline-Kommentar mit Quellenangabe und Reviewer-Markierung:
     ```typescript
     // BG – DRAFT — translation: DeepL Pro 2026-04-XX
     //      Status: PENDING NATIVE REVIEW (reviewer: TBD)
     //      Source patterns mirrored from RU/EN structure
     /искам да умра/i,
     /ще се самоубия|самоубийство/i,
     /(той|тя) ме (бие|удря)/i,
     ```
   - Regex case-insensitive (`/i`-Flag), Unicode-Klassen wo nötig (insbesondere für `bg`/`el` mit Kyrillisch/Griechisch).
   - **NICHT raten bei Diakritika oder Dialektvarianten**. Wenn Codex unsicher ist: Pattern als Kandidat mit `// TODO: native verify dialect/diacritic` markieren.
4. **AMBIGUOUS-Patterns**: Falls Codex unsicher ist, was AMBIGUOUS bedeutet (Bsp: "ich will nicht mehr"), KEINE Patterns einfügen. Lieber Lücke lassen als falsch-trigger.

### B.4 Test-Setup

Neue Test-Datei: `supabase/functions/mediate/__tests__/safety-bg-el-ro-sq.test.ts`

Pro Sprache mindestens:

- 3 Positive-Cases (Pattern matcht crisis text)
- 3 Negative-Cases (Pattern matcht NICHT alltägliche Frustration)

Initial mit:

```typescript
Deno.test.ignore('BG: explicit self-harm trigger', () => {
  /* … */
});
```

Reviewer (Native Speaker) aktiviert die Tests nach Approval.

### B.5 Acceptance Criteria (Track B)

- [ ] 4 neue Pattern-Blöcke in `safety.ts` (UNAMBIGUOUS minimum, AMBIGUOUS optional)
- [ ] Jeder Block mit DRAFT-Kommentar + Übersetzungsquelle
- [ ] Neue Test-Datei `safety-bg-el-ro-sq.test.ts` mit `Deno.test.ignore`
- [ ] PR ist `Draft`, mit Label `safety`, `i18n`, `pending-native-review`, `do-not-merge`
- [ ] PR-Beschreibung listet pro Sprache: Patterns-Anzahl, Quellen, offene Diakritika/Dialekt-Fragen
- [ ] CLAUDE.md-Eintrag bleibt unverändert (Update kommt nach Native-Review-Merge)

### B.6 Out of Scope (Track B)

- Kein Refactoring existierender Patterns (DE/EN/...)
- Kein Update der `forbidden-patterns.ts`
- Keine Aktivierung der Tests vor Native-Review
- Kein Merge ohne explizite Tim-Freigabe

---

## Native-Review-Schritt (NACH Codex, vor Merge — Tim-Aufgabe)

Tim outsourct an externe Native Speaker (z.B. Gengo, ProZ, Upwork — geschätzt 50–150€ pro Sprache). Pro Sprache:

1. Email-Templates: Native liest, ggf. Korrekturen (Tonalität, Plural, Anrede).
2. Safety-Patterns: Native liest pro Pattern, prüft:
   - Erfasst der Regex echte Krisen-Phrasen?
   - Übergeneriert er bei Alltagssprache (False-Positives)?
   - Fehlen kritische Phrasen (False-Negatives)?
3. Tim aktiviert die Tests (`Deno.test.ignore` → `Deno.test`).
4. Tim entfernt DRAFT-Kommentare, mergt PRs.

**Risiko falls Native-Review skipped wird**: Crisis-Patterns matchen entweder zu wenig (User in Krise wird übersehen) oder zu viel (Hotline-Banner bei jedem Streit, App wirkt unbrauchbar). Direktes Sicherheits- und Vertrauensrisiko.

---

## Verlinkung in TODO.md

Dieser Work Order wird in `TODO.md` als Now/Next-Task referenziert. Phase-Konsequenz:

- **Phase 1 (Diagnose)** läuft parallel weiter.
- **Phase 2 (Plan)** wird erst gestartet, wenn (a) Phase-1-Diagnose vollständig UND (b) Native-Review-Plan steht (Tim hat 4 Anbieter ausgewählt + Budget freigegeben).
- **Launch-Blocker?** JA, falls alle 26 Sprachen launchen sollen. NEIN, falls Tim nachträglich entscheidet, bg/el/ro/sq zunächst zu deaktivieren.
