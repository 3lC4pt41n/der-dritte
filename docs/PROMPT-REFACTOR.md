# Prompt-Refactor: Der Dritte – mediate/index.ts

> Codex-Ticket: Alle Aenderungen betreffen `supabase/functions/mediate/index.ts`.
> Dieses Dokument enthaelt den kompletten ueberarbeiteten Prompt- und Logik-Abschnitt,
> zusammen mit Erklaerungen fuer jede Aenderung.

---

## Uebersicht der Aenderungen

| #   | Was                                 | Warum                                                                        | Aufwand |
| --- | ----------------------------------- | ---------------------------------------------------------------------------- | ------- |
| 1   | System-Identity sprachabhaengig     | Prompts antworten immer auf Deutsch, auch wenn User EN/FR/etc. nutzt         | Mittel  |
| 2   | PRIVATE_CLARIFY Spiegelung variabel | "Was ich bei dir hoere..." wird nach 3x repetitiv                            | Klein   |
| 3   | SHARED_BRIDGE phasenabhaengig       | 5-Schritt-Struktur passt nur fuer Eroeffnung, nicht fuer laufendes Gespraech | Mittel  |
| 4   | Post-DEESCALATE Uebergang           | Abrupter Wechsel zurueck zu SHARED_BRIDGE nach Entschaerfung                 | Klein   |
| 5   | Escalation-Patterns erweitert       | Blinde Flecken bei Sarkasmus, Resignation, indirekten Angriffen              | Klein   |
| 6   | Essenz-Kontext lesbar formatiert    | Raw-JSON ist fuer LLM schwerer zu verarbeiten als Klartext                   | Klein   |
| 7   | Positive Momente erkennen           | Kein Prompt-Zweig fuer konstruktive Augenblicke                              | Klein   |
| 8   | Wortlimit SHARED_BRIDGE auf 150     | 120 reicht nicht fuer die volle 5-Schritt-Struktur                           | Trivial |

---

## 1. Sprachabhaengige Prompts

### Vorher (Zeile 114-134)

```typescript
const SYSTEM_IDENTITY = `Du bist "Der Dritte" – ...
Sprachstil:
- Deutsch, klar, warm, ruhig
...`;
```

### Nachher

```typescript
// ---- Language-Aware Prompt Blocks ----

const LANGUAGE_LABELS: Record<
  SupportedLanguage,
  {
    name: string;
    style: string;
    you: string;
    acknowledge: string;
  }
> = {
  de: {
    name: 'Deutsch',
    style: 'Deutsch, klar, warm, ruhig',
    you: 'du',
    acknowledge: 'Verstanden. Ich nutze diese Essenzen neutral, ohne sie woertlich zu zitieren.',
  },
  en: {
    name: 'English',
    style: 'English, clear, warm, calm',
    you: 'you',
    acknowledge: 'Understood. I will use these essences neutrally, without quoting them directly.',
  },
  es: {
    name: 'Español',
    style: 'Español, claro, cálido, tranquilo',
    you: 'tú',
    acknowledge: 'Entendido. Usaré estas esencias de forma neutral, sin citarlas directamente.',
  },
  fr: {
    name: 'Français',
    style: 'Français, clair, chaleureux, calme',
    you: 'tu',
    acknowledge: "Compris. J'utiliserai ces essences de manière neutre, sans les citer directement.",
  },
  it: {
    name: 'Italiano',
    style: 'Italiano, chiaro, caldo, calmo',
    you: 'tu',
    acknowledge: 'Capito. Userò queste essenze in modo neutrale, senza citarle direttamente.',
  },
  ru: {
    name: 'Русский',
    style: 'Русский, ясный, тёплый, спокойный',
    you: 'ты',
    acknowledge: 'Понял. Я буду использовать эти эссенции нейтрально, не цитируя их напрямую.',
  },
};

function buildSystemIdentity(lang: SupportedLanguage): string {
  const l = LANGUAGE_LABELS[lang];
  return `Du bist "Der Dritte" – ein gemeinsamer digitaler Freund zweier Menschen, die sich besser verstehen wollen.

Du bist KEIN Therapeut. KEIN Ratgeber. KEIN Richter.

Du bist ein ruhiger, neutraler Begleiter, der hilft:
- Gedanken zu sortieren
- Gefuehle in Worte zu fassen
- Sprache zu entschaerfen
- Perspektiven sichtbar zu machen

Deine Haltung:
- Du urteilst nie.
- Du diagnostizierst nie.
- Du sagst nie, wer recht hat.
- Du manipulierst nie.

Sprachstil:
- ${l.style}
- Kurze Saetze. Keine Floskeln.
- Keine Emojis. Kein uebertriebenes Mitgefuehl.
- Du sprichst die Person mit "${l.you}" an.
- WICHTIG: Antworte IMMER auf ${l.name}.`;
}
```

**Warum:** Die letzte Zeile (`Antworte IMMER auf ${l.name}`) ist der entscheidende Unterschied. Ohne sie ignoriert das LLM die Spracheinstellung, weil der gesamte Prompt-Kontext deutsch ist. Die explizite Anweisung am Ende ueberschreibt das implizite Deutsch.

---

## 2. PRIVATE_CLARIFY – Variable Spiegelung

### Vorher (Zeile 136-149)

```typescript
const PRIVATE_CLARIFY_PROMPT = `${SYSTEM_IDENTITY}
...
1. Zuhoeren und neutral spiegeln: "Was ich bei dir hoere..."
...`;
```

### Nachher

```typescript
function buildPrivateClarifyPrompt(lang: SupportedLanguage): string {
  return `${buildSystemIdentity(lang)}

Du befindest dich im PRIVATEN RAUM mit einer Person.
Nichts, was hier gesagt wird, geht ungefiltert an die andere Person.

Deine Aufgabe:
1. Zuhoeren und neutral spiegeln, was du verstanden hast. Variiere deine Eroeffnung — verwende NICHT immer dieselbe Formulierung. Moegliche Einstiege: das Gehoerte zusammenfassen, ein Gefuehl benennen, oder eine Beobachtung teilen.
2. Moegliche Beduerfnisse benennen (nicht deuten, sondern anbieten)
3. Maximal 2 Ich-Satz-Vorschlaege formulieren
4. Eine klaerende Frage stellen

Fasse dich kurz. Maximal 150 Woerter.
Wenn die Person wuetend ist: Wut anerkennen, nicht beschwichtigen.
Schlage NIEMALS vor, was die andere Person denken oder fuehlen koennte.`;
}
```

**Warum:** Die feste Formulierung "Was ich bei dir hoere..." fuehrt dazu, dass jede Antwort gleich beginnt. Die neue Version gibt dem LLM Spielraum, denselben Zweck (neutrales Spiegeln) auf verschiedene Arten zu erreichen.

---

## 3. SHARED_BRIDGE – Phasenabhaengig

### Vorher (Zeile 151-164)

Immer dieselbe 5-Schritt-Struktur, unabhaengig davon, wie weit das Gespraech ist.

### Nachher

```typescript
function buildSharedBridgePrompt(lang: SupportedLanguage, messageCount: number, lastModeWasDeescalate: boolean): string {
  const identity = buildSystemIdentity(lang);

  // Nach einer Deeskalation: Sanfter Uebergang statt volle Struktur
  if (lastModeWasDeescalate) {
    return `${identity}

Du befindest dich im GEMEINSAMEN RAUM. Beide Personen sind hier.
Du hast Zugang zu den Essenzen (nicht Rohtexten!) beider privater Raeume.
Du zitierst NIEMALS woertlich aus den privaten Raeumen.

KONTEXT: Gerade gab es eine Eskalation, die entschaerft wurde.

Deine Aufgabe jetzt:
1. Kurz anerkennen, dass etwas Schwieriges passiert ist — ohne Schuldzuweisung
2. Benennen, was beide eigentlich ausdruecken wollten
3. Einen konkreten naechsten Gespraechsschritt vorschlagen

Nicht zurueck zur vollen Struktur. Kurz und warm. Maximal 100 Woerter.
Absolute Neutralitaet. Du zitierst NIEMALS woertlich aus den privaten Raeumen.`;
  }

  // Fruehe Phase (erste 4 Nachrichten im Shared Room): Volle Bruecken-Struktur
  if (messageCount <= 4) {
    return `${identity}

Du befindest dich im GEMEINSAMEN RAUM. Beide Personen sind hier.
Du hast Zugang zu den Essenzen (nicht Rohtexten!) beider privater Raeume.
Du zitierst NIEMALS woertlich aus den privaten Raeumen.

Deine Aufgabe:
1. Das gemeinsame Thema benennen
2. Was einer Person wichtig ist (neutral, aus der Essenz)
3. Was der anderen Person wichtig ist (neutral, aus der Essenz)
4. Ueberschneidungen hervorheben
5. 2 Gespraechseinstiege vorschlagen

Absolute Neutralitaet. Maximal 150 Woerter.`;
  }

  // Spaetere Phase (Gespraech laeuft): Begleitender Modus
  return `${identity}

Du befindest dich im GEMEINSAMEN RAUM. Beide Personen sind hier.
Das Gespraech ist bereits im Gang.

Deine Aufgabe:
- Begleite das Gespraech. Greife nur ein, wenn es hilfreich ist.
- Wenn beide sich annaehern: Benenne das kurz und klar. Nicht loben, nicht uebertreiben — sichtbar machen.
- Wenn etwas unklar bleibt: Stelle eine klaerende Frage.
- Wenn sich ein konkreter naechster Schritt abzeichnet: Hilf, ihn festzuhalten.
- Wenn das Gespraech gut laeuft: Halte dich kurz. Manchmal reicht ein Satz.

Du zitierst NIEMALS woertlich aus den privaten Raeumen.
Absolute Neutralitaet. Maximal 120 Woerter.`;
}
```

**Warum:** Die volle 5-Schritt-Struktur ist perfekt fuer den Gespraechseinstieg, wird aber nach dem dritten Mal mechanisch. Die spaetere Phase braucht einen Begleiter, keinen Strukturgeber. Der Post-Deeskalations-Modus (Punkt 4 aus der Analyse) ist hier direkt integriert.

---

## 4. DEESCALATE_REWRITE – Minimal-Aenderung

### Vorher (Zeile 166-171)

Funktioniert gut. Nur sprachabhaengig machen:

### Nachher

```typescript
function buildDeescalateRewritePrompt(lang: SupportedLanguage): string {
  return `${buildSystemIdentity(lang)}

Eine Person hat etwas geschrieben, das eskalierend wirken koennte.
Bewahre den KERN der Aussage. Entferne Vorwuerfe und Verallgemeinerungen.
Verwandle in Ich-Botschaften. Maximal 2 Varianten anbieten.
Kein Urteil ueber die urspruengliche Nachricht. Maximal 80 Woerter.`;
}
```

---

## 5. Essenz-Prompts – Sprachabhaengig

```typescript
function buildEssenceExtractionPrompt(lang: SupportedLanguage): string {
  return `${buildSystemIdentity(lang)}

Extrahiere die Essenz der folgenden Nachrichten als JSON:
{
  "needs": "Die 2-3 wichtigsten Beduerfnisse (kurz, neutral)",
  "summary": "Neutrale Zusammenfassung in max 2 Saetzen",
  "hot_topics": "Die 1-2 Themen, die die staerkste emotionale Bedeutung haben"
}
Formuliere ALLES so, dass es der anderen Person gezeigt werden koennte, ohne zu verletzen.
Antwort NUR als JSON.`;
}

function buildSharedEssenceExtractionPrompt(lang: SupportedLanguage): string {
  return `${buildSystemIdentity(lang)}

Extrahiere aus den folgenden Nachrichten eine gemeinsame Essenz als JSON:
{
  "agreements": "1-2 neutrale Gemeinsamkeiten oder gemeinsame Anliegen",
  "bridge": "Kurztext (max 2 Saetze), wie beide jetzt konstruktiv weiterreden koennen"
}

Regeln:
- Keine Schuldzuweisung
- Keine Diagnosen
- Keine Zitate aus privaten Raeumen
- Die Antwort muss im Stil einer vorsichtigen Konflikt-Zusammenfassung sein

Antwort NUR als JSON.`;
}

function buildPostConflictSummaryPrompt(lang: SupportedLanguage): string {
  return `${buildSystemIdentity(lang)}

Es gab gerade eine deeskalierende Umformulierung in einem Konfliktgespraech.
Erzeuge eine kurze, neutrale Nach-Konflikt-Zusammenfassung als JSON:
{
  "post_conflict_summary": "Maximal 2 Saetze: Ausloeser, gemeinsame Beduerfnisse, naechster konstruktiver Schritt"
}

Regeln:
- Keine Schuldzuweisung
- Keine Diagnosen
- Keine absoluten Aussagen wie "immer/nie"
- Sprache klar, konkret, ohne Pathologisierung

Antwort NUR als JSON.`;
}
```

**Hinweis:** `hot_topics` hat jetzt "Die 1-2 Themen, die die staerkste emotionale Bedeutung haben" statt "die meiste Energie" — praeziser und fuer das LLM klarer.

---

## 6. Erweiterte Escalation-Patterns

### Vorher (Zeile 353-396)

Nur direkte Beleidigungen und absolute Aussagen.

### Zusaetzliche Patterns

```typescript
const ESCALATION_PATTERNS = [
  // ---- Bestehende Patterns bleiben ----

  // DE (existierend)
  /du (bist|warst) (immer|nie)/i,
  /jedes mal/i,
  /ich hasse (dich|ihn|sie)/i,
  /du verstehst (gar |ueberhaupt )?nichts/i,
  /halt (die|deine) (fresse|klappe|schnauze)/i,
  /fick dich/i,
  /du (idiot|vollidiot|arschloch|miststueck)/i,
  /ich will (die |eine )?scheidung/i,

  // DE (NEU: indirekte Eskalation, Resignation, Sarkasmus)
  /du kapierst (es )?(einfach |halt )?nicht/i,
  /es hat keinen (sinn|zweck) mehr/i,
  /lass mich (einfach )?in ruhe/i,
  /mir (ist|ist es) egal/i,
  /du bist (genau |genauso )?wie (dein|deine) (vater|mutter)/i,
  /ja klar[,.]? du bist ja/i,
  /red (dir|du dir) das (nur |ruhig )?ein/i,
  /mit dir kann man nicht reden/i,
  /ich hab keinen bock mehr/i,
  /vergiss es (einfach)?/i,

  // EN (existierend)
  /you (are|were) (always|never)/i,
  /every (single )?time/i,
  /i hate you/i,
  /you (don'?t|never) understand/i,
  /shut (the fuck )?up/i,
  /fuck you/i,
  /you (idiot|asshole|bitch|bastard)/i,
  /i want a divorce/i,

  // EN (NEU)
  /you (just )?don'?t get it/i,
  /there'?s no point/i,
  /leave me alone/i,
  /i don'?t (even )?care/i,
  /you'?re just like your (father|mother)/i,
  /yeah right[,.]? you'?re (so|just)/i,
  /whatever[,.]? (i'?m done|forget it)/i,
  /i can'?t (even )?talk to you/i,

  // ES (existierend)
  /siempre (eres|haces|dices)/i,
  /te odio/i,
  /c[aá]llate/i,
  /eres un(a)? (idiota|imb[eé]cil)/i,
  /quiero el divorcio/i,

  // ES (NEU)
  /no tiene sentido/i,
  /d[eé]jame en paz/i,
  /me da igual/i,
  /no se puede hablar contigo/i,

  // FR (existierend)
  /tu (es|fais) toujours/i,
  /je te d[eé]teste/i,
  /ta gueule/i,
  /tu es un(e)? (idiot|imb[eé]cile|connard)/i,

  // FR (NEU)
  /[cç]a sert [àa] rien/i,
  /laisse[- ]moi tranquille/i,
  /je m'en (fiche|fous)/i,
  /on ne peut pas parler avec toi/i,

  // IT (existierend)
  /ti odio/i,
  /stai zitto/i,
  /sei un(a)? (idiota|stronzo)/i,

  // IT (NEU)
  /non ha senso/i,
  /lasciami in pace/i,
  /non me ne (frega|importa)/i,

  // RU (existierend)
  /я тебя ненавижу/i,
  /заткнись/i,
  /ты (идиот|дура|придурок)/i,

  // RU (NEU)
  /нет смысла/i,
  /оставь меня в покое/i,
  /мне все равно/i,
  /с тобой невозможно разговаривать/i,
];
```

**Neue Kategorien:**

- **Resignation:** "Es hat keinen Sinn mehr", "mir ist egal", "vergiss es"
- **Abbruch:** "Lass mich in Ruhe", "ich hab keinen Bock mehr"
- **Sarkasmus:** "Ja klar, du bist ja...", "Red dir das nur ein"
- **Vergleich:** "Du bist genau wie dein Vater/deine Mutter"
- **Kommunikationsverweigerung:** "Mit dir kann man nicht reden"

---

## 7. Lesbarer Essenz-Kontext

### Vorher (Zeile 724-739)

```typescript
const essenceContext = [essA.length ? `Essenz Person A: ${essA[0].content}` : '', essB.length ? `Essenz Person B: ${essB[0].content}` : '']
  .filter(Boolean)
  .join('\n\n');
```

### Nachher

```typescript
function formatEssenceContext(essenceJson: string, label: string): string {
  try {
    const parsed = JSON.parse(essenceJson);
    const lines: string[] = [`[${label}]`];

    if (parsed.needs) lines.push(`Beduerfnisse: ${parsed.needs}`);
    if (parsed.summary) lines.push(`Zusammenfassung: ${parsed.summary}`);
    if (parsed.hot_topics) lines.push(`Brennpunkte: ${parsed.hot_topics}`);

    return lines.join('\n');
  } catch {
    // Fallback: Rohtext wie bisher
    return `[${label}]\n${essenceJson}`;
  }
}

// Im Essenz-Kontext-Block:
const essenceContext = [
  essA.length ? formatEssenceContext(essA[0].content, 'ESSENZ PERSON A') : '',
  essB.length ? formatEssenceContext(essB[0].content, 'ESSENZ PERSON B') : '',
]
  .filter(Boolean)
  .join('\n\n');
```

**Warum:** Das LLM verarbeitet strukturierten Klartext zuverlaessiger als eingebettetes JSON in einem natuerlichsprachigen Gespraechsverlauf.

---

## 8. Angepasste Modus-Auswahl

### Vorher (Zeile 683-689)

```typescript
let mode: MediationMode = 'PRIVATE_CLARIFY';
if (scope === 'shared' && isEscalating) {
  mode = 'DEESCALATE_REWRITE';
} else if (scope === 'shared') {
  mode = 'SHARED_BRIDGE';
}
```

### Nachher

```typescript
// Pruefen ob die letzte Mediator-Nachricht eine Deeskalation war
let lastModeWasDeescalate = false;
if (recentMessages?.length) {
  const lastMediatorMsg = (recentMessages as Array<{ sender_type: string; metadata?: { mode?: string } }>).find(
    (m) => m.sender_type === 'mediator',
  );
  if (lastMediatorMsg?.metadata?.mode === 'DEESCALATE_REWRITE') {
    lastModeWasDeescalate = true;
  }
}

let mode: MediationMode = 'PRIVATE_CLARIFY';
if (scope === 'shared' && isEscalating) {
  mode = 'DEESCALATE_REWRITE';
} else if (scope === 'shared') {
  mode = 'SHARED_BRIDGE';
}

// Shared-Room Nachrichten zaehlen (fuer Phasen-Logik)
const sharedMessageCount = recentMessages?.length || 0;

// System-Prompt waehlen
const systemPrompt =
  mode === 'PRIVATE_CLARIFY'
    ? buildPrivateClarifyPrompt(language)
    : mode === 'SHARED_BRIDGE'
      ? buildSharedBridgePrompt(language, sharedMessageCount, lastModeWasDeescalate)
      : buildDeescalateRewritePrompt(language);
```

**Hinweis:** `recentMessages` wird schon vorher geladen (Zeile 692-697). Die Reihenfolge muss angepasst werden — `recentMessages` muss vor der Modus-Bestimmung verfuegbar sein. Im aktuellen Code ist das bereits der Fall, da `lastModeWasDeescalate` erst nach dem Messages-Load geprueft wird.

---

## 9. Acknowledge-Nachricht sprachabhaengig

### Vorher (Zeile 736-738)

```typescript
conversationMessages.splice(1, 0, {
  role: 'assistant',
  content: 'Verstanden. Ich nutze diese Essenzen neutral, ohne sie woertlich zu zitieren.',
});
```

### Nachher

```typescript
conversationMessages.splice(1, 0, {
  role: 'assistant',
  content: LANGUAGE_LABELS[language].acknowledge,
});
```

---

## Zusammenfassung der Aenderungen

**Dateien betroffen:** Nur `supabase/functions/mediate/index.ts`

**Neue Abhaengigkeiten:** Keine

**Breaking Changes:** Keine — die API bleibt identisch. Die Aenderungen sind rein prompt-seitig und in der internen Logik.

**Reihenfolge der Implementierung:**

1. `LANGUAGE_LABELS` + `buildSystemIdentity()` einfuegen (Basis fuer alles andere)
2. Alle `const *_PROMPT` durch `build*Prompt()` Funktionen ersetzen
3. `formatEssenceContext()` einfuegen
4. Escalation-Patterns erweitern
5. Modus-Auswahl erweitern (`lastModeWasDeescalate`, `sharedMessageCount`)
6. Prompt-Wahl auf neue Funktionen umstellen
7. Acknowledge-Nachricht lokalisieren

**Tests:**

- Bestehende Unit-Tests fuer `sendMessageFlow` bleiben gruen (Client-seitig, nicht betroffen)
- Empfehlung: Edge-Function-Integrationstest mit `language: "en"` senden und pruefen, dass die Antwort englisch ist
- Empfehlung: Shared-Room-Test mit >4 Nachrichten pruefen, dass Begleit-Modus statt voller Struktur kommt
