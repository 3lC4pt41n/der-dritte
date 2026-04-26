# Abschlussbericht: Code-Nachbesserung — 8.82 → ~9.1

Stand: 2026-03-24

---

## Änderungen

| L#  | Datei                             | Was                                       | Audit-Finding       |
| --- | --------------------------------- | ----------------------------------------- | ------------------- |
| L1  | safety-handler.ts (Zeile 235)     | human_referral alert_status → 'pending'   | R5 B1 ⚠️            |
| L2  | index.ts (Zeilen 108–145)         | Room-Status-Update + Duplikat-Schutz      | R5 B3 ❌ + B4 ⚠️    |
| L2  | index.ts (Zeile 15)               | Import getSessionTerminationMessage       | R5 B3               |
| L2  | types.ts (Zeile 17)               | 'terminated_safety' in RoomStatus-Union   | R5 B3               |
| L2  | 20260324150000_add_terminated…sql | ALTER TYPE room_status ADD VALUE          | R5 B3               |
| L2  | rooms_status_test.sql             | pgTAP-Test um terminated_safety erweitert | R5 B3               |
| L3  | prompt-invariants.test.ts         | 4 FORBIDDEN_OUTPUT-Tests (33 Tests total) | R5 D2 ❌            |
| L3  | package.json                      | npm script test:invariants                | R5 D4 ⚠️            |
| L3  | .github/workflows/ci.yml          | CI-Step "Run prompt invariant tests"      | R5 D4 ⚠️            |
| L3  | sharedExitGate.test.js            | R1 Three-Stage Exit-Gate Test-Rewrite     | R1 (Regression-Fix) |

---

## Details pro Lücke

### L1: human_referral in Termination-Zählung

**Problem:** Nur `hotline_referral` hatte `alert_status: 'pending'`. `human_referral` (strukturelle Gewalt: Mobbing, Kontrolle) hatte `'skipped'` und wurde von `checkSessionSafetyTermination()` ignoriert. Die Session terminierte erst nach 3× akuter Suizid-/Gewalt-Krise.

**Lösung:** Neue Variable `shouldCountForTermination` (Zeile 235 in safety-handler.ts):

```typescript
const shouldCountForTermination = escalation === 'hotline_referral' || escalation === 'human_referral';
// ...
alert_status: shouldCountForTermination ? 'pending' : 'skipped',
```

**Downstream-Prüfung:** Der Alert-Webhook feuert nur bei `shouldRaiseHotlineAlert` (= `escalation === 'hotline_referral'`), nicht bei `alert_status === 'pending'`. Kein unbeabsichtigter Webhook-Trigger.

**Zählung jetzt:**

- `hotline_referral` → 'pending' → zählt ✅
- `human_referral` → 'pending' → zählt ✅ (NEU)
- `distress_pause` → 'skipped' → zählt nicht ✅

### L2: Room-Status bei Termination + Duplikat-Schutz

**Problem:** Kein `rooms.update({ status: 'terminated_safety' })`. Der Room blieb aktiv nach Termination. Jede weitere Nachricht triggerte erneut den Counter, erzeugte Duplikat-Messages in der DB und verursachte unnötige Supabase-Queries.

**Lösung — zwei Teile:**

1. **Dedup-Guard** (index.ts, vor Safety-Check): Prüft Room-Status. Bei `terminated_safety` wird sofort die Termination-Nachricht zurückgegeben — OHNE neuen Message-Insert, OHNE Counter-Query, OHNE LLM-Call.

2. **Status-Update** (index.ts, bei Termination): Nach dem Message-Insert wird `rooms.status` auf `'terminated_safety'` gesetzt.

**Migration:** `ALTER TYPE room_status ADD VALUE IF NOT EXISTS 'terminated_safety' AFTER 'closed'` — idempotent.

**pgTAP:** `rooms_status_test.sql` aktualisiert.

### L3: CI-Automation + FORBIDDEN_OUTPUT-Test

**Problem:** 29 Prompt-Invarianten-Tests existierten, liefen aber nicht in CI. FORBIDDEN_OUTPUT (80+ Regex-Patterns in 21 Sprachen) hatte keine Test-Abdeckung.

**Lösung:**

4 neue Tests in prompt-invariants.test.ts (jetzt 33 total):

1. **Mindestanzahl:** `FORBIDDEN_OUTPUT.length >= 20` — verhindert versehentliche Löschung
2. **Sprachabdeckung:** DE, EN, ES, FR, TR Patterns vorhanden — verhindert Regression in einzelnen Sprachen
3. **Blockierung:** 8 bekannte verbotene Sätze (Diagnosen, Schuldzuweisung, Trennungsratschlag) müssen von `validateOutput()` abgewiesen werden
4. **Durchlässigkeit:** 4 neutrale Sätze (Spiegelung, Empathie, Fragen) müssen passieren

**CI:** `npm run test:invariants` als eigener Step in `.github/workflows/ci.yml`, nach Unit-Tests.

---

## Erwarteter Score nach Nachbesserung

| Dim    | Vorher | Nachher | Begründung                                           |
| ------ | ------ | ------- | ---------------------------------------------------- |
| 8      | 9.5    | 10      | human_referral zählt + Room-Status + Duplikat-Schutz |
| 9      | 9.5    | 10      | CI-Automation + FORBIDDEN_OUTPUT-Test                |
| GESAMT | 8.82   | ~9.1    |                                                      |

---

## Regressions-Check

- [x] Alle 29 bestehenden Invarianten-Tests intakt
- [x] 4 neue FORBIDDEN_OUTPUT-Tests hinzugefügt
- [x] Dreistufiger Exit-Gate unverändert (R1)
- [x] Legacy-Essenz-Migration unverändert (R3)
- [x] Alle 43 Prompt-Blöcke (Runde 1–3) intakt
- [x] Prompts: KEINE Dateien in `prompts/` verändert
- [x] pgTAP-Test aktualisiert
- [x] Unit-Test (sharedExitGate) auf R1-Architektur umgeschrieben

---

## Nächster Schritt

R6: Session-übergreifendes Gedächtnis — eigenständiges Architektur-Projekt.
