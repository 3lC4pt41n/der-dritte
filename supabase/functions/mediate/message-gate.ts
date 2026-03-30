// ============================================================
// DER DRITTE – Per-Message Gate for Shared Room v2
// ============================================================
// Evaluates each shared room message individually and decides:
//   - direct:  raw message visible to other participant
//   - mediated: only mediator reframe visible
//   - interject: message passes through, but mediator comments on trend
//
// See: docs/decisions/adr-shared-room-v2.md
// ============================================================

import type { IntensityLevel, IntensityTrail, RelationshipType, ThreadMessageRow } from './types.ts';
import { ESCALATION_PATTERNS, checkEscalation, countEscalationHits } from './safety.ts';

// ---- Gate Result ----

export interface GateResult {
  /** true → message content is reframed by mediator before other participant sees it */
  shouldMediate: boolean;
  /** true → message passes as direct, but mediator posts a moderating interjection after */
  shouldInterject: boolean;
  /** logging reason for the decision */
  reason: string;
  /** which patterns / signals contributed */
  signals: string[];
  /** assessed intensity of this individual message */
  intensity: IntensityLevel;
}

// ---- Accusation & Blame Patterns ----
// Direct accusations, global statements, insults, ultimatums.
// These are NOT safety-critical (no crisis) but harmful in a mediation context.

const ACCUSATION_PATTERNS = [
  // DE
  /du hast gelogen/i,
  /du bist schuld/i,
  /du (bist|warst) (so )?(egoistisch|unfair|gemein|respektlos|falsch|hinterhältig)/i,
  /wegen dir/i,
  /das ist (nur |allein )?deine schuld/i,
  /du hast (alles|nichts|es) (kaputt|ruiniert|zerstört|verbockt)/i,
  /du k[uü]mmerst dich (nie|nicht) um/i,

  // EN
  /you (lied|are lying)/i,
  /it's your fault/i,
  /you are (so )?(selfish|unfair|mean|disrespectful|fake|manipulative)/i,
  /because of you/i,
  /you ruined (everything|it|this)/i,
  /you never (care|listen|help|do anything)/i,
  /you always (do this|mess up|make it about you)/i,

  // ES
  /es tu culpa/i,
  /t[uú] (mentiste|eres ego[ií]sta|eres injust[oa])/i,
  /por tu culpa/i,
  /t[uú] arruinaste todo/i,

  // FR
  /c'est (ta|de ta) faute/i,
  /tu (as menti|es [eé]go[ïi]ste|es injuste)/i,
  /[aà] cause de toi/i,
  /tu as tout (g[aâ]ch[eé]|ruin[eé])/i,

  // IT
  /[eè] colpa tua/i,
  /hai mentito/i,
  /sei (egoista|ingiust[oa])/i,
  /per colpa tua/i,

  // PT
  /[eé] culpa (tua|sua)/i,
  /voc[eê] mentiu/i,
  /voc[eê] [eé] ego[ií]sta/i,
  /por (sua|tua) culpa/i,

  // TR
  /senin y[uü]z[uü]nden/i,
  /yalan s[oö]yledin/i,
  /sen bencilsin/i,
  /her ?[sş]eyi mahvettin/i,

  // RU
  /ты виноват[а]?/i,
  /из-за тебя/i,
  /ты (врал[а]?|обманул[а]?)/i,
  /ты (эгоист(ка)?|несправедлив[а]?)/i,

  // AR
  /انت السبب|أنت السبب/i,
  /كذبت|أنت كاذب|أنتِ كاذبة/i,
  /بسببك/i,
  /أنت أناني|أنتِ أنانية/i,

  // HE
  /אתה אשם|את אשמה/i,
  /בגללך/i,
  /שיקרת/i,
  /אתה אגואיסט|את אגואיסטית/i,
];

// ---- Ultimatum Patterns ----

const ULTIMATUM_PATTERNS = [
  // DE
  /wenn du nicht .{3,}, dann/i,
  /entweder .{3,} oder/i,
  /ich (gehe|ziehe aus|reiche die scheidung ein)/i,
  /das war's|das wars|ich bin fertig mit dir/i,

  // EN
  /if you don't .{3,}, (then )?i('ll| will)/i,
  /either .{3,} or /i,
  /i'm (leaving|done with you|filing for divorce)/i,
  /that's it|we're done/i,

  // ES
  /si no .{3,}, (entonces )?yo/i,
  /me voy|se acab[oó]/i,

  // FR
  /si tu ne .{3,}, (alors )?je/i,
  /c'est fini|je pars/i,
];

// ---- Insult Patterns ----
// Distinct from escalation: personal attacks on character/intelligence

const INSULT_PATTERNS = [
  // DE
  /du (idiot|trottel|vollidiot|depp|dummkopf|versager|loser|arschloch)/i,
  /halt('s| dein(e)?) (maul|fresse|klappe)/i,
  /du bist (so )?dumm/i,
  /du bist (so )?erbärmlich/i,

  // EN
  /you (idiot|moron|loser|asshole|piece of shit)/i,
  /shut (the fuck )?up/i,
  /you('re| are) (so )?stupid/i,
  /you('re| are) pathetic/i,

  // ES
  /eres (un |una )?(idiota|imbécil|estúpid[oa]|inútil|pendej[oa])/i,
  /cállate/i,

  // FR
  /tu es (un |une )?(idiot[e]?|imbécile|stupide|nul|nulle|con|conne)/i,
  /ta gueule|ferme[- ]la/i,

  // RU
  /ты (идиот(ка)?|дебил(ка)?|дура[кч]?|тупой|тупая)/i,
  /заткнись/i,
];

// ---- Core Gate Function ----

export function evaluateSharedMessage(
  message: string,
  recentMessages: ThreadMessageRow[],
  relationshipType: RelationshipType,
  currentTrail: IntensityTrail | null,
): GateResult {
  const signals: string[] = [];
  const text = message.trim();

  // 1. Escalation patterns (from safety.ts) → mediate
  const recentUserTexts = recentMessages
    .filter((m) => m.sender_type === 'user')
    .map((m) => m.content);
  const isEscalating = checkEscalation(text, recentUserTexts);
  if (isEscalating) {
    const hits = ESCALATION_PATTERNS.filter((p) => p.test(text));
    signals.push(...hits.map((p) => `escalation:${p.source.slice(0, 30)}`));
    return {
      shouldMediate: true,
      shouldInterject: false,
      reason: 'escalation_detected',
      signals,
      intensity: 'high',
    };
  }

  // 2. Insult patterns → mediate
  const insultHits = INSULT_PATTERNS.filter((p) => p.test(text));
  if (insultHits.length > 0) {
    signals.push(...insultHits.map((p) => `insult:${p.source.slice(0, 30)}`));
    return {
      shouldMediate: true,
      shouldInterject: false,
      reason: 'insult_detected',
      signals,
      intensity: 'high',
    };
  }

  // 3. Direct accusations / blame → mediate
  const accusationHits = ACCUSATION_PATTERNS.filter((p) => p.test(text));
  if (accusationHits.length > 0) {
    signals.push(...accusationHits.map((p) => `accusation:${p.source.slice(0, 30)}`));
    return {
      shouldMediate: true,
      shouldInterject: false,
      reason: 'accusation_detected',
      signals,
      intensity: 'medium',
    };
  }

  // 4. Ultimatum patterns → mediate
  const ultimatumHits = ULTIMATUM_PATTERNS.filter((p) => p.test(text));
  if (ultimatumHits.length > 0) {
    signals.push(...ultimatumHits.map((p) => `ultimatum:${p.source.slice(0, 30)}`));
    return {
      shouldMediate: true,
      shouldInterject: false,
      reason: 'ultimatum_detected',
      signals,
      intensity: 'medium',
    };
  }

  // 5. Retrospective escalation: trail shows upward trend across recent messages
  //    but the current single message is benign → interject, don't mediate
  if (
    currentTrail &&
    currentTrail.trend === 'escalating' &&
    currentTrail.sustained_high_turns >= 2
  ) {
    signals.push(`trail_trend:${currentTrail.trend}`);
    signals.push(`sustained_high:${currentTrail.sustained_high_turns}`);
    return {
      shouldMediate: false,
      shouldInterject: true,
      reason: 'retrospective_escalation_trend',
      signals,
      intensity: 'medium',
    };
  }

  // 6. Trailing escalation in recent messages (not the current one)
  const trailingHits = countEscalationHits(recentUserTexts);
  if (trailingHits >= 2) {
    signals.push(`trailing_escalation:${trailingHits}`);
    return {
      shouldMediate: false,
      shouldInterject: true,
      reason: 'trailing_escalation_pattern',
      signals,
      intensity: 'medium',
    };
  }

  // 7. Default: pass through directly
  return {
    shouldMediate: false,
    shouldInterject: false,
    reason: 'clean',
    signals: [],
    intensity: 'low',
  };
}
