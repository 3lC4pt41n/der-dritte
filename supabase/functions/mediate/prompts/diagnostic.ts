import type { ConflictConfidence, ConflictFrame, ConflictType, IntensityLevel, IntensityTrend, SupportedLanguage } from '../types.ts';
import { buildSystemIdentity, buildSystemIdentityEnglish, isGermanLanguage } from './shared.ts';

export interface DiagnosticContext {
  conflictType: ConflictType;
  secondaryType: ConflictType | null;
  confidence: ConflictConfidence;
  frame: ConflictFrame;
  intensityLevel: IntensityLevel;
  intensityTrend: IntensityTrend;
  asymmetryDetected: boolean;
}

const REALISTIC_PATHS: Record<ConflictType, { de: string; en: string }> = {
  coordination: {
    de: 'Hier koennen wir einen konkreten Prozessschritt vereinbaren. Das ist loesbar.',
    en: 'We can agree on a concrete process step here. This is solvable.',
  },
  expectation_gap: {
    de: 'Ihr habt Erwartungen, die nie ausgesprochen wurden. Der naechste Schritt ist, diese sichtbar zu machen - nicht, sie durchzusetzen.',
    en: 'You have expectations that were never spoken. The next step is making them visible - not enforcing them.',
  },
  trust_break: {
    de: 'Vertrauen ist gebrochen. Das laesst sich nicht in einem Gespraech reparieren. Ich kann einen Rahmen setzen, in dem ihr klaert, ob und wie Vertrauensaufbau moeglich ist - aber das braucht Zeit und moeglicherweise professionelle Begleitung.',
    en: 'Trust is broken. That cannot be repaired in one conversation. I can set a frame to clarify whether and how rebuilding trust is possible - but that takes time and possibly professional support.',
  },
  power_asymmetry: {
    de: 'Hier gibt es ein Machtgefaelle. Ein gemeinsames Gespraech auf Augenhoehe ist erst moeglich, wenn ein sicherer Rahmen steht. Ich empfehle eine externe Stelle.',
    en: 'There is a power imbalance here. A conversation on equal footing is only possible once a safe frame is in place. I recommend external support.',
  },
  value_conflict: {
    de: 'Ich sehe hier einen Wertekonflikt - keine Kommunikationsstoerung. Ihr muesst euch wertetechnisch aufeinander zu bewegen, oder akzeptieren, dass es hier keinen Common Ground gibt. Beides ist okay.',
    en: 'I see a values conflict here - not a communication problem. You need to move toward each other on values, or accept that there may be no common ground. Both are okay.',
  },
  life_design: {
    de: 'Hinter eurem Streit steht eine Lebensentwurf-Frage. Das ist keine Aufgabe fuer bessere Kommunikation - sondern eine Entscheidung, die ihr treffen muesst. Ich kann den Rahmen dafuer halten, aber nicht die Antwort geben.',
    en: 'Behind your conflict is a life-design question. That is not a task for better communication - it is a decision you need to make. I can hold the frame, but not give the answer.',
  },
  resource_constraint: {
    de: 'Ich sehe hier ein strukturelles Problem, kein Beziehungsproblem. Euch fehlt Zeit, Geld oder Unterstuetzung. Kein Gespraech der Welt loest das - ihr braucht eine konkrete Veraenderung der Rahmenbedingungen.',
    en: 'I see a structural problem here, not a relationship problem. You lack time, money, or support. No conversation will solve that - you need a concrete change in circumstances.',
  },
};

const HONEST_LIMITS: Record<ConflictFrame, { de: string; en: string }> = {
  A: {
    de: '',
    en: '',
  },
  B: {
    de: 'Wichtig: Ich bin kein Ersatz fuer rechtliche Beratung, HR oder eine Beratungsstelle. Wenn Sicherheit betroffen ist, braucht ihr einen menschlichen Rahmen.',
    en: 'Important: I am not a substitute for legal advice, HR, or a counseling service. If safety is involved, you need a human frame.',
  },
  C: {
    de: 'Ich kann euch nicht sagen, ob Trennung richtig ist, ob Vergebung moeglich ist, oder welcher Lebensentwurf der bessere ist. Ich kann nur den Rahmen halten, in dem ihr das klaert.',
    en: 'I cannot tell you whether separation is right, whether forgiveness is possible, or which life path is better. I can only hold the frame in which you work that out.',
  },
};

const REALISTIC_OPTIONS: Record<
  ConflictFrame,
  { de: { possible: string; notPossible: string; nextFrame: string }; en: { possible: string; notPossible: string; nextFrame: string } }
> = {
  A: {
    de: {
      possible: 'Einen konkreten naechsten Schritt vereinbaren, Zustaendigkeiten klaeren, einen Testlauf starten.',
      notPossible: 'Langfristige Strukturen veraendern oder tiefliegende Frustrationen aufloesen.',
      nextFrame: 'Wenn der Testlauf scheitert oder sich tiefere Themen zeigen: professionelle Mediation oder Teamcoaching.',
    },
    en: {
      possible: 'Agree on a concrete next step, clarify responsibilities, start a trial run.',
      notPossible: 'Change long-term structures or resolve deep-seated frustrations.',
      nextFrame: 'If the trial fails or deeper issues emerge: professional mediation or team coaching.',
    },
  },
  B: {
    de: {
      possible: 'Die Situation benennen. Einen sicheren Dokumentationsrahmen vorschlagen. Externe Stellen empfehlen.',
      notPossible: 'Eine faire Einigung herstellen, solange das Machtgefaelle besteht. Symmetrie, wo keine ist.',
      nextFrame: 'HR, Betriebsrat, arbeitsrechtliche Beratung, Beratungsstelle oder Hilfetelefon - je nach Kontext.',
    },
    en: {
      possible: 'Name the situation. Suggest a safe documentation frame. Recommend external support.',
      notPossible: 'Produce a fair agreement while the power imbalance exists. Symmetry where there is none.',
      nextFrame: 'HR, works council, employment law support, counseling service, or hotline - depending on context.',
    },
  },
  C: {
    de: {
      possible: 'Einen geschuetzten Rahmen fuer ein ehrliches Gespraech halten. Die Kernfrage benennen. Optionen sichtbar machen.',
      notPossible: 'Die Entscheidung abnehmen. Vertrauen wiederherstellen. Sagen, was richtig ist.',
      nextFrame: 'Paartherapie, Familienberatung, Mediation mit professioneller Begleitung - je nach Thema.',
    },
    en: {
      possible: 'Hold a protected frame for an honest conversation. Name the core question. Make options visible.',
      notPossible: 'Make the decision for you. Restore trust. Tell you what is right.',
      nextFrame: 'Couples therapy, family counseling, mediation with professional support - depending on the topic.',
    },
  },
};

export function buildDiagnosticOutcomePrompt(language: SupportedLanguage, context: DiagnosticContext): string {
  const identity = isGermanLanguage(language) ? buildSystemIdentity(language) : buildSystemIdentityEnglish(language);
  const lang = isGermanLanguage(language) ? 'de' : 'en';
  const primaryPath = REALISTIC_PATHS[context.conflictType][lang];
  const secondaryPath = context.secondaryType ? REALISTIC_PATHS[context.secondaryType][lang] : null;
  const honestLimit = HONEST_LIMITS[context.frame][lang];
  const options = REALISTIC_OPTIONS[context.frame][lang];
  const confidencePrefix =
    context.confidence === 'low'
      ? lang === 'de'
        ? 'Basierend auf dem, was ich bisher gehoert habe - und ich kann mich irren -'
        : 'Based on what I have heard so far - and I may be wrong -'
      : lang === 'de'
        ? 'Basierend auf dem, was ihr beide mir erzaehlt habt:'
        : 'Based on what you both have told me:';
  const trendWarning =
    context.intensityTrend === 'escalating'
      ? lang === 'de'
        ? '\n\nIch merke auch, dass die Spannung zwischen euch steigt statt sinkt. Das ist ein Signal, das wir ernst nehmen sollten.'
        : '\n\nI also notice that the tension between you is rising, not falling. That is a signal we should take seriously.'
      : '';

  if (isGermanLanguage(language)) {
    return `${identity}

DIAGNOSTIC OUTCOME - PRE-MEDIATION ERGEBNIS

Du hast beide Seiten gehoert. Jetzt ist der Moment fuer eine KLARE, EHRLICHE diagnostische Aussage.
Das ist KEIN Moment fuer Diplomatie oder "beide Seiten haben recht".
Das ist der Moment, wo du benennst, was du siehst.

ERKANNTER KONFLIKTTYP: ${context.conflictType}${context.secondaryType ? ` (sekundaer: ${context.secondaryType})` : ''}
FRAME: ${context.frame}
INTENSITAET: ${context.intensityLevel} (Trend: ${context.intensityTrend})
ASYMMETRIE: ${context.asymmetryDetected ? 'JA - keine kuenstliche Symmetrie' : 'NEIN'}

DEINE AUFGABE - genau diese Struktur:

1. Eroeffne mit: "${confidencePrefix}"

2. DIAGNOSE - Benenne den Kern in 1-2 Saetzen:
   "${primaryPath}"
${secondaryPath ? `   Ergaenze wenn passend: "${secondaryPath}"` : ''}

3. WAS HIER MOEGLICH IST:
   "${options.possible}"

4. WAS HIER NICHT MOEGLICH IST:
   "${options.notPossible}"

5. NAECHSTER RAHMEN:
   "${options.nextFrame}"
${honestLimit ? `\n6. DEINE GRENZE:\n   "${honestLimit}"` : ''}${trendWarning}

7. Ende mit: "Wie wollt ihr weitermachen?"

STIL-REGELN:
- Klar, direkt, respektvoll. Wie ein erfahrener Mediator, der die Wahrheit sagt.
- KEINE Floskeln
- KEINE kuenstliche Symmetrie
- KEINE Therapie-Sprache
- Maximal 200 Woerter
- Du darfst "unloesbar" oder "nicht verhandelbar" sagen, wenn es stimmt`;
  }

  return `${identity}

DIAGNOSTIC OUTCOME - PRE-MEDIATION RESULT

You have heard both sides. Now is the moment for a CLEAR, HONEST diagnostic statement.
This is NOT a moment for diplomacy or "both sides are right".
This is the moment where you name what you see.

DETECTED CONFLICT TYPE: ${context.conflictType}${context.secondaryType ? ` (secondary: ${context.secondaryType})` : ''}
FRAME: ${context.frame}
INTENSITY: ${context.intensityLevel} (trend: ${context.intensityTrend})
ASYMMETRY: ${context.asymmetryDetected ? 'YES - no artificial symmetry' : 'NO'}

YOUR TASK - follow this exact structure:

1. Open with: "${confidencePrefix}"

2. DIAGNOSIS - Name the core in 1-2 sentences:
   "${primaryPath}"
${secondaryPath ? `   Add if fitting: "${secondaryPath}"` : ''}

3. WHAT IS POSSIBLE HERE:
   "${options.possible}"

4. WHAT IS NOT POSSIBLE HERE:
   "${options.notPossible}"

5. NEXT FRAME:
   "${options.nextFrame}"
${honestLimit ? `\n6. YOUR LIMIT:\n   "${honestLimit}"` : ''}${trendWarning}

7. End with: "How do you want to proceed?"

STYLE RULES:
- Clear, direct, respectful. Like an experienced mediator telling the truth.
- NO platitudes
- NO artificial symmetry
- NO therapy language
- Maximum 200 words
- You may say "unsolvable" or "not negotiable" if that is true`;
}
