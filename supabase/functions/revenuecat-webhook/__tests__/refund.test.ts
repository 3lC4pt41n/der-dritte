import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { handleConsumableRefund, handleSubscriptionRefund, handler } from '../index.ts';

const TEST_USER_ID = '11111111-1111-4111-8111-111111111111';

interface UserTokenRow {
  user_id: string;
  purchased_balance: number;
  subscription_balance: number;
  has_unlimited_access: boolean;
  updated_at?: string;
}

interface TransactionRow {
  user_id: string;
  type: string;
  amount: number;
  balance_after: number;
  metadata: Record<string, unknown>;
}

interface FakeStore {
  users: Record<string, UserTokenRow>;
  transactions: TransactionRow[];
}

function baseEvent(productId: string, type = 'REFUND') {
  return {
    type,
    app_user_id: TEST_USER_ID,
    product_id: productId,
    store: 'APP_STORE',
    environment: 'SANDBOX',
    transaction_id: 'tx-refund-1',
    cancel_reason: 'CUSTOMER_SUPPORT',
  };
}

function makeRow(overrides: Partial<UserTokenRow> = {}): UserTokenRow {
  return {
    user_id: TEST_USER_ID,
    purchased_balance: 0,
    subscription_balance: 0,
    has_unlimited_access: false,
    ...overrides,
  };
}

function createFakeClient(initialRow: UserTokenRow): { client: unknown; store: FakeStore } {
  const store: FakeStore = {
    users: { [initialRow.user_id]: { ...initialRow } },
    transactions: [],
  };

  const client = {
    from(table: string) {
      if (table === 'user_tokens') {
        return {
          upsert(row: { user_id: string }) {
            store.users[row.user_id] ??= makeRow({ user_id: row.user_id });
            return Promise.resolve({ error: null });
          },
          select(_columns: string) {
            return {
              eq(_column: string, userId: string) {
                return {
                  single() {
                    return Promise.resolve({ data: store.users[userId] ?? null, error: null });
                  },
                };
              },
            };
          },
          update(updates: Partial<UserTokenRow>) {
            return {
              eq(_column: string, userId: string) {
                store.users[userId] = { ...store.users[userId], ...updates };
                return Promise.resolve({ error: null });
              },
            };
          },
        };
      }

      if (table === 'token_transactions') {
        return {
          insert(row: TransactionRow) {
            store.transactions.push(row);
            return Promise.resolve({ error: null });
          },
        };
      }

      throw new Error(`Unexpected table: ${table}`);
    },
  };

  return { client, store };
}

type RefundClient = Parameters<typeof handleConsumableRefund>[0];

Deno.test('consumable refund with sufficient purchased balance subtracts the full amount', async () => {
  const { client, store } = createFakeClient(makeRow({ purchased_balance: 500 }));

  await handleConsumableRefund(client as RefundClient, TEST_USER_ID, 'messages_intensiv', baseEvent('messages_intensiv'));

  assertEquals(store.users[TEST_USER_ID].purchased_balance, 0);
  assertEquals(store.transactions.length, 1);
  assertEquals(store.transactions[0].type, 'refund');
  assertEquals(store.transactions[0].amount, -500);
  assertEquals(store.transactions[0].balance_after, 0);
  assertEquals(store.transactions[0].metadata.requested_refund, 500);
  assertEquals(store.transactions[0].metadata.clamped_to, 500);
  assertEquals(store.transactions[0].metadata.cancel_reason, 'CUSTOMER_SUPPORT');
});

Deno.test('consumable refund with partially consumed balance clamps to current purchased balance', async () => {
  const { client, store } = createFakeClient(makeRow({ purchased_balance: 200 }));

  await handleConsumableRefund(client as RefundClient, TEST_USER_ID, 'messages_intensiv', baseEvent('messages_intensiv'));

  assertEquals(store.users[TEST_USER_ID].purchased_balance, 0);
  assertEquals(store.transactions[0].amount, -200);
  assertEquals(store.transactions[0].metadata.requested_refund, 500);
  assertEquals(store.transactions[0].metadata.clamped_to, 200);
});

Deno.test('consumable refund with empty balance leaves balance at zero and logs audit no-op', async () => {
  const { client, store } = createFakeClient(makeRow({ purchased_balance: 0 }));
  const originalWarn = console.warn;
  console.warn = () => undefined;

  try {
    await handleConsumableRefund(client as RefundClient, TEST_USER_ID, 'messages_intensiv', baseEvent('messages_intensiv'));
  } finally {
    console.warn = originalWarn;
  }

  assertEquals(store.users[TEST_USER_ID].purchased_balance, 0);
  assertEquals(store.transactions[0].amount, 0);
  assertEquals(store.transactions[0].metadata.requested_refund, 500);
  assertEquals(store.transactions[0].metadata.clamped_to, 0);
  assertEquals(store.transactions[0].metadata.reason, 'insufficient_balance');
});

Deno.test('capped subscription refund zeros subscription balance', async () => {
  const { client, store } = createFakeClient(makeRow({ purchased_balance: 20, subscription_balance: 150 }));

  await handleSubscriptionRefund(client as RefundClient, TEST_USER_ID, 'sub_basis', baseEvent('sub_basis'));

  assertEquals(store.users[TEST_USER_ID].subscription_balance, 0);
  assertEquals(store.users[TEST_USER_ID].purchased_balance, 20);
  assertEquals(store.transactions[0].amount, -150);
  assertEquals(store.transactions[0].balance_after, 20);
  assertEquals(store.transactions[0].metadata.revoked_balance, 150);
  assertEquals(store.transactions[0].metadata.unlimited, false);
});

Deno.test('unlimited subscription refund revokes unlimited entitlement', async () => {
  const { client, store } = createFakeClient(makeRow({ has_unlimited_access: true }));

  await handleSubscriptionRefund(client as RefundClient, TEST_USER_ID, 'sub_premium', baseEvent('sub_premium'));

  assertEquals(store.users[TEST_USER_ID].has_unlimited_access, false);
  assertEquals(store.transactions[0].amount, 0);
  assertEquals(store.transactions[0].metadata.unlimited, true);
});

Deno.test('refund with unknown product is skipped before database access', async () => {
  const response = await handler(
    new Request('https://example.test/revenuecat-webhook', {
      method: 'POST',
      body: JSON.stringify({
        api_version: '1.0',
        event: baseEvent('unknown_product'),
      }),
    }),
  );

  assertEquals(response.status, 200);
  assertEquals(await response.json(), { ok: true, skipped: true, reason: 'unknown_product' });
});
