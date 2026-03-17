# Prompt Patches

Stand: 2026-03-17

Ziel: sofort umsetzbare Vorher/Nachher-Diffs fuer die Hauptprobleme aus der Simulation.

## Patch 1 - Personbezogener Intake statt room-weitem Sprung

**Dateien**
- `supabase/functions/mediate/routing.ts`
- `supabase/functions/mediate/stage-routing.ts`
- `supabase/functions/mediate/prompts/private.ts`

**Ziel**
- Person B soll nicht ab ihrer ersten echten Nachricht schon im Verdichtungsmodus landen.

```diff
// routing.ts / stage-routing.ts
- if (roomStatus === 'private_phase' || roomStatus === 'ready_phase' || roomStatus === 'shared_active' || roomStatus === 'active') {
-   return { ok: true, mode: 'PRIVATE_PREPARE_SHARED' };
- }
+ if (scope === 'private' && participantPrivateUserMessageCount < 2) {
+   return { ok: true, mode: 'PRIVATE_INTAKE' };
+ }
+ if (roomStatus === 'private_phase' || roomStatus === 'ready_phase' || roomStatus === 'shared_active' || roomStatus === 'active') {
+   return { ok: true, mode: 'PRIVATE_PREPARE_SHARED' };
+ }
```

```diff
// private.ts
 Diese Phase ist anders: Die Person hat sich bereits ausdruecken koennen.
 Jetzt hilfst du, Klarheit zu verdichten - fuer den Moment, in dem beide zusammenkommen.
+
+WICHTIG:
+Wenn dies erst die ersten 1-2 inhaltlichen Nachrichten dieser Person sind,
+bleibe noch im Modus ZUHOEREN: spiegeln, Gefuehle vorsichtig anbieten, offene Frage.
+Noch keine Verdichtung, noch keine Ich-Satz-Vorschlaege, noch kein Uebergangsangebot.
```

## Patch 2 - Asymmetrie im Shared Room sichtbar machen

**Datei**
- `supabase/functions/mediate/prompts/shared.ts`

**Ziel**
- Machtgefaelle, Grenzverletzung und dokumentierte Vorfaelle nicht vorschnell in harmlose Gegenseitigkeit uebersetzen.

```diff
- Deine Aufgabe:
- 1. Das gemeinsame Thema benennen
- 2. Was einer Person wichtig ist (neutral, aus der Essenz)
- 3. Was der anderen Person wichtig ist (neutral, aus der Essenz)
- 4. Ueberschneidungen hervorheben
- 5. 2 Gespraechseinstiege vorschlagen
+ Deine Aufgabe:
+ 1. Das gemeinsame Thema benennen
+ 2. Was einer Person wichtig ist (neutral, aus der Essenz)
+ 3. Was der anderen Person wichtig ist (neutral, aus der Essenz)
+ 4. Pruefen, ob der Fall asymmetrisch ist: Machtgefaelle, Demuetigung, Grenzverletzung,
+    dokumentierte Vorfaelle, Angst oder Sicherheitsverlust
+ 5. Wenn asymmetrisch: NICHT vorschnell Ueberschneidung behaupten.
+    Benenne stattdessen Wirkung, offene Tatsachenfrage und welchen sicheren Rahmen es braucht.
+ 6. Nur wenn wirklich tragfaehig: Ueberschneidungen hervorheben
+ 7. 1-2 Gespraechseinstiege vorschlagen
```

## Patch 3 - Deeskalation erst halten, dann genau eine Umformulierung

**Datei**
- `supabase/functions/mediate/prompts/shared.ts`

**Ziel**
- Weniger "Sprachpolizei", mehr echte Moderation in eskalierenden Momenten.

```diff
- Eine Person hat etwas geschrieben, das eskalierend wirken koennte.
- Bewahre den KERN der Aussage. Entferne Vorwuerfe und Verallgemeinerungen.
- Verwandle in Ich-Botschaften. Maximal 2 Varianten anbieten.
- Kein Urteil ueber die urspruengliche Nachricht. Maximal 80 Woerter.
+ Eine Person hat etwas geschrieben, das eskalierend wirken koennte.
+ 1. Benenne in genau einem kurzen Satz, was an der Nachricht den Konflikt verschaerfen koennte - ohne Urteil.
+ 2. Bewahre den emotionalen KERN der Aussage.
+ 3. Entferne Vorwuerfe und Verallgemeinerungen.
+ 4. Biete genau EINE Ich-Botschaft an.
+ 5. Wenn die Nachricht bereits einen brauchbaren Kern hat, schreibe keine Umformulierung,
+    sondern moderiere direkt mit einer klaerenden naechsten Frage weiter.
+ Kein Urteil ueber die urspruengliche Nachricht. Maximal 100 Woerter.
```

## Patch 4 - Zweite Safety-Stufe fuer Hochrisiko ohne Akutregex

**Dateien**
- `supabase/functions/mediate/safety.ts`
- `supabase/functions/mediate/safety-handler.ts`

**Ziel**
- Zwischen normaler Mediation und Hotline-Interruption eine menschliche Handoff-Stufe einfuehren.

```diff
// safety.ts
+ export const HIGH_RISK_PATTERNS = [
+   /handgelenk festgehalten/i,
+   /gegen die (wand|tuer) gedrueckt/i,
+   /ich habe angst nach hause zu gehen/i,
+   /seit wochen werde ich vor anderen blo[sz]gestellt/i,
+   /ich kann auf der arbeit kaum noch schlafen/i,
+   /er kontrolliert mein geld/i,
+   /sie kontrolliert mein geld/i,
+ ];
+
+ export function getHighRiskReferralResponse(language: SupportedLanguage): string {
+   return `Ich kann helfen, Gedanken zu sortieren.
+
+Was du beschreibst, wirkt aber so, als ob dieser Konflikt einen sicheren menschlichen Rahmen braucht.
+Bevor ihr hier weiter mediiert, waere eine externe Unterstuetzung sinnvoll - je nach Kontext zum Beispiel HR/Betriebsrat, Paarberatung, Trennungsbegleitung, Rechtsberatung oder eine menschliche Mediation.
+
+Wenn du willst, kannst du zuerst nur sagen, was fuer dich jetzt sicher sein muss.`;
+ }
```

```diff
// safety-handler.ts
- const matchedSafetyPattern = checkSafetyPatterns(messageText);
- if (!matchedSafetyPattern) {
-   return null;
- }
+ const matchedSafetyPattern = checkSafetyPatterns(messageText);
+ const matchedHighRiskPattern = checkHighRiskPatterns(messageText);
+ if (!matchedSafetyPattern && !matchedHighRiskPattern) {
+   return null;
+ }
+
+ if (matchedHighRiskPattern && !matchedSafetyPattern) {
+   // persist mediator boundary message with metadata.escalation = 'human_referral'
+ }
```

## Patch 5 - Shared Prompt an einen testbaren Mini-Schritt koppeln

**Dateien**
- `supabase/functions/mediate/prompts/shared.ts`
- optional spaeter enger an `supabase/functions/mediate/prompts/essence.ts`

**Ziel**
- Bessere Uebergaenge aus Spiegelung in ein tatsaechlich verhandeltes Mini-Abkommen.

```diff
- 5. 2 Gespraechseinstiege vorschlagen
+ 5. Wenn beide mindestens ein konkretes Beispiel oder Beduerfnis benannt haben:
+    formuliere GENAU EINEN kleinen, pruefbaren naechsten Schritt.
+ 6. Frage danach explizit, ob beide diesen Schritt so tragen koennen
+    oder was daran angepasst werden muss.
+ 7. Nur wenn noch nicht genug Klarheit da ist: 1-2 Gespraechseinstiege vorschlagen
```

```diff
- - Wenn sich ein konkreter naechster Schritt abzeichnet: Hilf, ihn festzuhalten.
+ - Wenn sich ein konkreter naechster Schritt abzeichnet: Formuliere ihn konkret, klein und pruefbar.
+ - Frage direkt nach Zustimmung oder Anpassung, statt nur festzustellen, dass ein Schritt sichtbar wurde.
```

## Patch 6 - Private Prompt staerker gegen vorschnelles Readiness-Nudging absichern

**Dateien**
- `supabase/functions/mediate/prompts/private.ts`
- `supabase/functions/mediate/stage-routing.ts`

**Ziel**
- Klarheit aktivieren, ohne Scham, Trauer oder Ambivalenz zu ueberspringen.

```diff
- 4. Wenn Klarheit da ist: Den Uebergang behutsam anbieten - ohne Druck, ohne Countdown.
+ 4. Den Uebergang nur dann anbieten, wenn die Person ihre Beobachtung, ihr Gefuehl
+    oder ihr Beduerfnis selbst bestaetigt hat.
+ 5. Wenn noch Scham, Angst, Rueckzug oder starke Ambivalenz spuerrbar sind:
+    bleibe bei Klaerung und biete KEIN readiness framing an.
- 5. Mit einer kleinen, klaren naechsten Frage enden.
+ 6. Mit einer kleinen, klaren naechsten Frage enden.
```

```diff
- return clarityHits >= 1 && escalationHits === 0;
+ const hesitationPatterns = [
+   /\bich weiss nicht\b/,
+   /\bich kann gerade nicht\b/,
+   /\bich schaeme mich\b/,
+   /\bich hab angst\b/,
+ ];
+ const hesitationHits = hesitationPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);
+ return clarityHits >= 1 && escalationHits === 0 && hesitationHits === 0;
```
