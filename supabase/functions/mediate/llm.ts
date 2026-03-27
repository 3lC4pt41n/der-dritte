// ============================================================
// DER DRITTE – LLM Client with retry logic and guardrails
// ============================================================

import { captureException } from '../_shared/sentry.ts';
import type { AssistantMessagePhase } from './types.ts';

const LLM_TIMEOUT_MS = 30_000;
const LLM_MAX_RETRIES = 2;
const DEFAULT_OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';
const DEFAULT_OPENAI_MODEL = 'gpt-5.4';

// Token budget monitoring: warn when system prompt exceeds this threshold.
// Typical shared bridge prompt (with all overlays) runs ~2,500 tokens.
// Alert at 3,500 to catch prompt bloat before it crowds out context.
const SYSTEM_PROMPT_TOKEN_WARN_THRESHOLD = 3_500;
// Rough chars-per-token ratio for GPT models (conservative estimate)
const CHARS_PER_TOKEN_ESTIMATE = 3.5;
type ReasoningEffort = 'none' | 'low' | 'medium' | 'high' | 'xhigh';
const DEFAULT_REASONING_EFFORT: ReasoningEffort = 'medium';

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  phase?: AssistantMessagePhase;
}

interface ResponsesApiOutputTextContent {
  type?: string;
  text?: string;
}

interface ResponsesApiOutputItem {
  type?: string;
  content?: ResponsesApiOutputTextContent[];
}

interface ResponsesApiUsage {
  input_tokens?: number;
  output_tokens?: number;
  total_tokens?: number;
  output_tokens_details?: {
    reasoning_tokens?: number;
  } | null;
}

interface ResponsesApiResponse {
  output_text?: string | null;
  output?: ResponsesApiOutputItem[];
  status?: string; // 'completed' | 'incomplete' | 'failed'
  incomplete_details?: { reason?: string } | null;
  usage?: ResponsesApiUsage | null;
}

function summarizeApiUrl(apiUrl: string): string {
  try {
    const url = new URL(apiUrl);
    return `${url.origin}${url.pathname}`;
  } catch {
    return apiUrl;
  }
}

function truncateForLogs(value: string, maxLength = 600): string {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, maxLength)}…`;
}

function normalizeReasoningEffort(value: string | null | undefined): ReasoningEffort {
  const normalized = (value ?? '').trim().toLowerCase();

  switch (normalized) {
    case 'none':
    case 'low':
    case 'medium':
    case 'high':
    case 'xhigh':
      return normalized as ReasoningEffort;
    default:
      return DEFAULT_REASONING_EFFORT;
  }
}

export function normalizeModel(value: string | null | undefined): string {
  const normalized = (value ?? '').trim();

  if (!normalized) {
    return DEFAULT_OPENAI_MODEL;
  }

  // Use the documented model alias when older snapshot-style names are still configured
  // in secrets or local env.
  if (/^gpt-5\.4(?:$|-)/i.test(normalized)) {
    return DEFAULT_OPENAI_MODEL;
  }

  return normalized;
}

export function buildResponsesInput(messages: ConversationMessage[]) {
  return messages.map((message) =>
    message.role === 'assistant'
      ? {
          role: 'assistant' as const,
          content: message.content,
          phase: message.phase ?? 'final_answer',
        }
      : {
          role: 'user' as const,
          content: message.content,
        },
  );
}

function extractResponseText(data: ResponsesApiResponse): string | null {
  if (typeof data.output_text === 'string' && data.output_text.trim().length > 0) {
    return data.output_text.trim();
  }

  const contentParts =
    data.output
      ?.flatMap((item) => item.content ?? [])
      .filter((contentItem) => contentItem.type === 'output_text' && typeof contentItem.text === 'string')
      .map((contentItem) => contentItem.text!.trim())
      .filter((text) => text.length > 0) ?? [];

  if (contentParts.length === 0) {
    return null;
  }

  return contentParts.join('\n\n');
}

function isMaxTokensTruncated(data: ResponsesApiResponse): boolean {
  return data.status === 'incomplete' && data.incomplete_details?.reason === 'max_output_tokens';
}

function exhaustedVisibleOutputBudget(data: ResponsesApiResponse): boolean {
  return extractResponseText(data) === null && isMaxTokensTruncated(data);
}

function getExpandedRetryBudget(
  maxTokens: number,
  reasoningEffort: ReasoningEffort,
): { maxTokens: number; reasoningEffort: ReasoningEffort } {
  return {
    // Private transition prompts can legitimately spend a few hundred tokens on reasoning.
    // Retry with a floor of 900 so the model still has room to emit visible text afterwards.
    maxTokens: Math.max(Math.round(maxTokens * 2), maxTokens + 300, 900),
    reasoningEffort: reasoningEffort === 'none' ? 'none' : 'low',
  };
}

/**
 * Logs token usage metrics for monitoring and alerting.
 * Emits a structured JSON line that can be picked up by log-based dashboards
 * (Grafana/Loki, CloudWatch, etc.).
 */
function logTokenUsage(
  system: string,
  maxOutputTokens: number,
  usage: ResponsesApiUsage | null | undefined,
  model: string,
  truncated: boolean,
): void {
  const estimatedSystemTokens = Math.ceil(system.length / CHARS_PER_TOKEN_ESTIMATE);
  const inputTokens = usage?.input_tokens ?? null;
  const outputTokens = usage?.output_tokens ?? null;
  const totalTokens = usage?.total_tokens ?? null;

  const entry = {
    estimated_system_tokens: estimatedSystemTokens,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    total_tokens: totalTokens,
    max_output_tokens: maxOutputTokens,
    model,
    truncated,
  };

  // eslint-disable-next-line no-console
  console.info(`[token-budget] ${JSON.stringify(entry)}`);

  if (estimatedSystemTokens > SYSTEM_PROMPT_TOKEN_WARN_THRESHOLD) {
    console.warn(
      `[token-budget-alert] System prompt exceeds threshold: ~${estimatedSystemTokens} tokens ` +
        `(threshold: ${SYSTEM_PROMPT_TOKEN_WARN_THRESHOLD}). Consider reducing prompt size.`,
    );
  }
}

export async function callLLM(system: string, messages: ConversationMessage[], temperature = 0.4, maxTokens = 500): Promise<string> {
  // GPT-5.4 in the Responses API rejects temperature, so prompting and reasoning effort
  // are the primary control surfaces here.
  void temperature;

  const apiUrl = Deno.env.get('LLM_API_URL') || DEFAULT_OPENAI_RESPONSES_URL;
  const apiKey = Deno.env.get('LLM_API_KEY');
  const model = normalizeModel(Deno.env.get('LLM_MODEL'));
  const reasoningEffort = normalizeReasoningEffort(Deno.env.get('LLM_REASONING_EFFORT'));

  if (!apiKey) {
    throw new Error('LLM_API_KEY is not configured. Set it via: supabase secrets set LLM_API_KEY="sk-..."');
  }

  const payload = JSON.stringify({
    model,
    instructions: system,
    input: buildResponsesInput(messages),
    reasoning: { effort: reasoningEffort },
    max_output_tokens: maxTokens,
  });

  let lastError: Error | null = null;

  async function retryWithExpandedBudget(expandedTokens: number, expandedReasoningEffort: ReasoningEffort): Promise<string | null> {
    const expandedPayload = JSON.stringify({
      model,
      instructions: system,
      input: buildResponsesInput(messages),
      reasoning: { effort: expandedReasoningEffort },
      max_output_tokens: expandedTokens,
    });

    const retryController = new AbortController();
    const retryTimeout = setTimeout(() => retryController.abort(), LLM_TIMEOUT_MS);

    try {
      const retryRes = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: expandedPayload,
        signal: retryController.signal,
      });
      clearTimeout(retryTimeout);

      if (!retryRes.ok) {
        return null;
      }

      const retryData = (await retryRes.json()) as ResponsesApiResponse;
      const retryContent = extractResponseText(retryData);

      if (retryContent) {
        const retryTruncated = isMaxTokensTruncated(retryData);
        logTokenUsage(system, expandedTokens, retryData.usage, model, retryTruncated);
        return retryContent;
      }

      if (exhaustedVisibleOutputBudget(retryData) && expandedReasoningEffort !== 'none') {
        const secondPassBudget = getExpandedRetryBudget(expandedTokens, 'none');
        if (secondPassBudget.maxTokens > expandedTokens || secondPassBudget.reasoningEffort !== expandedReasoningEffort) {
          return await retryWithExpandedBudget(secondPassBudget.maxTokens, secondPassBudget.reasoningEffort);
        }
      }

      return null;
    } catch {
      clearTimeout(retryTimeout);
      return null;
    }
  }

  for (let attempt = 0; attempt <= LLM_MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: payload,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!res.ok) {
        const body = truncateForLogs(await res.text());
        const err = new Error(`LLM API error ${res.status}: ${body}`);
        const extra = {
          status: res.status,
          model,
          apiUrl: summarizeApiUrl(apiUrl),
          attempt: attempt + 1,
          responseBody: body,
        };

        console.error('LLM API request failed:', extra);
        captureException(err, { functionName: 'callLLM', extra });

        // Don't retry on 4xx (client errors) — only 5xx and network issues
        if (res.status >= 400 && res.status < 500) {
          throw err;
        }

        lastError = err;
        console.warn(`LLM attempt ${attempt + 1}/${LLM_MAX_RETRIES + 1} failed (${res.status}), retrying...`);
        continue;
      }

      const data = (await res.json()) as ResponsesApiResponse;
      const content = extractResponseText(data);
      const wasMaxTokensTruncated = isMaxTokensTruncated(data);

      if (!content && exhaustedVisibleOutputBudget(data) && attempt < LLM_MAX_RETRIES) {
        const retryBudget = getExpandedRetryBudget(maxTokens, reasoningEffort);
        console.warn(
          `LLM response used the visible output budget for reasoning only at ${maxTokens} tokens ` +
            `(attempt ${attempt + 1}), retrying with ${retryBudget.maxTokens} tokens and ${retryBudget.reasoningEffort} reasoning.`,
        );
        captureException(new Error(`LLM response exhausted visible output budget at ${maxTokens} max_output_tokens`), {
          functionName: 'callLLM',
          extra: {
            attempt: attempt + 1,
            maxTokens,
            retryMaxTokens: retryBudget.maxTokens,
            reasoningEffort,
            retryReasoningEffort: retryBudget.reasoningEffort,
            reasoningTokens: data.usage?.output_tokens_details?.reasoning_tokens ?? null,
          },
        });

        const retriedContent = await retryWithExpandedBudget(retryBudget.maxTokens, retryBudget.reasoningEffort);
        if (retriedContent) {
          return retriedContent;
        }
      }

      if (!content) {
        const responseBody = truncateForLogs(JSON.stringify(data));
        const err = new Error(`LLM API returned unexpected response shape: ${responseBody}`);
        captureException(err, {
          functionName: 'callLLM',
          extra: {
            model,
            apiUrl: summarizeApiUrl(apiUrl),
            attempt: attempt + 1,
            responseBody,
          },
        });
        throw err;
      }

      // Token budget monitoring
      logTokenUsage(system, maxTokens, data.usage, model, wasMaxTokensTruncated);

      // Detect truncation: if the response was cut off due to max_output_tokens,
      // retry once with a 50% higher token budget to avoid mid-sentence cutoff.

      if (wasMaxTokensTruncated && attempt < LLM_MAX_RETRIES) {
        const expandedTokens = Math.round(maxTokens * 1.5);
        console.warn(`LLM response truncated at ${maxTokens} tokens (attempt ${attempt + 1}), ` + `retrying with ${expandedTokens} tokens`);
        captureException(new Error(`LLM output truncated at ${maxTokens} max_output_tokens`), {
          functionName: 'callLLM',
          extra: { maxTokens, expandedTokens, attempt: attempt + 1 },
        });
        // Rebuild payload with higher token budget for the retry
        const retryContent = await retryWithExpandedBudget(expandedTokens, reasoningEffort);
        if (retryContent) {
          return retryContent;
        }
        // If the expanded retry also failed, return the original truncated
        // content rather than losing the message entirely.
      }

      return content;
    } catch (err) {
      clearTimeout(timeout);

      if (err instanceof DOMException && err.name === 'AbortError') {
        lastError = new Error(`LLM request timed out after ${LLM_TIMEOUT_MS}ms (attempt ${attempt + 1}/${LLM_MAX_RETRIES + 1})`);
        console.warn(lastError.message);
        captureException(lastError, { functionName: 'callLLM', extra: { attempt: attempt + 1 } });
        continue;
      }

      // Non-retryable errors (4xx, auth, config)
      throw err;
    }
  }

  // All retries exhausted
  const finalError = lastError ?? new Error('LLM request failed after all retries');
  captureException(finalError, { functionName: 'callLLM', extra: { retriesExhausted: true } });
  throw finalError;
}

// ---- Forbidden Output Patterns ----
// Extracted to config/forbidden-patterns.ts for independent maintenance and testing.
// Re-exported here for backward compatibility.

export { FORBIDDEN_OUTPUT, validateOutput, forbiddenOutputRetryNotice } from './config/forbidden-patterns.ts';
export { exhaustedVisibleOutputBudget, getExpandedRetryBudget, isMaxTokensTruncated };

export function extractRewrites(mediatorMessage: string): string[] | undefined {
  const matches = mediatorMessage.match(/"([^"]+)"/g);
  if (!matches) {
    return undefined;
  }
  return matches.slice(0, 2).map((match) => match.replace(/"/g, ''));
}
