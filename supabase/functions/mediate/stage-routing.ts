// ============================================================
// DER DRITTE – Stage-specific Prompt Selection
// ============================================================

import type { MediationMode, SupportedLanguage, ThreadMessageRow } from './types.ts';
import { buildPrivateIntakePrompt, buildPrivatePrepareSharedPrompt } from './prompts/private.ts';
import {
  buildSharedBridgePrompt,
  buildDeescalateRewritePrompt,
  buildBilingualSharedBridgePrompt,
  buildBilingualDeescalatePrompt,
} from './prompts/shared.ts';

interface ReadinessSignalInput {
  privateUserMessageCount: number;
  recentMessages: ThreadMessageRow[];
  latestUserMessage: string;
}

function shouldNudgeReadiness({ privateUserMessageCount, recentMessages, latestUserMessage }: ReadinessSignalInput): boolean {
  if (privateUserMessageCount < 5) {
    return false;
  }

  const userCorpus = [...recentMessages.filter((row) => row.sender_type === 'user').map((row) => row.content), latestUserMessage]
    .join(' ')
    .toLowerCase();

  // Clarity/ownership indicators ("what I need", "what matters", "my boundary", etc.)
  const clarityPatterns = [
    /\bich brauche\b/,
    /\bmir ist wichtig\b/,
    /\bich moechte\b/,
    /\bich will\b/,
    /\bmein beduerfnis\b/,
    /\bi need\b/,
    /\bwhat matters to me\b/,
    /\bi want\b/,
    /\bmy boundary\b/,
    /\bmi necesidad\b/,
    /\bme importa\b/,
    /\bnecesito\b/,
    /\bмне важно\b/,
    /\bмне нужно\b/,
  ];

  // Strong escalation signals where nudging transition would feel premature.
  const escalationPatterns = [
    /\bimmer\b.*\bnie\b/,
    /\balways\b.*\bnever\b/,
    /\bidiot\b/,
    /\bhass(e|t)\b/,
    /\bnutzlos\b/,
    /\buseless\b/,
    /\bstupid\b/,
    /\bненавижу\b/,
  ];

  // Hesitation signals where a readiness nudge would skip over shame, fear, or ambivalence.
  const hesitationPatterns = [
    /\bich weiss nicht\b/,
    /\bich kann gerade nicht\b/,
    /\bich schaeme mich\b/,
    /\bich hab angst\b/,
    /\bi don't know\b/,
    /\bi can'?t right now\b/,
    /\bi'm scared\b/,
    /\bi feel ashamed\b/,
    /\bno se\b/,
    /\btengo miedo\b/,
    /\bje ne sais pas\b/,
    /\bj'ai peur\b/,
    /\bnon lo so\b/,
    /\bho paura\b/,
    /\bя не знаю\b/,
    /\bмне страшно\b/,
  ];

  const clarityHits = clarityPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);
  const escalationHits = escalationPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);
  const hesitationHits = hesitationPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);

  return clarityHits >= 1 && escalationHits === 0 && hesitationHits === 0;
}

// ---- Deep-Process Detection ----
// When betrayal, shame, intimacy, separation or deep ambivalence are present,
// the person needs more time in PRIVATE_INTAKE before distillation begins.

const DEEP_PROCESS_PATTERNS = [
  // DE
  /\b(betrogen|betrug|fremdge(gangen|hen)|untreue)\b/i,
  /\b(schaem|scham|peinlich|schande)\b/i,
  /\b(intim|koerperlich|naehe|sexuell)\b/i,
  /\b(trennung|scheidung|getrennt|auseinander)\b/i,
  /\b(hin und her gerissen|ambivalent|nicht sicher ob|weiss nicht ob)\b/i,
  /\bverrat\b/i,

  // EN
  /\b(cheated|cheating|affair|unfaithful|betrayed|betrayal)\b/i,
  /\b(shame|ashamed|humiliated|embarrassed)\b/i,
  /\b(intimate|physical|closeness|sexual)\b/i,
  /\b(separation|divorce|split up|breaking up)\b/i,
  /\b(torn|ambivalent|not sure (if|whether))\b/i,

  // ES
  /\b(enga[ñn]o|infiel|infidelidad|traicion)\b/i,
  /\b(verg[üu]enza|humillaci[oó]n)\b/i,
  /\b(separaci[oó]n|divorcio)\b/i,

  // FR
  /\b(tromp[eé]|infid[eè]le|trahison)\b/i,
  /\b(honte|humili[eé])\b/i,
  /\b(s[eé]paration|divorce)\b/i,

  // IT
  /\b(tradimento|tradito|infedelt[aà])\b/i,
  /\b(vergogna|umiliazione)\b/i,
  /\b(separazione|divorzio)\b/i,

  // RU
  /\b(измен|предательств|неверност)\b/i,
  /\b(стыд|позор)\b/i,
  /\b(развод|расставани)\b/i,
];

function hasDeepProcessSignals(userCorpus: string): boolean {
  return DEEP_PROCESS_PATTERNS.some((pattern) => pattern.test(userCorpus));
}

interface SingleLanguagePromptInput {
  mode: MediationMode;
  language: SupportedLanguage;
  sharedMessageCount: number;
  lastModeWasDeescalate: boolean;
  privateUserMessageCount: number;
  recentMessages: ThreadMessageRow[];
  latestUserMessage: string;
}

export function buildSingleLanguagePrompt(input: SingleLanguagePromptInput): { prompt: string; effectiveMode: MediationMode } {
  const { mode, language, sharedMessageCount, lastModeWasDeescalate, privateUserMessageCount, recentMessages, latestUserMessage } = input;

  if (mode === 'PRIVATE_INTAKE') {
    return { prompt: buildPrivateIntakePrompt(language), effectiveMode: mode };
  }

  if (mode === 'PRIVATE_PREPARE_SHARED' || mode === 'PRIVATE_CLARIFY') {
    if (privateUserMessageCount <= 2) {
      return { prompt: buildPrivateIntakePrompt(language), effectiveMode: 'PRIVATE_INTAKE' };
    }

    // Deep-Process-Hold: If betrayal, shame, intimacy, separation or deep ambivalence
    // are present and we're still early in conversation, stay in intake mode longer.
    if (privateUserMessageCount < 4) {
      const userCorpus = [...recentMessages.filter((row) => row.sender_type === 'user').map((row) => row.content), latestUserMessage]
        .join(' ')
        .toLowerCase();
      if (hasDeepProcessSignals(userCorpus)) {
        return { prompt: buildPrivateIntakePrompt(language), effectiveMode: 'PRIVATE_INTAKE' };
      }
    }

    const readinessNudge = shouldNudgeReadiness({
      privateUserMessageCount,
      recentMessages,
      latestUserMessage,
    });
    return { prompt: buildPrivatePrepareSharedPrompt(language, privateUserMessageCount, readinessNudge), effectiveMode: mode };
  }

  if (mode === 'SHARED_BRIDGE') {
    return { prompt: buildSharedBridgePrompt(language, sharedMessageCount, lastModeWasDeescalate), effectiveMode: mode };
  }

  return { prompt: buildDeescalateRewritePrompt(language), effectiveMode: mode };
}

interface BilingualPromptInput {
  mode: MediationMode;
  languageCurrent: SupportedLanguage;
  languageOther: SupportedLanguage;
  sharedMessageCount: number;
  lastModeWasDeescalate: boolean;
}

export function buildBilingualPrompts(input: BilingualPromptInput): { promptCurrent: string; promptOther: string } {
  const { mode, languageCurrent, languageOther, sharedMessageCount, lastModeWasDeescalate } = input;

  if (mode === 'DEESCALATE_REWRITE') {
    return {
      promptCurrent: buildBilingualDeescalatePrompt(languageCurrent, languageCurrent),
      promptOther: buildBilingualDeescalatePrompt(languageOther, languageCurrent),
    };
  }

  return {
    promptCurrent: buildBilingualSharedBridgePrompt(languageCurrent, languageOther, sharedMessageCount, lastModeWasDeescalate),
    promptOther: buildBilingualSharedBridgePrompt(languageOther, languageCurrent, sharedMessageCount, lastModeWasDeescalate),
  };
}
