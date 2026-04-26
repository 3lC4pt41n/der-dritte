import { assertEquals, assertGreaterOrEqual } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { createLlmHealthHandler, HEALTH_TIMEOUT_MS } from '../index.ts';

const noopTimeout = (): { signal: AbortSignal; clear: () => void } => ({
  signal: new AbortController().signal,
  clear: () => undefined,
});

function env(values: Record<string, string | undefined>): (key: string) => string | undefined {
  return (key: string) => values[key];
}

function ticks(values: number[]): () => number {
  let index = 0;
  return () => values[index++] ?? values[values.length - 1] ?? 0;
}

Deno.test('llm-health returns ok with latency and optional model', async () => {
  const requests: RequestInit[] = [];
  const handler = createLlmHealthHandler({
    fetch: async (_url, init) => {
      requests.push(init ?? {});
      return new Response(JSON.stringify({ output_text: 'pong' }), { status: 200 });
    },
    getEnv: env({
      LLM_API_URL: 'https://llm.example.test/v1/responses',
      LLM_API_KEY: 'test-key',
      LLM_MODEL: 'gpt-test',
    }),
    now: ticks([100, 532]),
    nowIso: () => '2026-04-26T17:30:00.000Z',
    createTimeout: (timeoutMs) => {
      assertEquals(timeoutMs, HEALTH_TIMEOUT_MS);
      return noopTimeout();
    },
    captureException: () => undefined,
  });

  const response = await handler(new Request('https://example.test/llm-health?include_model=true'));
  const payload = await response.json();

  assertEquals(response.status, 200);
  assertEquals(payload, {
    status: 'ok',
    latency_ms: 432,
    timestamp: '2026-04-26T17:30:00.000Z',
    model: 'gpt-test',
  });
  assertEquals(requests.length, 1);
  assertEquals(requests[0].method, 'POST');
  assertEquals(requests[0].headers, {
    Authorization: 'Bearer test-key',
    'Content-Type': 'application/json',
  });
  assertEquals(JSON.parse(String(requests[0].body)), {
    model: 'gpt-test',
    input: [{ role: 'user', content: 'ping' }],
    max_output_tokens: 10,
    reasoning: { effort: 'none' },
  });
});

Deno.test('llm-health classifies provider 401 as auth_error', async () => {
  const captured: unknown[] = [];
  const handler = createLlmHealthHandler({
    fetch: async () => new Response('unauthorized', { status: 401 }),
    getEnv: env({ LLM_API_KEY: 'test-key' }),
    now: ticks([0, 31]),
    nowIso: () => '2026-04-26T17:31:00.000Z',
    createTimeout: noopTimeout,
    captureException: (error) => captured.push(error),
  });

  const response = await handler(new Request('https://example.test/llm-health'));
  const payload = await response.json();

  assertEquals(response.status, 503);
  assertEquals(payload, {
    status: 'error',
    error_class: 'auth_error',
    latency_ms: 31,
    http_status: 401,
    timestamp: '2026-04-26T17:31:00.000Z',
  });
  assertEquals(captured.length, 1);
});

Deno.test('llm-health classifies AbortError as timeout', async () => {
  const handler = createLlmHealthHandler({
    fetch: () => {
      throw new DOMException('Timeout', 'AbortError');
    },
    getEnv: env({ LLM_API_KEY: 'test-key' }),
    now: ticks([10, 10010]),
    nowIso: () => '2026-04-26T17:32:00.000Z',
    createTimeout: noopTimeout,
    captureException: () => undefined,
  });

  const response = await handler(new Request('https://example.test/llm-health'));
  const payload = await response.json();

  assertEquals(response.status, 503);
  assertEquals(payload.status, 'error');
  assertEquals(payload.error_class, 'timeout');
  assertEquals(payload.latency_ms, 10000);
  assertEquals(payload.http_status, undefined);
});

Deno.test('llm-health classifies provider 429 as rate_limit', async () => {
  const handler = createLlmHealthHandler({
    fetch: async () => new Response('too many requests', { status: 429 }),
    getEnv: env({ LLM_API_KEY: 'test-key' }),
    now: ticks([20, 70]),
    nowIso: () => '2026-04-26T17:33:00.000Z',
    createTimeout: noopTimeout,
    captureException: () => undefined,
  });

  const response = await handler(new Request('https://example.test/llm-health'));
  const payload = await response.json();

  assertEquals(response.status, 503);
  assertEquals(payload.error_class, 'rate_limit');
  assertEquals(payload.http_status, 429);
});

Deno.test('llm-health returns config_error when LLM_API_KEY is missing', async () => {
  let didFetch = false;
  const handler = createLlmHealthHandler({
    fetch: async () => {
      didFetch = true;
      return new Response('{}', { status: 200 });
    },
    getEnv: env({ LLM_API_KEY: undefined }),
    nowIso: () => '2026-04-26T17:34:00.000Z',
    createTimeout: noopTimeout,
    captureException: () => undefined,
  });

  const response = await handler(new Request('https://example.test/llm-health'));
  const payload = await response.json();

  assertEquals(response.status, 500);
  assertEquals(payload, {
    status: 'config_error',
    error_class: 'missing_env',
    missing: ['LLM_API_KEY'],
    timestamp: '2026-04-26T17:34:00.000Z',
  });
  assertEquals(didFetch, false);
});

Deno.test('llm-health rejects non-GET methods', async () => {
  const handler = createLlmHealthHandler({
    getEnv: env({ LLM_API_KEY: 'test-key' }),
    nowIso: () => '2026-04-26T17:35:00.000Z',
  });

  const response = await handler(new Request('https://example.test/llm-health', { method: 'POST' }));
  const payload = await response.json();

  assertEquals(response.status, 405);
  assertEquals(payload.status, 'error');
  assertEquals(payload.error_class, 'method_not_allowed');
});

Deno.test('llm-health classifies network failures', async () => {
  const handler = createLlmHealthHandler({
    fetch: () => {
      throw new TypeError('fetch failed');
    },
    getEnv: env({ LLM_API_KEY: 'test-key' }),
    now: ticks([5, 12]),
    nowIso: () => '2026-04-26T17:36:00.000Z',
    createTimeout: noopTimeout,
    captureException: () => undefined,
  });

  const response = await handler(new Request('https://example.test/llm-health'));
  const payload = await response.json();

  assertEquals(response.status, 503);
  assertEquals(payload.error_class, 'network');
  assertGreaterOrEqual(payload.latency_ms, 0);
});
