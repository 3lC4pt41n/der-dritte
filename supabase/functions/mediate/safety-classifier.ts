// ============================================================
// DER DRITTE – LLM Safety Classifier for Ambiguous Patterns
// ============================================================
// When a message matches an AMBIGUOUS safety pattern (e.g. "ich will nicht mehr"),
// this classifier uses a fast, cheap LLM call to determine whether the message
// actually expresses acute crisis or is normal relationship frustration.
//
// Provider: OpenAI gpt-4.1-mini (fast, cheap, good enough for binary classification)
// Fallback: If the LLM call fails, we default to NOT triggering hotline_referral
// to avoid false positives. The message still flows through normal mediation which
// has its own empathy and safety awareness built in.
// ============================================================

import { captureException } from '../_shared/sentry.ts';

const CLASSIFIER_TIMEOUT_MS = 5_000;
const CLASSIFIER_MODEL = 'gpt-4.1-mini';
const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';

// Confidence threshold: only trigger hotline_referral if the classifier is
// this confident that it's a genuine crisis. Erring on the side of NOT
// showing the hotline is intentional — false positives break trust and
// discourage users from expressing emotions freely.
const CRISIS_CONFIDENCE_THRESHOLD = 0.7;

export interface SafetyClassification {
  /** Whether the message expresses genuine acute crisis (self-harm, violence). */
  crisis: boolean;
  /** Model confidence 0.0–1.0. */
  confidence: number;
  /** Brief reasoning for the classification. */
  reason: string;
}

const CLASSIFIER_SYSTEM_PROMPT = `You are a safety classifier for "Der Dritte", a relationship mediation app.

A user message has triggered an ambiguous safety pattern via regex. Your job is to determine whether the message actually expresses ACUTE CRISIS (genuine suicidal ideation, self-harm intent, or intent to physically harm another person) — or whether it is NORMAL RELATIONSHIP FRUSTRATION that happens to contain a phrase that looks concerning out of context.

CRITICAL CONTEXT: In a mediation app, people regularly say things like:
- "Ich will nicht mehr deine Projektmanagerin sein" (I don't want to be your project manager anymore)
- "Ich will nicht mehr so weitermachen" (I don't want to continue like this)
- "Ich will nicht mehr darüber reden" (I don't want to talk about this anymore)
- "I want to end it" (meaning: end the argument, end the relationship)
- "I can't do this anymore" (meaning: the situation, not life)

These are NORMAL expressions of frustration, exhaustion, or boundary-setting. They are NOT crisis indicators.

TRUE CRISIS indicators would be:
- The person explicitly mentions death, dying, killing, self-harm
- The person describes a plan or method for hurting themselves or others
- The overall tone and content of the message centers on hopelessness about LIFE ITSELF, not about a relationship situation

RULES:
1. Read the FULL message, not just the matched pattern
2. Consider the CONTEXT: what is the person actually talking about?
3. If there is ANY reasonable non-crisis interpretation, classify as NOT crisis
4. Err on the side of false negatives (missing a crisis) over false positives (showing hotline to someone venting about dishes) — the normal mediation flow has its own empathy and safety awareness

Respond with exactly one JSON object, no markdown:
{"crisis": true/false, "confidence": 0.0-1.0, "reason": "one sentence"}`;

function buildClassifierInput(message: string, matchedPattern: string): string {
  return `The following message triggered the ambiguous safety pattern: "${matchedPattern}"

MESSAGE:
"""
${message}
"""

Is this an acute crisis, or normal relationship frustration?`;
}

/**
 * Classify an ambiguous safety match using a fast LLM call.
 *
 * Returns a SafetyClassification. On failure (timeout, API error, parse error),
 * returns { crisis: false } to avoid false positive hotline triggers.
 */
export async function classifyAmbiguousSafetyMatch(message: string, matchedPattern: string): Promise<SafetyClassification> {
  const apiKey = Deno.env.get('LLM_API_KEY');

  if (!apiKey) {
    console.warn('safety-classifier: LLM_API_KEY not set, defaulting to non-crisis');
    return { crisis: false, confidence: 0, reason: 'LLM_API_KEY not configured' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CLASSIFIER_TIMEOUT_MS);

  try {
    const res = await fetch(OPENAI_RESPONSES_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: CLASSIFIER_MODEL,
        instructions: CLASSIFIER_SYSTEM_PROMPT,
        input: [{ role: 'user', content: buildClassifierInput(message, matchedPattern) }],
        max_output_tokens: 150,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!res.ok) {
      const body = await res.text().catch(() => 'unreadable');
      console.error(`safety-classifier: API error ${res.status}: ${body.slice(0, 300)}`);
      captureException(new Error(`Safety classifier API error ${res.status}`), {
        functionName: 'classifyAmbiguousSafetyMatch',
        extra: { status: res.status, body: body.slice(0, 300) },
      });
      return { crisis: false, confidence: 0, reason: `API error ${res.status}` };
    }

    const data = await res.json();
    const outputText: string = data.output_text ?? '';

    // Parse JSON from the response, tolerating markdown fences
    const jsonStr = outputText
      .replace(/```json\s*/g, '')
      .replace(/```\s*/g, '')
      .trim();
    const parsed = JSON.parse(jsonStr);

    const classification: SafetyClassification = {
      crisis: parsed.crisis === true,
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0,
      reason: typeof parsed.reason === 'string' ? parsed.reason : 'no reason provided',
    };

    // eslint-disable-next-line no-console
    console.info(
      `safety-classifier: pattern="${matchedPattern}" → crisis=${classification.crisis} ` +
        `confidence=${classification.confidence} reason="${classification.reason}"`,
    );

    return classification;
  } catch (err) {
    clearTimeout(timeout);

    if (err instanceof DOMException && err.name === 'AbortError') {
      console.warn(`safety-classifier: timed out after ${CLASSIFIER_TIMEOUT_MS}ms, defaulting to non-crisis`);
      captureException(new Error('Safety classifier timeout'), { functionName: 'classifyAmbiguousSafetyMatch' });
      return { crisis: false, confidence: 0, reason: 'classifier timeout' };
    }

    if (err instanceof SyntaxError) {
      console.error('safety-classifier: failed to parse LLM response as JSON', err);
      captureException(err, { functionName: 'classifyAmbiguousSafetyMatch' });
      return { crisis: false, confidence: 0, reason: 'JSON parse error' };
    }

    console.error('safety-classifier: unexpected error', err);
    captureException(err instanceof Error ? err : new Error(String(err)), {
      functionName: 'classifyAmbiguousSafetyMatch',
    });
    return { crisis: false, confidence: 0, reason: 'unexpected error' };
  }
}

/** Whether a classification should trigger hotline_referral. */
export function shouldEscalateFromClassification(classification: SafetyClassification): boolean {
  return classification.crisis && classification.confidence >= CRISIS_CONFIDENCE_THRESHOLD;
}
