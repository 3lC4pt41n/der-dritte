# ADR-005: Kein ML-Klassifikator für Konflikttyp-Framing

**Status:** Akzeptiert
**Datum:** 2026-03-25

## Kontext

Konflikt-Klassifizierung ist zentral für den Dritte: Ist dies ein Koordinations-Problem (Aufgabenverteilung)? Ein Erwartungs-Gap? Ein Vertrauensbruch? Ein Macht-Asymmetrie-Fall?

Frühere Überlegung: Ein trainiertes ML-Modell (z. B. BERT Fine-Tune) nutzen, um ConflictType zu erkennen. Vorteile: höhere Genauigkeit, kulturübergreifend robuster, weniger False Positives.

**Problem:**

- Model-Abhängigkeit: Wenn das Modell degradiert (retraining), ist der Dritte blockiert
- Black-Box: Schwer zu debuggen, warum ein Konflikt als "trust_break" statt "expectation_gap" klassifiziert wurde
- Latenz: ML-Inference braucht Zeit
- Governance: Externe Modelle (OpenAI classifier?) sind schwerer zu kontrollieren und zu auditieren

**Code-Beweise:**

- `types.ts` (lines 54-61): ConflictType enumeration mit 7 Kategorien
- `situation-gate.ts` (lines 171+): COORDINATION_PATTERNS, etc. — Regex-basiert, nicht ML
- `types.ts` (lines 95-101): ConflictClassification mit `confidence` (heuristic-based, nicht ML-probability)

## Entscheidung

Der Dritte nutzt **Regex + Essence-Heuristics**, keine ML-Klassifikatoren:

1. **Pattern-Matching erste Ebene:**
   - COORDINATION_PATTERNS für task_distribution, scheduling, process_org
   - ASYMMETRY_PATTERNS für power_imbalance, safety_control, isolation
   - value_conflict Patterns für ethics, goals, worldviews

2. **Essence-basierte Heuristiken:**
   - Wenn essence "Trauen" oder "Angst" erwähnt: trust_break
   - Wenn essence "Regeln" oder "Fairness" erwähnt: value_conflict
   - Wenn essence "Ich dachte, du..." erwähnt: expectation_gap

3. **Confidence Scoring:**
   - Anzahl der Pattern-Matches → confidence (low/medium/high)
   - Keine Wahrscheinlichkeit, sondern Übereinstimmungs-Stärke

Fallback: `ConflictConfidence = 'low'`, mehrere secondary types

## Konsequenzen

### Positiv

- Vollständig transparent und debuggable
- Keine Model-Abhängigkeit oder Retraining-Zyklen
- Schnell und deterministisch (Regex-Performance)
- Einfach zu auditen: "Welche Patterns matched dieser Konflikt?"
- Lokale Ausführung, keine API-Calls zu externen Services

### Negativ

- **Höhere False-Negative-Rate:** Subtile Konflikte werden möglicherweise nicht erkannt
  - Z. B.: Impliziter Macht-Asymmetrie ohne explizit genannte Keywords
- Regex-Wartung: Neue Sprachen, neue Patterns = manuelle Erweiterung
- Cultural nuances schwächer erkannt (z. B. subtile Kontrolle in bestimmten Kulturen)
- Weniger Präzision bei edge cases (z. B. Konflikt ist Mischung aus 3 Typen gleich stark)

### Risiko-Mitigation

- Mediator kann Klassifizierung manuell überschreiben
- A/B-Testing: Vergleich mit echten Mediator-Bewertungen
- Iteratives Hinzufügen von Patterns basierend auf False-Negatives

## Betroffene Dateien

- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/situation-gate.ts` (ASYMMETRY_PATTERNS, COORDINATION_PATTERNS, etc.)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/types.ts` (ConflictClassification, ConflictType, ConflictConfidence)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/stage-routing.ts` (Classification-Input)
