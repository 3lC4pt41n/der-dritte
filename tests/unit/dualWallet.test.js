const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const repoRoot = path.resolve(__dirname, '../..');
const migrationPath = path.join(repoRoot, 'supabase/migrations/20260320130000_dual_wallet_message_credits.sql');

async function loadWalletModule() {
  const mod = await import('../../src/lib/wallet.ts');
  return mod.default ?? mod;
}

test('subscription refill preserves purchased credits', async () => {
  const { applySubscriptionRefill } = await loadWalletModule();

  const nextWallet = applySubscriptionRefill(
    {
      subscriptionBalance: 0,
      purchasedBalance: 20,
    },
    150,
  );

  assert.deepEqual(nextWallet, {
    subscriptionBalance: 150,
    purchasedBalance: 20,
  });
});

test('consumeWalletCredit spends subscription credits before purchased credits', async () => {
  const { consumeWalletCredit } = await loadWalletModule();

  const result = consumeWalletCredit({
    subscriptionBalance: 150,
    purchasedBalance: 20,
  });

  assert.deepEqual(result, {
    source: 'subscription',
    nextWallet: {
      subscriptionBalance: 149,
      purchasedBalance: 20,
    },
  });
});

test('consumeWalletCredit falls back to purchased credits when subscription is empty', async () => {
  const { consumeWalletCredit } = await loadWalletModule();

  const result = consumeWalletCredit({
    subscriptionBalance: 0,
    purchasedBalance: 10,
  });

  assert.deepEqual(result, {
    source: 'purchased',
    nextWallet: {
      subscriptionBalance: 0,
      purchasedBalance: 9,
    },
  });
});

test('consumeWalletCredit returns null when both balances are empty', async () => {
  const { consumeWalletCredit } = await loadWalletModule();

  const result = consumeWalletCredit({
    subscriptionBalance: 0,
    purchasedBalance: 0,
  });

  assert.equal(result, null);
});

test('computeTotalBalance remains consistent with both wallets', async () => {
  const { computeTotalBalance } = await loadWalletModule();

  assert.equal(
    computeTotalBalance({
      subscriptionBalance: 150,
      purchasedBalance: 20,
    }),
    170,
  );
});

test('dual-wallet migration includes generated balance and new consume RPC', () => {
  const sql = fs.readFileSync(migrationPath, 'utf8');

  assert.match(sql, /generated always as \(subscription_balance \+ purchased_balance\) stored/i);
  assert.match(sql, /create or replace function public\.consume_message_credit/i);
  assert.match(sql, /set\s+purchased_balance = balance,\s*subscription_balance = 0/i);
  assert.match(sql, /insert into public\.user_tokens \(user_id, purchased_balance\)\s*values \(new\.id, 15\)/i);
});
