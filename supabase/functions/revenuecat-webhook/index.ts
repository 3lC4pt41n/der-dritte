// ============================================================
// DER DRITTE – RevenueCat Webhook Handler
// ============================================================
// Processes purchase events from RevenueCat and mints/manages
// message tokens in the user_tokens ledger.
//
// Required Supabase Secrets:
//   REVENUECAT_WEBHOOK_SECRET – shared secret for Authorization header
//   ALLOW_SANDBOX_WEBHOOK    – set to "true" only on staging/test projects
//   SUPABASE_SERVICE_ROLE_KEY – auto-set by Supabase
//   SUPABASE_URL             – auto-set by Supabase
// ============================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';

// ---------------------------------------------------------------------------
// Product → token mapping
// ---------------------------------------------------------------------------

const CONSUMABLE_PRODUCTS: Record<string, number> = {
  messages_starter: 30,
  messages_standard: 150,
  messages_intensiv: 500,
};

const SUBSCRIPTION_PRODUCTS: Record<string, { balance: number; unlimited: boolean }> = {
  sub_basis: { balance: 150, unlimited: false },
  sub_premium: { balance: 0, unlimited: true },
};

// Map store-specific product IDs → RevenueCat product IDs
const STORE_TO_RC: Record<string, string> = {
  // Google Play (with and without base plan)
  sub_basis_monthly: 'sub_basis',
  sub_premium_monthly: 'sub_premium',
  // Apple App Store
  'com.derdritte.messages.starter': 'messages_starter',
  'com.derdritte.messages.standard': 'messages_standard',
  'com.derdritte.messages.intensiv': 'messages_intensiv',
  'com.derdritte.sub.basis': 'sub_basis',
  'com.derdritte.sub.premium': 'sub_premium',
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface RevenueCatEvent {
  type: string;
  app_user_id: string;
  original_app_user_id?: string;
  product_id: string;
  entitlement_ids?: string[];
  store?: string;
  environment?: string;
  period_type?: string;
  transaction_id?: string;
  original_transaction_id?: string;
  cancel_reason?: string;
  [key: string]: unknown;
}

interface RevenueCatWebhookPayload {
  api_version: string;
  event: RevenueCatEvent;
}

type TokenTransactionType = 'purchase' | 'subscription' | 'consume' | 'refund' | 'bonus';
type TokenMetadata = Record<string, unknown>;

interface Database {
  public: {
    Tables: {
      user_tokens: {
        Row: {
          user_id: string;
          balance: number;
          subscription_balance: number;
          purchased_balance: number;
          lifetime_purchased: number;
          lifetime_consumed: number;
          lifetime_subscription_received: number;
          has_unlimited_access: boolean;
          last_refill_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          balance?: number;
          subscription_balance?: number;
          purchased_balance?: number;
          lifetime_purchased?: number;
          lifetime_consumed?: number;
          lifetime_subscription_received?: number;
          has_unlimited_access?: boolean;
          last_refill_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          balance?: number;
          subscription_balance?: number;
          purchased_balance?: number;
          lifetime_purchased?: number;
          lifetime_consumed?: number;
          lifetime_subscription_received?: number;
          has_unlimited_access?: boolean;
          last_refill_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      token_transactions: {
        Row: {
          id: string;
          user_id: string;
          type: TokenTransactionType;
          amount: number;
          balance_after: number;
          metadata: TokenMetadata | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: TokenTransactionType;
          amount: number;
          balance_after: number;
          metadata?: TokenMetadata;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          type?: TokenTransactionType;
          amount?: number;
          balance_after?: number;
          metadata?: TokenMetadata | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      add_tokens_internal: {
        Args: {
          p_user_id: string;
          p_amount: number;
          p_type?: string;
          p_metadata?: TokenMetadata;
        };
        Returns: boolean;
      };
    };
    Enums: {
      token_transaction_type: TokenTransactionType;
    };
    CompositeTypes: Record<string, never>;
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Resolve a store product ID to our canonical RC product ID. */
type EnvReader = (key: string) => string | undefined;

export function resolveProductId(rawProductId: string): string | null {
  // Direct match (RC product ID)
  if (CONSUMABLE_PRODUCTS[rawProductId] !== undefined) return rawProductId;
  if (SUBSCRIPTION_PRODUCTS[rawProductId] !== undefined) return rawProductId;

  // Strip Google base-plan suffix: "sub_basis_monthly:basis-monthly" → "sub_basis_monthly"
  const baseId = rawProductId.split(':')[0];
  if (STORE_TO_RC[baseId]) return STORE_TO_RC[baseId];

  // Full ID lookup (Apple)
  if (STORE_TO_RC[rawProductId]) return STORE_TO_RC[rawProductId];

  return null;
}

export function getAdminClient() {
  return createClient<Database>(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type AdminClient = ReturnType<typeof getAdminClient>;

export interface RevenueCatWebhookHandlerDeps {
  getEnv: EnvReader;
  getAdminClient: () => AdminClient;
}

function isValidUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}

function jsonResp(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function allowSandboxWebhook(getEnv: EnvReader = (key) => Deno.env.get(key) ?? undefined): boolean {
  return getEnv('ALLOW_SANDBOX_WEBHOOK') === 'true';
}

export function shouldSkipSandboxEvent(event: RevenueCatEvent, getEnv?: EnvReader): boolean {
  return event.environment === 'SANDBOX' && !allowSandboxWebhook(getEnv);
}

// ---------------------------------------------------------------------------
// Ensure user_tokens row exists
// ---------------------------------------------------------------------------

async function ensureRow(sb: AdminClient, userId: string) {
  await sb.from('user_tokens').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
}

// ---------------------------------------------------------------------------
// Log a token_transaction
// ---------------------------------------------------------------------------

async function logTransaction(
  sb: AdminClient,
  userId: string,
  type: 'purchase' | 'subscription' | 'refund',
  amount: number,
  meta: TokenMetadata,
) {
  // Get current effective balance for balance_after
  const { data } = await sb.from('user_tokens').select('purchased_balance, subscription_balance').eq('user_id', userId).single();

  const balanceAfter = data ? (data.purchased_balance ?? 0) + (data.subscription_balance ?? 0) : 0;

  await sb.from('token_transactions').insert({
    user_id: userId,
    type,
    amount,
    balance_after: balanceAfter,
    metadata: meta,
  });
}

// ---------------------------------------------------------------------------
// Event handlers
// ---------------------------------------------------------------------------

async function handleConsumablePurchase(sb: AdminClient, userId: string, productId: string, event: RevenueCatEvent) {
  const amount = CONSUMABLE_PRODUCTS[productId];
  if (!amount) return;

  await ensureRow(sb, userId);

  // Atomically increment purchased_balance via the purchase RPC.
  const metadata: TokenMetadata = {
    product_id: productId,
    store: event.store,
    transaction_id: event.transaction_id,
    environment: event.environment,
    rc_event_type: event.type,
  };
  const { error } = await sb.rpc('add_tokens_internal', {
    p_user_id: userId,
    p_amount: amount,
    p_type: 'purchase',
    p_metadata: metadata,
  });

  if (error) {
    console.error('[webhook] add_tokens_internal failed:', error);
    throw new Error(`Failed to mint ${amount} tokens for ${userId}`);
  }

  // eslint-disable-next-line no-console
  console.log(`[webhook] Minted ${amount} purchased tokens → ${userId} (${productId})`);
}

async function handleSubscriptionStart(sb: AdminClient, userId: string, productId: string, event: RevenueCatEvent) {
  const sub = SUBSCRIPTION_PRODUCTS[productId];
  if (!sub) return;

  await ensureRow(sb, userId);

  if (sub.unlimited) {
    await sb.from('user_tokens').update({ has_unlimited_access: true, updated_at: new Date().toISOString() }).eq('user_id', userId);

    // eslint-disable-next-line no-console
    console.log(`[webhook] Unlimited access ON → ${userId} (${productId})`);
  } else {
    await sb
      .from('user_tokens')
      .update({
        subscription_balance: sub.balance,
        last_refill_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    // eslint-disable-next-line no-console
    console.log(`[webhook] subscription_balance=${sub.balance} → ${userId} (${productId})`);
  }

  await logTransaction(sb, userId, 'subscription', sub.unlimited ? 0 : sub.balance, {
    product_id: productId,
    store: event.store,
    transaction_id: event.transaction_id,
    environment: event.environment,
    rc_event_type: event.type,
    unlimited: sub.unlimited,
  });
}

async function handleSubscriptionExpiration(sb: AdminClient, userId: string, productId: string) {
  const sub = SUBSCRIPTION_PRODUCTS[productId];
  if (!sub) return;

  const updates: Database['public']['Tables']['user_tokens']['Update'] = sub.unlimited
    ? { has_unlimited_access: false, updated_at: new Date().toISOString() }
    : { subscription_balance: 0, updated_at: new Date().toISOString() };

  await sb.from('user_tokens').update(updates).eq('user_id', userId);
  // eslint-disable-next-line no-console
  console.log(`[webhook] Subscription expired → ${userId} (${productId})`);
}

export async function handleConsumableRefund(sb: AdminClient, userId: string, productId: string, event: RevenueCatEvent) {
  const amount = CONSUMABLE_PRODUCTS[productId];
  if (!amount) return;

  await ensureRow(sb, userId);

  const { data: row } = await sb.from('user_tokens').select('purchased_balance').eq('user_id', userId).single();
  const currentPurchased = row?.purchased_balance ?? 0;
  const clampedRefund = Math.min(amount, currentPurchased);

  const metadata: TokenMetadata = {
    product_id: productId,
    store: event.store,
    transaction_id: event.transaction_id,
    environment: event.environment,
    rc_event_type: event.type,
    cancel_reason: event.cancel_reason,
    requested_refund: amount,
    clamped_to: clampedRefund,
  };

  if (clampedRefund <= 0) {
    console.warn(`[webhook] REFUND noop (purchased_balance=${currentPurchased}, refund=${amount}) → ${userId} (${productId})`);
    await logTransaction(sb, userId, 'refund', 0, {
      ...metadata,
      reason: 'insufficient_balance',
    });
    return;
  }

  const nextPurchasedBalance = currentPurchased - clampedRefund;
  const { error } = await sb
    .from('user_tokens')
    .update({ purchased_balance: nextPurchasedBalance, updated_at: new Date().toISOString() })
    .eq('user_id', userId);

  if (error) {
    console.error('[webhook] purchased_balance refund update failed:', error);
    throw new Error(`Failed to refund ${clampedRefund} tokens for ${userId}`);
  }

  await logTransaction(sb, userId, 'refund', -clampedRefund, metadata);

  // eslint-disable-next-line no-console
  console.log(`[webhook] Refunded ${clampedRefund}/${amount} purchased tokens ← ${userId} (${productId})`);
}

export async function handleSubscriptionRefund(sb: AdminClient, userId: string, productId: string, event: RevenueCatEvent) {
  const sub = SUBSCRIPTION_PRODUCTS[productId];
  if (!sub) return;

  await ensureRow(sb, userId);

  const updates: Database['public']['Tables']['user_tokens']['Update'] = sub.unlimited
    ? { has_unlimited_access: false, updated_at: new Date().toISOString() }
    : { subscription_balance: 0, updated_at: new Date().toISOString() };

  const { error } = await sb.from('user_tokens').update(updates).eq('user_id', userId);

  if (error) {
    console.error('[webhook] subscription refund update failed:', error);
    throw new Error(`Failed to revoke subscription refund for ${userId}`);
  }

  await logTransaction(sb, userId, 'refund', sub.unlimited ? 0 : -sub.balance, {
    product_id: productId,
    store: event.store,
    transaction_id: event.transaction_id,
    environment: event.environment,
    rc_event_type: event.type,
    cancel_reason: event.cancel_reason,
    unlimited: sub.unlimited,
    revoked_balance: sub.balance,
  });

  // eslint-disable-next-line no-console
  console.log(`[webhook] Subscription REFUND → ${userId} (${productId}) — entitlement revoked`);
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

const defaultHandlerDeps: RevenueCatWebhookHandlerDeps = {
  getEnv: (key) => Deno.env.get(key) ?? undefined,
  getAdminClient,
};

export function createRevenueCatWebhookHandler(deps: Partial<RevenueCatWebhookHandlerDeps> = {}): (req: Request) => Promise<Response> {
  const runtime = { ...defaultHandlerDeps, ...deps };

  return async (req: Request): Promise<Response> => {
    // CORS preflight
    if (req.method === 'OPTIONS') {
      return new Response('ok', {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'authorization, content-type',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
        },
      });
    }

    if (req.method !== 'POST') {
      return jsonResp({ error: 'Method not allowed' }, 405);
    }

    // Verify authorization
    const secret = runtime.getEnv('REVENUECAT_WEBHOOK_SECRET');
    if (secret) {
      const auth = req.headers.get('authorization') ?? '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7) : auth;
      if (token !== secret) {
        console.warn('[webhook] Unauthorized request');
        return jsonResp({ error: 'Unauthorized' }, 401);
      }
    }

    try {
      const { event } = (await req.json()) as RevenueCatWebhookPayload;

      if (!event) {
        return jsonResp({ error: 'No event in payload' }, 400);
      }

      // eslint-disable-next-line no-console
      console.log(`[webhook] ${event.type} | product=${event.product_id} | user=${event.app_user_id}`);

      // Skip anonymous users
      const userId = event.app_user_id;
      if (!userId || userId.startsWith('$RCAnonymousID:') || !isValidUuid(userId)) {
        return jsonResp({ ok: true, skipped: true, reason: 'unresolvable_user' });
      }

      // Resolve product
      const productId = resolveProductId(event.product_id);
      if (!productId) {
        console.warn(`[webhook] Unknown product: ${event.product_id}`);
        return jsonResp({ ok: true, skipped: true, reason: 'unknown_product' });
      }

      if (shouldSkipSandboxEvent(event, runtime.getEnv)) {
        // eslint-disable-next-line no-console
        console.log(`[webhook] Sandbox event skipped: ${event.type} | product=${event.product_id} | user=${userId}`);
        return jsonResp({ ok: true, skipped: true, reason: 'sandbox', environment: event.environment });
      }

      const sb = runtime.getAdminClient();
      const isConsumable = CONSUMABLE_PRODUCTS[productId] !== undefined;
      const isSub = SUBSCRIPTION_PRODUCTS[productId] !== undefined;

      switch (event.type) {
        // --- Purchases ---
        case 'INITIAL_PURCHASE':
        case 'NON_RENEWING_PURCHASE':
          if (isConsumable) await handleConsumablePurchase(sb, userId, productId, event);
          if (isSub) await handleSubscriptionStart(sb, userId, productId, event);
          break;

        // --- Subscription lifecycle ---
        case 'RENEWAL':
          if (isSub) await handleSubscriptionStart(sb, userId, productId, event);
          break;

        case 'PRODUCT_CHANGE':
          if (isSub) await handleSubscriptionStart(sb, userId, productId, event);
          break;

        case 'CANCELLATION':
          // User cancelled but subscription is still active until expiry – do nothing
          // eslint-disable-next-line no-console
          console.log(`[webhook] Cancellation noted (active until expiry) → ${userId}`);
          break;

        case 'EXPIRATION':
          if (isSub) await handleSubscriptionExpiration(sb, userId, productId);
          break;

        case 'BILLING_ISSUE':
          console.warn(`[webhook] Billing issue → ${userId} (${productId})`);
          break;

        case 'REFUND':
          if (isConsumable) await handleConsumableRefund(sb, userId, productId, event);
          if (isSub) await handleSubscriptionRefund(sb, userId, productId, event);
          break;

        default:
          // eslint-disable-next-line no-console
          console.log(`[webhook] Unhandled event: ${event.type}`);
      }

      return jsonResp({ ok: true });
    } catch (err) {
      console.error('[webhook] Error:', err);
      return jsonResp({ error: 'Internal server error', message: (err as Error).message }, 500);
    }
  };
}

export const handler = createRevenueCatWebhookHandler();

if (import.meta.main) {
  Deno.serve(handler);
}
