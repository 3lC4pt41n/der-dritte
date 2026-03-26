# ADR-006: Anti-Symmetrie-Prinzip

**Status:** Akzeptiert
**Datum:** 2026-03-25

## Kontext

Klassische Mediation (Harvard Negotiation, Interest-Based Relational Approach) behandelt beide Parteien **symmetrisch**: Jede Seite hat gleiche Sprechzeit, gleiche Sichtbarkeit der Essences, gleiche Einflussnahme auf die Lösung.

Diese Symmetrie funktioniert für **peer conflicts**: Zwei Freunde, die nicht wissen, wer die Spülmaschine ausräumt. Zwei Partner, die unterschiedliche Ziele haben.

**Problem:** Symmetrie ist **schädlich bei Machtungleichgewicht:**

- Mobbing bei der Arbeit: „Wir hören beiden Seiten an" bedeutet, den Mobber zu legitimieren
- Finanzielle Kontrolle (versteckte Konten, Kontrollieren von Geld): Symmetrische Behandlung zwingt das Opfer, seine Verwundbarkeit mit dem Kontrolleur zu teilen
- Häusliche Gewalt: „Gemeinsame Essences" können Reviktimisierung bedeuten

**Code-Beweise:**

- `situation-gate.ts` (lines 26-169): `ASYMMETRY_PATTERNS` für power_imbalance, safety_control, isolation, sexualized_dynamics, financial_deception
- `types.ts` (lines 86-93): `IntensityAssessment.asymmetry_detected: boolean`
- `types.ts` (lines 243-247): `DyadMemoryRow.asymmetry_context: boolean` + `visible_to: 'mediator_only' | ...`

## Entscheidung

Der Dritte implementiert ein **Anti-Symmetrie-Prinzip**:

Wenn `asymmetry_detected: true` (harm indicators present):

1. **Getrennte Essences-Sichtbarkeit:** Opfer sieht nicht die Needs/Essences der schädigenden Partei (nur Mediator-Synthesize)
2. **Asymmetrische Messaging:** Schädigende Partei erhält _deeskalierte_, _neutral-reframed_ Versionen von Opfer-Statements
3. **Mediator-centric bridge:** Der Dritte (als Mediator) mediatiert aktiv, nicht bloß passiv facilitierend
4. **Safety-first:** Bei kontinuierlichen harm-Signalen → Referral zu Spezialist (Hotline, safety planning)

Pseudocode:

```javascript
if (harmIndicators.detected) {
  // Don't show victim to perpetrator's needs directly
  harmedParty.canSeeEssences = 'mediator_summary_only';

  // Reframe perpetrator's statements for safety
  perpetratorMessage = deescalate(perpetratorMessage);

  // Mediator takes active bridging role
  mediatorSynthesis = activeMediation(harmContext);
}
```

### "Harm Indicators" sind:

- power_imbalance (mobbing, job loss, HR escalation)
- safety_control (controlling behavior, isolation, threats)
- financial_deception (hidden accounts, money concealment)
- sexualized_dynamics + imbalance (pressured intimacy, age gap authority)
- repeated subtle threats

## Konsequenzen

### Positiv

- Schützt verwundbare Parteien vor Re-Traumatisierung
- Verhindert "mutual accountability" Rhetorik, die Machtungleichgewicht verdeckt
- Anerkennt ethische Realität: manche Konflikte sind keine Gleichgewichts-Fragen
- Alignment mit Trauma-informed practice

### Negativ

- **Potentielle Kontroverse:** "Du nimmst Seite!" - Kritik von classischer Mediation
- Schwieriger zu kommunizieren: Der Opfer sieht möglicherweise nicht, dass Mediator "fair" ist
- Schädigende Partei könnte manipulieren: "Der Mediator bevormundet mich"
- Komplexer zu implementieren: mehrere Sichtbarkeitsstufen, unterschiedliche Prompts pro Rolle
- Rechtliche Risiken: In manchen Jurisdiktionen könnte mediation-with-asymmetry-awareness nicht erlaubt sein

### Ethische Grundlage

- **Non-maleficence:** Nicht absichtlich mehr Schaden zufügen (durch Symmetrie-Zwang)
- **Justice:** Anerkennung, dass neutral ≠ fair, wenn Machtverteilung ungleich ist
- **Autonomy:** Schützen der Fähigkeit einer verletzten Person, ihre Grenzen zu setzen

## Betroffene Dateien

- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/situation-gate.ts` (ASYMMETRY_PATTERNS, asymmetry_detected logic)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/types.ts` (IntensityAssessment.asymmetry_detected, DyadMemoryRow.asymmetry_context, visible_to)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/prompts/shared.ts` (deescalation, active mediation prompts)
- `/sessions/sharp-vibrant-bell/mnt/der_dritte/supabase/functions/mediate/essence-generator.ts` (visibility filtering for essences)
