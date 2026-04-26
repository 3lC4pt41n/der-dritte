// ============================================================
// DER DRITTE - Edge Function: /llm-health
// Live health check for the configured LLM provider.
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { captureException as reportException } from '../_shared/sentry.ts';

export const HEALTH_TIMEOUT_MS = 10_000;
const DEFAULT_OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';
const DEFAULT_OPENAI_MODEL = 'gpt-5.4';

type HealthErrorClass = 'timeout' | 'auth_error' | 'rate_limit' | 'upstream_5xx' | 'network' | 'unknown';

type EnvReader = (key: string) => string | undefined;

interface TimeoutHandle {
  signal: AbortSignal;
  clear: () => void;
}

interface HandlerDeps {
  fetch: typeof fetch;
  getEnv: EnvReader;
  now: () => number;
  nowIso: () => string;
  createTimeout: (timeoutMs: number) => TimeoutHandle;
  captureException: typeof reportException;
}

interface UpstreamError extends Error {
  httpStatus?: number;
}

function defaultCreateTimeout(timeoutMs: number): TimeoutHandle {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  return {
    signal: controller.signal,
    clear: () => clearTimeout(timeoutId),
  };
}

const defaultDeps: HandlerDeps = {
  fetch,
  getEnv: (key) => Deno.env.get(key) ?? undefined,
  now: () => performance.now(),
  nowIso: () => new Date().toISOString(),
  createTimeout: defaultCreateTimeout,
  captureException: reportException,
};

function trimOrUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function resolveConfig(getEnv: EnvReader): { apiUrl: string; apiKey?: string; model: string; missing: string[] } {
  const apiUrl = trimOrUndefined(getEnv('LLM_API_URL')) ?? DEFAULT_OPENAI_RESPONSES_URL;
  const apiKey = trimOrUndefined(getEnv('LLM_API_KEY'));
  const model = trimOrUndefined(getEnv('LLM_MODEL')) ?? DEFAULT_OPENAI_MODEL;
  const missing = apiKey ? [] : ['LLM_API_KEY'];

  return { apiUrl, apiKey, model, missing };
}

function classifyError(error: unknown): HealthErrorClass {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return 'timeout';
  }

  if (error instanceof Error && error.name === 'AbortError') {
    return 'timeout';
  }

  if (error instanceof TypeError) {
    return 'network';
  }

  const status = typeof (error as UpstreamError | null)?.httpStatus === 'number' ? (error as UpstreamError).httpStatus : undefined;

  if (status === 401 || status === 403) {
    return 'auth_error';
  }

  if (status === 429) {
    return 'rate_limit';
  }

  if (status && status >= 500 && status <= 599) {
    return 'upstream_5xx';
  }

  return 'unknown';
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
    },
  });
}

function withModel<T extends Record<string, unknown>>(payload: T, includeModel: boolean, model: string): T & { model?: string } {
  if (!includeModel) {
    return payload;
  }

  return { ...payload, model };
}

function upstreamHttpError(response: Response): UpstreamError {
  const error = new Error(`LLM health check failed with HTTP ${response.status}`) as UpstreamError;
  error.httpStatus = response.status;
  return error;
}

export function createLlmHealthHandler(deps: Partial<HandlerDeps> = {}): (req: Request) => Promise<Response> {
  const runtime = { ...defaultDeps, ...deps };

  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') {
      return new Response('ok', {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'content-type',
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
        },
      });
    }

    if (req.method !== 'GET') {
      return jsonResponse({ status: 'error', error_class: 'method_not_allowed', timestamp: runtime.nowIso() }, 405);
    }

    const url = new URL(req.url);
    const includeModel = url.searchParams.get('include_model') === 'true';
    const config = resolveConfig(runtime.getEnv);
    const timestamp = runtime.nowIso();

    if (config.missing.length > 0) {
      const error = new Error(`Missing required LLM health env: ${config.missing.join(', ')}`);
      runtime.captureException(error, {
        functionName: 'llm-health',
        extra: {
          error_class: 'missing_env',
          missing: config.missing,
        },
      });

      return jsonResponse(
        {
          status: 'config_error',
          error_class: 'missing_env',
          missing: config.missing,
          timestamp,
        },
        500,
      );
    }

    const start = runtime.now();
    const timeout = runtime.createTimeout(HEALTH_TIMEOUT_MS);

    try {
      const response = await runtime.fetch(config.apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: config.model,
          input: [{ role: 'user', content: 'ping' }],
          max_output_tokens: 10,
          reasoning: { effort: 'none' },
        }),
        signal: timeout.signal,
      });

      if (!response.ok) {
        throw upstreamHttpError(response);
      }

      await response.text();
      const latencyMs = Math.round(runtime.now() - start);

      return jsonResponse(
        withModel(
          {
            status: 'ok',
            latency_ms: latencyMs,
            timestamp,
          },
          includeModel,
          config.model,
        ),
      );
    } catch (err) {
      const latencyMs = Math.round(runtime.now() - start);
      const errorClass = classifyError(err);
      const httpStatus = typeof (err as UpstreamError | null)?.httpStatus === 'number' ? (err as UpstreamError).httpStatus : undefined;

      runtime.captureException(err, {
        functionName: 'llm-health',
        extra: {
          error_class: errorClass,
          latency_ms: latencyMs,
          http_status: httpStatus,
        },
        breadcrumbs: [
          {
            category: 'llm-health',
            level: 'error',
            message: 'LLM health check failed',
            data: {
              latency_ms: latencyMs,
              status: 'error',
            },
          },
        ],
      });

      return jsonResponse(
        {
          status: 'error',
          error_class: errorClass,
          latency_ms: latencyMs,
          ...(httpStatus ? { http_status: httpStatus } : {}),
          timestamp,
        },
        503,
      );
    } finally {
      timeout.clear();
    }
  };
}

export const handler = createLlmHealthHandler();

if (import.meta.main) {
  serve(handler);
}
