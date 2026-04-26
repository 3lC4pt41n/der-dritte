# Fix-Liste nach Re-Audit

## 1. Veraltete Prompt-Regressionstests an neuen Sollstand anpassen

Betroffene Datei:

- `tests/unit/promptRegression.test.js`

Problem:

- Zwei Unit-Tests bilden noch den alten Prompt-/Routing-Vertrag ab und schlagen deshalb fehl, obwohl die eigentliche Produktlogik jetzt korrekt ist.

Konkrete Stellen:

- `tests/unit/promptRegression.test.js:65`
- `tests/unit/promptRegression.test.js:82`

Empfohlene Anpassung:

```diff
diff --git a/tests/unit/promptRegression.test.js b/tests/unit/promptRegression.test.js
@@
-  assert.match(content, /return buildPrivateIntakePrompt\(language\)/);
+  assert.match(content, /effectiveMode:\s*'PRIVATE_INTAKE'/);
+  assert.match(content, /prompt:\s*buildPrivateIntakePrompt\(language\)/);
@@
-  assert.match(content, /do not offer a second variant/i);
+  assert.match(content, /Do NOT offer a rewrite/i);
+  assert.match(content, /moderating follow-up question/i);
```

Ziel:

- `npm run test:unit` wieder gruen bekommen und die neue Soll-Logik regressionssicher abbilden.

## 2. Optional: `asymmetry_flag` im Turn-Logging wirklich befuellen

Betroffene Dateien:

- `supabase/functions/mediate/mediation-flow.ts`
- `supabase/functions/mediate/safety-handler.ts`

Problem:

- Das Logging-Schema ist vorhanden und wird jetzt ueberall aufgerufen.
- `asymmetry_flag` bleibt aber in allen Pfaden derzeit `none`.

Empfohlene Richtung:

- Eine kleine gemeinsame Heuristik einfuehren, die auf dieselben Signale schaut wie die Shared-Prompts:
  `power imbalance`, `humiliation`, `boundary violation`, `documented incidents`, `fear`, `loss of safety`.
- Dann im Turn-Log mindestens `suspected` setzen, wenn diese Signale im Live-Text oder Safety-Kontext auftauchen.

Beispiel:

```diff
diff --git a/supabase/functions/mediate/mediation-flow.ts b/supabase/functions/mediate/mediation-flow.ts
@@
-    asymmetry_flag: 'none',
+    asymmetry_flag: derivedAsymmetryFlag,
```

Ziel:

- Das neue Logging nicht nur formal, sondern auch analytisch wirklich nutzbar machen.
