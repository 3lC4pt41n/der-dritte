// ============================================================
// DER DRITTE – Mediation Engine
//
// DEPRECATED: This client-side engine is no longer used directly.
// All mediation now goes through the Supabase Edge Function
// at /functions/v1/mediate. This file is kept for reference
// and for shared type definitions. The LLM API keys have been
// removed from the client bundle for security.
//
// Orchestriert den gesamten Mediationsfluss:
// Input → Safety Check → Modus-Erkennung → LLM Call →
// Output Validation → Essenz-Update → Response
// ============================================================

import {
  PRIVATE_CLARIFY_PROMPT,
  SHARED_BRIDGE_PROMPT,
  DEESCALATE_REWRITE_PROMPT,
  ESSENCE_EXTRACTION_PROMPT,
  SAFETY_CHECK_PROMPT,
} from './prompts';
import {
  checkSafety,
  detectEscalation,
  validateMediatorOutput,
  checkRateLimit,
} from './guardrails';
import type {
  MediationMode,
  MediationContext,
  MediationResponse,
  Message,
  ThreadScope,
  Essence,
} from '../../types';

// ============================================================
// LLM Client Abstraction
// ============================================================

interface LLMCallOptions {
  system: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  temperature?: number;
  max_tokens?: number;
}

async function callLLM(options: LLMCallOptions): Promise<string> {
  const { system, messages, temperature = 0.4, max_tokens = 500 } = options;

  // OpenAI-kompatible API (funktioniert auch mit Anthropic-Proxy)
  const response = await fetch(
    process.env.EXPO_PUBLIC_LLM_API_URL || 'https://api.openai.com/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.EXPO_PUBLIC_LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.EXPO_PUBLIC_LLM_MODEL || 'gpt-4o',
        messages: [
          { role: 'system', content: system },
          ...messages,
        ],
        temperature,
        max_tokens,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`LLM API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

// ============================================================
// Mode Selection
// ============================================================

function selectMode(scope: ThreadScope, isEscalating: boolean): MediationMode {
  if (isEscalating && scope === 'shared') {
    return 'DEESCALATE_REWRITE';
  }
  if (scope === 'shared') {
    return 'SHARED_BRIDGE';
  }
  return 'PRIVATE_CLARIFY';
}

function getSystemPrompt(mode: MediationMode): string {
  switch (mode) {
    case 'PRIVATE_CLARIFY':
      return PRIVATE_CLARIFY_PROMPT;
    case 'SHARED_BRIDGE':
      return SHARED_BRIDGE_PROMPT;
    case 'DEESCALATE_REWRITE':
      return DEESCALATE_REWRITE_PROMPT;
  }
}

// ============================================================
// Context Builder
// Baut den Konversationskontext fuer den LLM-Call
// ============================================================

function buildConversationMessages(
  context: MediationContext,
  userMessage: string
): { role: 'user' | 'assistant'; content: string }[] {
  const messages: { role: 'user' | 'assistant'; content: string }[] = [];

  // Bisherige Nachrichten im Thread als Kontext
  for (const msg of context.recent_messages.slice(-10)) {
    messages.push({
      role: msg.sender_type === 'user' ? 'user' : 'assistant',
      content: msg.content,
    });
  }

  // Essenz-Kontext fuer Shared Bridge
  if (context.mode === 'SHARED_BRIDGE') {
    const essenceContext = buildEssenceContext(context.essences);
    if (essenceContext) {
      messages.push({
        role: 'user',
        content: `[ESSENZ-KONTEXT – nicht an Nutzer zeigen]\n${essenceContext}`,
      });
      messages.push({
        role: 'assistant',
        content: 'Verstanden. Ich nutze diese Essenzen als Grundlage, ohne sie woertlich zu zitieren.',
      });
    }
  }

  // Aktuelle Nachricht
  messages.push({ role: 'user', content: userMessage });

  return messages;
}

function buildEssenceContext(essences: MediationContext['essences']): string | null {
  const parts: string[] = [];

  if (essences.user_a?.length) {
    const latest = essences.user_a[0];
    parts.push(`Essenz Person A: ${latest.content}`);
  }

  if (essences.user_b?.length) {
    const latest = essences.user_b[0];
    parts.push(`Essenz Person B: ${latest.content}`);
  }

  if (essences.shared?.length) {
    const latest = essences.shared[0];
    parts.push(`Gemeinsame Essenz: ${latest.content}`);
  }

  return parts.length > 0 ? parts.join('\n\n') : null;
}

// ============================================================
// Essence Extraction
// ============================================================

async function extractEssence(
  messages: Message[]
): Promise<{ needs: string; summary: string; hot_topics: string } | null> {
  if (messages.length < 3) return null; // Zu wenig Kontext

  const userMessages = messages
    .filter((m) => m.sender_type === 'user')
    .slice(-8)
    .map((m) => m.content)
    .join('\n---\n');

  try {
    const result = await callLLM({
      system: ESSENCE_EXTRACTION_PROMPT,
      messages: [{ role: 'user', content: userMessages }],
      temperature: 0.2,
      max_tokens: 300,
    });

    return JSON.parse(result);
  } catch (e) {
    console.error('Essence extraction failed:', e);
    return null;
  }
}

// ============================================================
// Main Mediation Function
// ============================================================

export async function mediate(
  context: MediationContext,
  userMessage: string,
  userId: string
): Promise<MediationResponse> {
  // 1. Rate Limiting
  if (!checkRateLimit(userId)) {
    return {
      mediator_message:
        'Du schreibst gerade sehr schnell. Nimm dir einen Moment. Ich bin gleich wieder da.',
    };
  }

  // 2. Safety Check
  const safety = checkSafety(userMessage);
  if (!safety.is_safe) {
    return {
      mediator_message: safety.safety_message!,
      safety_flag: true,
    };
  }

  // 3. Escalation Detection
  const escalation = detectEscalation(userMessage);

  // 4. Mode Selection
  const mode = selectMode(
    context.mode === 'PRIVATE_CLARIFY' ? 'private_a' : 'shared',
    escalation.is_escalating
  );
  context.mode = mode;

  // 5. Build conversation context
  const conversationMessages = buildConversationMessages(context, userMessage);

  // 6. LLM Call
  const systemPrompt = getSystemPrompt(mode);
  let mediatorMessage: string;

  try {
    mediatorMessage = await callLLM({
      system: systemPrompt,
      messages: conversationMessages,
      temperature: mode === 'DEESCALATE_REWRITE' ? 0.3 : 0.5,
      max_tokens: mode === 'DEESCALATE_REWRITE' ? 200 : 400,
    });
  } catch (error) {
    console.error('LLM call failed:', error);
    return {
      mediator_message:
        'Entschuldige, ich konnte gerade nicht antworten. Versuch es bitte in einem Moment noch einmal.',
    };
  }

  // 7. Output Validation
  const validation = validateMediatorOutput(mediatorMessage);
  if (!validation.is_valid) {
    console.warn('Output validation failed:', validation.violations);
    // Retry mit strikterer Anweisung
    try {
      mediatorMessage = await callLLM({
        system:
          systemPrompt +
          '\n\nWICHTIG: Deine letzte Antwort wurde abgelehnt, weil sie gegen die Regeln verstiess. ' +
          'Bitte antworte erneut und achte darauf: Keine Diagnosen, keine Schuldzuweisungen, kein Urteil.',
        messages: conversationMessages,
        temperature: 0.2,
        max_tokens: 400,
      });
    } catch {
      return {
        mediator_message:
          'Ich brauche einen Moment. Lass uns gleich weitersprechen.',
      };
    }
  }

  // 8. Essence Updates (im privaten Raum, nach genuegend Nachrichten)
  let essenceUpdates: MediationResponse['essence_updates'];
  if (mode === 'PRIVATE_CLARIFY' && context.recent_messages.length >= 4) {
    const allMessages = [
      ...context.recent_messages,
      {
        id: '',
        thread_id: '',
        sender_type: 'user' as const,
        sender_user_id: userId,
        content: userMessage,
        metadata: {},
        created_at: new Date().toISOString(),
      },
    ];

    const extracted = await extractEssence(allMessages);
    if (extracted) {
      essenceUpdates = [
        {
          room_id: context.room_id,
          user_id: userId,
          kind: 'needs',
          content: extracted.needs,
        },
        {
          room_id: context.room_id,
          user_id: userId,
          kind: 'summary',
          content: extracted.summary,
        },
        {
          room_id: context.room_id,
          user_id: userId,
          kind: 'hot_topics',
          content: extracted.hot_topics,
        },
      ];
    }
  }

  // 9. Suggested Rewrites bei Eskalation im Shared Room
  let suggestedRewrites: string[] | undefined;
  if (escalation.should_offer_rewrite && mode === 'DEESCALATE_REWRITE') {
    // Die Umschreibungen sind bereits Teil der Mediator-Antwort im DEESCALATE_REWRITE Modus
    suggestedRewrites = extractRewrites(mediatorMessage);
  }

  return {
    mediator_message: mediatorMessage,
    essence_updates: essenceUpdates,
    suggested_rewrites: suggestedRewrites,
  };
}

// ============================================================
// Helpers
// ============================================================

function extractRewrites(mediatorMessage: string): string[] {
  const rewrites: string[] = [];
  const matches = mediatorMessage.match(/"([^"]+)"/g);
  if (matches) {
    for (const match of matches.slice(0, 2)) {
      rewrites.push(match.replace(/"/g, ''));
    }
  }
  return rewrites;
}
