import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { exhaustedVisibleOutputBudget, getExpandedRetryBudget, isMaxTokensTruncated } from '../llm.ts';

Deno.test('detects max-output-token truncation', () => {
  assertEquals(
    isMaxTokensTruncated({
      status: 'incomplete',
      incomplete_details: { reason: 'max_output_tokens' },
    }),
    true,
  );

  assertEquals(
    isMaxTokensTruncated({
      status: 'completed',
      incomplete_details: null,
    }),
    false,
  );
});

Deno.test('detects reasoning-only responses that exhausted visible output budget', () => {
  assertEquals(
    exhaustedVisibleOutputBudget({
      status: 'incomplete',
      incomplete_details: { reason: 'max_output_tokens' },
      output: [{ type: 'reasoning' }],
      usage: { output_tokens_details: { reasoning_tokens: 300 } },
    }),
    true,
  );

  assertEquals(
    exhaustedVisibleOutputBudget({
      status: 'incomplete',
      incomplete_details: { reason: 'max_output_tokens' },
      output: [
        {
          type: 'message',
          content: [{ type: 'output_text', text: 'Sichtbare Antwort' }],
        },
      ],
    }),
    false,
  );
});

Deno.test('expanded retry budget lowers reasoning and raises token floor', () => {
  assertEquals(getExpandedRetryBudget(300, 'medium'), {
    maxTokens: 900,
    reasoningEffort: 'low',
  });

  assertEquals(getExpandedRetryBudget(950, 'none'), {
    maxTokens: 1900,
    reasoningEffort: 'none',
  });
});
