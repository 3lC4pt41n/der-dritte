import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { createRevenueCatWebhookHandler, shouldSkipSandboxEvent, type AdminClient } from '../index.ts';

const TEST_USER_ID = '22222222-2222-4222-8222-222222222222';

interface RpcCall {
  name: string;
  args: Record<string, unknown>;
}

function event(productId: string, environment = 'SANDBOX') {
  return {
    type: 'NON_RENEWING_PURCHASE',
    app_user_id: TEST_USER_ID,
    product_id: productId,
    store: 'APP_STORE',
    environment,
    transaction_id: `tx-${environment.toLowerCase()}`,
  };
}

function requestFor(payloadEvent: ReturnType<typeof event>): Request {
  return new Request('https://example.test/revenuecat-webhook', {
    method: 'POST',
    body: JSON.stringify({
      api_version: '1.0',
      event: payloadEvent,
    }),
  });
}

function createPurchaseClient() {
  const rpcCalls: RpcCall[] = [];
  let upsertCount = 0;

  const client = {
    from(table: string) {
      if (table !== 'user_tokens') {
        throw new Error(`Unexpected table: ${table}`);
      }

      return {
        upsert() {
          upsertCount += 1;
          return Promise.resolve({ error: null });
        },
      };
    },
    rpc(name: string, args: Record<string, unknown>) {
      rpcCalls.push({ name, args });
      return Promise.resolve({ data: true, error: null });
    },
  };

  return { client, rpcCalls, getUpsertCount: () => upsertCount };
}

function handlerWith(options: { allowSandbox?: boolean; client?: unknown; onDbAccess?: () => void } = {}) {
  return createRevenueCatWebhookHandler({
    getEnv: (key) => {
      if (key === 'ALLOW_SANDBOX_WEBHOOK' && options.allowSandbox) return 'true';
      return undefined;
    },
    getAdminClient: () => {
      options.onDbAccess?.();
      if (!options.client) {
        throw new Error('Unexpected database access');
      }
      return options.client as AdminClient;
    },
  });
}

Deno.test('sandbox event without ALLOW_SANDBOX_WEBHOOK is skipped before database access', async () => {
  let dbAccessed = false;
  const handler = handlerWith({ onDbAccess: () => (dbAccessed = true) });

  const response = await handler(requestFor(event('messages_starter', 'SANDBOX')));

  assertEquals(response.status, 200);
  assertEquals(await response.json(), { ok: true, skipped: true, reason: 'sandbox', environment: 'SANDBOX' });
  assertEquals(dbAccessed, false);
});

Deno.test('sandbox event with ALLOW_SANDBOX_WEBHOOK=true runs normal purchase flow', async () => {
  const { client, rpcCalls, getUpsertCount } = createPurchaseClient();
  const handler = handlerWith({ allowSandbox: true, client });

  const response = await handler(requestFor(event('messages_starter', 'SANDBOX')));

  assertEquals(response.status, 200);
  assertEquals(await response.json(), { ok: true });
  assertEquals(getUpsertCount(), 1);
  assertEquals(rpcCalls, [
    {
      name: 'add_tokens_internal',
      args: {
        p_user_id: TEST_USER_ID,
        p_amount: 30,
        p_type: 'purchase',
        p_metadata: {
          product_id: 'messages_starter',
          store: 'APP_STORE',
          transaction_id: 'tx-sandbox',
          environment: 'SANDBOX',
          rc_event_type: 'NON_RENEWING_PURCHASE',
        },
      },
    },
  ]);
});

Deno.test('production event runs normal purchase flow when sandbox flag is unset', async () => {
  const { client, rpcCalls } = createPurchaseClient();
  const handler = handlerWith({ client });

  const response = await handler(requestFor(event('messages_starter', 'PRODUCTION')));

  assertEquals(response.status, 200);
  assertEquals(await response.json(), { ok: true });
  assertEquals(rpcCalls.length, 1);
  assertEquals(rpcCalls[0].args.p_amount, 30);
  assertEquals((rpcCalls[0].args.p_metadata as Record<string, unknown>).environment, 'PRODUCTION');
});

Deno.test('production event still runs when ALLOW_SANDBOX_WEBHOOK=true', async () => {
  const { client, rpcCalls } = createPurchaseClient();
  const handler = handlerWith({ allowSandbox: true, client });

  const response = await handler(requestFor(event('messages_starter', 'PRODUCTION')));

  assertEquals(response.status, 200);
  assertEquals(await response.json(), { ok: true });
  assertEquals(rpcCalls.length, 1);
});

Deno.test('sandbox event with unknown product returns unknown_product before sandbox skip', async () => {
  let dbAccessed = false;
  const handler = handlerWith({ onDbAccess: () => (dbAccessed = true) });

  const response = await handler(requestFor(event('unknown_product', 'SANDBOX')));

  assertEquals(response.status, 200);
  assertEquals(await response.json(), { ok: true, skipped: true, reason: 'unknown_product' });
  assertEquals(dbAccessed, false);
});

Deno.test('shouldSkipSandboxEvent uses exact ALLOW_SANDBOX_WEBHOOK=true flag', () => {
  assertEquals(shouldSkipSandboxEvent(event('messages_starter', 'SANDBOX')), true);
  assertEquals(shouldSkipSandboxEvent(event('messages_starter', 'PRODUCTION')), false);
  assertEquals(
    shouldSkipSandboxEvent(event('messages_starter', 'SANDBOX'), (key) => (key === 'ALLOW_SANDBOX_WEBHOOK' ? 'true' : undefined)),
    false,
  );
});
