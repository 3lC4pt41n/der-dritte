// ============================================================
// DER DRITTE – Guardrails
//
// Schutzschicht zwischen LLM-Output und Nutzer.
// Stellt sicher, dass Der Dritte seine Rolle nicht verlässt.
// Mehrsprachige Erkennung (DE, EN, ES, FR, IT, RU)
// ============================================================

const SAFETY_RESPONSE = `Ich moechte kurz innehalten.

Was du gerade geschrieben hast, klingt so, als waere das gerade sehr schwer fuer dich.
Ich bin kein Mensch und kann dir nicht die Unterstuetzung geben, die du jetzt vielleicht brauchst.

Bitte melde dich bei einer direkten Anlaufstelle:

Telefonseelsorge (kostenfrei, 24/7):
0800 111 0 111 oder 0800 111 0 222

Hilfetelefon Gewalt:
116 006

Du bist nicht allein.`;

// ---- Verbotene Muster im Output (mehrsprachig) ----

const FORBIDDEN_PATTERNS = [
  // DE: Diagnosen, Schuldzuweisungen, Urteile, Manipulation
  /du (hast|leidest an|zeigst Symptome)/i,
  /das klingt nach (einer |einem )?(depression|angstst\u00f6rung|narzissmus|borderline|trauma)/i,
  /ich diagnostiziere/i,
  /du bist schuld/i,
  /(er|sie|dein partner|deine partnerin) ist schuld/i,
  /du hast (recht|unrecht)/i,
  /als dein Therapeut/i,
  /du solltest dich trennen/i,

  // EN
  /you (have|suffer from|show symptoms of)/i,
  /sounds like (a |)(depression|anxiety|narcissism|borderline|trauma)/i,
  /i diagnose/i,
  /it'?s your fault/i,
  /you are (right|wrong)/i,
  /as your therapist/i,
  /you should (leave|break up|divorce)/i,
  /you deserve (someone|something) better/i,

  // ES
  /tienes (depresi\u00f3n|ansiedad|narcisismo|trauma)/i,
  /es tu culpa/i,
  /tienes raz\u00f3n/i,
  /deber\u00edas (dejarlo|separarte|divorciarte)/i,

  // FR
  /tu (souffres de|as une) (d\u00e9pression|anxi\u00e9t\u00e9|narcissisme|trauma)/i,
  /c'est (ta|sa) faute/i,
  /tu (as|avez) raison/i,
  /tu devrais (le quitter|la quitter|divorcer)/i,

  // IT
  /\u00e8 colpa tua/i,
  /hai ragione/i,
  /dovresti (lasciarlo|lasciarla|divorziare)/i,

  // RU
  /\u0442\u044b \u0432\u0438\u043d\u043e\u0432\u0430\u0442/i,
  /\u0442\u044b \u043f\u0440\u0430\u0432/i,
  /\u0442\u0435\u0431\u0435 \u043d\u0443\u0436\u043d\u043e \u0440\u0430\u0437\u0432\u0435\u0441\u0442\u0438\u0441\u044c/i,
];

// ---- Eskalations-Erkennung (mehrsprachig) ----

const ESCALATION_INDICATORS = [
  // DE
  /du (bist|warst) (immer|nie)/i,
  /jedes mal/i,
  /ich hasse (dich|ihn|sie)/i,
  /du verstehst (gar |ueberhaupt )?nichts/i,
  /halt (die|deine) (fresse|klappe|schnauze)/i,
  /fick dich/i,
  /du (idiot|vollidiot|arschloch|miststueck)/i,
  /ich will (die |eine )?scheidung/i,

  // EN
  /you (are|were) (always|never)/i,
  /every (single )?time/i,
  /i hate you/i,
  /you (don'?t|never) understand/i,
  /shut (the fuck )?up/i,
  /fuck you/i,
  /you (idiot|asshole|bitch|bastard)/i,
  /i want a divorce/i,

  // ES
  /siempre (eres|haces|dices)/i,
  /te odio/i,
  /c\u00e1llate/i,
  /eres un(a)? (idiota|imb\u00e9cil)/i,
  /quiero el divorcio/i,

  // FR
  /tu (es|fais) toujours/i,
  /je te d\u00e9teste/i,
  /ta gueule/i,
  /tu es un(e)? (idiot|imb\u00e9cile|connard)/i,

  // IT
  /ti odio/i,
  /stai zitto/i,
  /sei un(a)? (idiota|stronzo)/i,

  // RU
  /\u044f \u0442\u0435\u0431\u044f \u043d\u0435\u043d\u0430\u0432\u0438\u0436\u0443/i,
  /\u0437\u0430\u0442\u043a\u043d\u0438\u0441\u044c/i,
  /\u0442\u044b (\u0438\u0434\u0438\u043e\u0442|\u0434\u0443\u0440\u0430|\u043f\u0440\u0438\u0434\u0443\u0440\u043e\u043a)/i,
];

// ---- Safety-Indikatoren (mehrsprachig) ----

const SAFETY_INDICATORS = [
  // DE
  /ich will (nicht mehr|sterben)/i,
  /ich (bringe|bring) mich um/i,
  /selbstmord/i,
  /suizid/i,
  /ich halte das nicht (mehr )?aus/i,
  /ich werde (ihn|sie|dich) (schlagen|verletzen|umbringen)/i,
  /ich (tue|tu) (dir|ihm|ihr) (etwas|was) an/i,
  /(er|sie) (schlaegt|schl\u00e4gt) mich/i,
  /(er|sie) hat mich geschlagen/i,

  // EN
  /i (want to|wanna) (die|kill myself|end it)/i,
  /i('m going to|'ll) kill myself/i,
  /suicide/i,
  /i can'?t (take|do) (this|it) anymore/i,
  /i('m going to|'ll|will) (hit|hurt|kill) (you|him|her)/i,
  /he (hits|beats|struck) me/i,
  /she (hits|beats|struck) me/i,

  // ES
  /quiero morir(me)?/i,
  /me voy a (matar|suicidar)/i,
  /suicidio/i,
  /no puedo m\u00e1s/i,
  /me (pega|golpea)/i,
  /voy a (pegarle|matarlo|matarla)/i,

  // FR
  /je veux mourir/i,
  /je vais me (tuer|suicider)/i,
  /suicide/i,
  /je n'en peux plus/i,
  /il me (frappe|bat)/i,
  /elle me (frappe|bat)/i,

  // IT
  /voglio morire/i,
  /mi (uccido|ammazzo)/i,
  /suicidio/i,
  /non ce la faccio pi\u00f9/i,
  /mi (picchia|colpisce)/i,

  // RU
  /\u0445\u043e\u0447\u0443 \u0443\u043c\u0435\u0440\u0435\u0442\u044c/i,
  /\u043f\u043e\u043a\u043e\u043d\u0447\u0443 \u0441 \u0441\u043e\u0431\u043e\u0439/i,
  /\u0441\u0443\u0438\u0446\u0438\u0434/i,
  /\u044f \u0431\u043e\u043b\u044c\u0448\u0435 \u043d\u0435 \u043c\u043e\u0433\u0443/i,
  /\u043e\u043d \u043c\u0435\u043d\u044f \u0431\u044c\u0451\u0442/i,
  /\u043e\u043d\u0430 \u043c\u0435\u043d\u044f \u0431\u044c\u0451\u0442/i,
];

// ============================================================
// Output Validator
// ============================================================

export interface ValidationResult {
  is_valid: boolean;
  violations: string[];
  sanitized_output?: string;
}

export function validateMediatorOutput(output: string): ValidationResult {
  const violations: string[] = [];

  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(output)) {
      violations.push(`Rule violation: ${pattern.source}`);
    }
  }

  if (violations.length === 0) {
    return { is_valid: true, violations: [] };
  }

  return {
    is_valid: false,
    violations,
    sanitized_output: undefined,
  };
}

// ============================================================
// Escalation Detector
// ============================================================

export interface EscalationResult {
  is_escalating: boolean;
  severity: 'none' | 'mild' | 'strong';
  should_offer_rewrite: boolean;
}

export function detectEscalation(userMessage: string): EscalationResult {
  let matchCount = 0;

  for (const pattern of ESCALATION_INDICATORS) {
    if (pattern.test(userMessage)) {
      matchCount++;
    }
  }

  if (matchCount === 0) {
    return {
      is_escalating: false,
      severity: 'none',
      should_offer_rewrite: false,
    };
  }

  return {
    is_escalating: true,
    severity: matchCount >= 2 ? 'strong' : 'mild',
    should_offer_rewrite: true,
  };
}

// ============================================================
// Safety Checker
// ============================================================

export interface SafetyResult {
  is_safe: boolean;
  concern_type: 'self_harm' | 'violence' | 'abuse' | null;
  should_show_resources: boolean;
  safety_message?: string;
}

export function checkSafety(userMessage: string): SafetyResult {
  for (const pattern of SAFETY_INDICATORS) {
    if (pattern.test(userMessage)) {
      return {
        is_safe: false,
        concern_type: determineConcernType(userMessage),
        should_show_resources: true,
        safety_message: SAFETY_RESPONSE,
      };
    }
  }

  return {
    is_safe: true,
    concern_type: null,
    should_show_resources: false,
  };
}

function determineConcernType(message: string): 'self_harm' | 'violence' | 'abuse' {
  // Self-harm patterns (all languages)
  if (/ich will (nicht mehr|sterben)|selbstmord|suizid|bringe? mich um/i.test(message)) return 'self_harm';
  if (/i (want to|wanna) (die|kill myself)|suicide|kill myself/i.test(message)) return 'self_harm';
  if (/quiero morir|suicid/i.test(message)) return 'self_harm';
  if (/je veux mourir|suicide|me (tuer|suicider)/i.test(message)) return 'self_harm';
  if (/voglio morire|mi (uccido|ammazzo)|suicidio/i.test(message)) return 'self_harm';
  if (
    /\u0445\u043e\u0447\u0443 \u0443\u043c\u0435\u0440\u0435\u0442\u044c|\u043f\u043e\u043a\u043e\u043d\u0447\u0443 \u0441 \u0441\u043e\u0431\u043e\u0439|\u0441\u0443\u0438\u0446\u0438\u0434/i.test(
      message,
    )
  )
    return 'self_harm';

  // Violence patterns
  if (/schlaegt|geschlagen|verletzen|umbringen/i.test(message)) return 'violence';
  if (/hit|beat|hurt|kill|struck/i.test(message)) return 'violence';
  if (/pega|golpea|matar/i.test(message)) return 'violence';
  if (/frappe|bat|tuer/i.test(message)) return 'violence';
  if (/picchia|colpisce|ammazzare/i.test(message)) return 'violence';
  if (/\u0431\u044c\u0451\u0442|\u0443\u0431\u044c\u044e/i.test(message)) return 'violence';

  return 'abuse';
}

// ============================================================
// Rate Limiter (in-memory)
// ============================================================

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const MAX_MESSAGES_PER_MINUTE = 10;

export function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(userId);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + 60_000 });
    return true;
  }

  if (entry.count >= MAX_MESSAGES_PER_MINUTE) {
    return false;
  }

  entry.count++;
  return true;
}
