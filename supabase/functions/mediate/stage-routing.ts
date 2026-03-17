// ============================================================
// DER DRITTE – Stage-specific Prompt Selection
// ============================================================

import type { MediationMode, SupportedLanguage, ThreadMessageRow } from './types.ts';
import {
  buildPrivateIntakePrompt,
  buildPrivatePrepareSharedPrompt,
} from './prompts/private.ts';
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

  const userCorpus = [
    ...recentMessages.filter((row) => row.sender_type === 'user').map((row) => row.content),
    latestUserMessage,
  ]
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

  const clarityHits = clarityPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);
  const escalationHits = escalationPatterns.reduce((acc, pattern) => acc + (pattern.test(userCorpus) ? 1 : 0), 0);

  return clarityHits >= 1 && escalationHits === 0;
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

export function buildSingleLanguagePrompt(input: SingleLanguagePromptInput): string {
  const {
    mode,
    language,
    sharedMessageCount,
    lastModeWasDeescalate,
    privateUserMessageCount,
    recentMessages,
    latestUserMessage,
  } = input;

  if (mode === 'PRIVATE_INTAKE') {
    return buildPrivateIntakePrompt(language);
  }

  if (mode === 'PRIVATE_PREPARE_SHARED' || mode === 'PRIVATE_CLARIFY') {
    const readinessNudge = shouldNudgeReadiness({
      privateUserMessageCount,
      recentMessages,
      latestUserMessage,
    });
    return buildPrivatePrepareSharedPrompt(language, privateUserMessageCount, readinessNudge);
  }

  if (mode === 'SHARED_BRIDGE') {
    return buildSharedBridgePrompt(language, sharedMessageCount, lastModeWasDeescalate);
  }

  return buildDeescalateRewritePrompt(language);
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
