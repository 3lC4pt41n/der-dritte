// ============================================================
// DER DRITTE – RevenueCat Integration
//
// Handles in-app purchases and subscriptions via RevenueCat.
// On web, RevenueCat is not available — only Supabase-based
// token/wallet functions are used.
//
// Products:
//   - messages_starter:   30 messages
//   - messages_standard: 150 messages
//   - messages_intensiv: 500 messages
//   - sub_basis:        150 msg/mo
//   - sub_premium:      unlimited
// ============================================================

import { Platform } from 'react-native';
import { supabase } from './supabase';
import { getErrorMessage } from './errors';
import { Sentry } from './sentry';
import { computeTotalBalance, type CreditWallet } from './wallet';

// Conditionally import RevenueCat — not available on web
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
type PurchasesType = typeof import('react-native-purchases').default;
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
type PurchasesOfferingType = import('react-native-purchases').PurchasesOffering;
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
type PurchasesPackageType = import('react-native-purchases').PurchasesPackage;
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
type CustomerInfoType = import('react-native-purchases').CustomerInfo;

let Purchases: PurchasesType | null = null;
let LOG_LEVEL: { WARN: number } | null = null;

if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const rnp = require('react-native-purchases');
    Purchases = rnp.default;
    LOG_LEVEL = rnp.LOG_LEVEL;
  } catch (e) {
    console.warn('[Purchases] react-native-purchases not available:', e);
  }
}

const isWeb = Platform.OS === 'web';

// ---- Constants ----

const REVENUECAT_API_KEY = isWeb
  ? ''
  : Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY || process.env.EXPO_PUBLIC_REVENUECAT_API_KEY || ''
    : process.env.EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY || process.env.EXPO_PUBLIC_REVENUECAT_API_KEY || '';

export const ENTITLEMENT_ID = 'mediation_access';
export const UNLIMITED_ENTITLEMENT_ID = 'unlimited';

export const TOKEN_PACKAGES: Record<string, number> = {
  messages_starter: 30,
  messages_standard: 150,
  messages_intensiv: 500,
};

export const SUB_TOKEN_LIMITS: Record<string, number> = {
  sub_basis: 150,
  sub_premium: -1, // unlimited
};

/**
 * Resolve a canonical product key from a store-specific product identifier.
 *
 * Store identifiers vary by platform and may include extra suffixes:
 *   Android: "sub_basis_monthly:basis-monthly", "sub_basis_monthly", "messages_starter"
 *   iOS:     "com.derdritte.sub.basis.monthly", "com.derdritte.messages.starter"
 *
 * This function normalises them to the canonical keys used in TOKEN_PACKAGES
 * and SUB_TOKEN_LIMITS (e.g. "messages_starter", "sub_basis").
 */
export function resolveCanonicalProductId(storeId: string): string {
  // Direct match first (covers Android consumables like "messages_starter")
  if (TOKEN_PACKAGES[storeId] !== undefined) return storeId;
  if (SUB_TOKEN_LIMITS[storeId] !== undefined) return storeId;

  // Strip Google Play base-plan suffix ("sub_basis_monthly:basis-monthly" → "sub_basis_monthly")
  const colonIdx = storeId.indexOf(':');
  const stripped = colonIdx > 0 ? storeId.slice(0, colonIdx) : storeId;

  // Android subscriptions: "sub_basis_monthly" → "sub_basis"
  const withoutMonthly = stripped.replace(/_monthly$/, '');
  if (SUB_TOKEN_LIMITS[withoutMonthly] !== undefined) return withoutMonthly;
  if (TOKEN_PACKAGES[withoutMonthly] !== undefined) return withoutMonthly;

  // iOS reverse-domain: "com.derdritte.sub.basis.monthly" or "com.derdritte.messages.starter"
  const parts = stripped.split('.');
  if (parts.length >= 4 && parts[0] === 'com' && parts[1] === 'derdritte') {
    // e.g. ["com","derdritte","sub","basis","monthly"] → "sub_basis"
    // e.g. ["com","derdritte","messages","starter"]    → "messages_starter"
    const relevant = parts.slice(2); // ["sub","basis","monthly"] or ["messages","starter"]
    // Remove trailing "monthly" for subscriptions
    if (relevant[relevant.length - 1] === 'monthly') relevant.pop();
    const candidate = relevant.join('_'); // "sub_basis" or "messages_starter"
    if (SUB_TOKEN_LIMITS[candidate] !== undefined) return candidate;
    if (TOKEN_PACKAGES[candidate] !== undefined) return candidate;
  }

  // Fallback: return as-is
  return storeId;
}

interface CreditWalletRow {
  balance?: number | null;
  subscription_balance?: number | null;
  purchased_balance?: number | null;
  has_unlimited_access?: boolean | null;
}

const EMPTY_WALLET: CreditWallet & { balance: number } = {
  balance: 0,
  subscriptionBalance: 0,
  purchasedBalance: 0,
  hasUnlimitedAccess: false,
};

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === '42703' || `${error.message ?? ''}`.toLowerCase().includes('column');
}

function normalizeWalletRow(row: CreditWalletRow | null): CreditWallet & { balance: number } {
  if (!row) {
    return { ...EMPTY_WALLET };
  }

  const subscriptionBalance = Number.isFinite(row.subscription_balance) ? Number(row.subscription_balance) : 0;
  const purchasedBalance = Number.isFinite(row.purchased_balance)
    ? Number(row.purchased_balance)
    : Number.isFinite(row.balance)
      ? Number(row.balance)
      : 0;
  const computedBalance = computeTotalBalance({ subscriptionBalance, purchasedBalance });
  const balance = Number.isFinite(row.balance) ? Number(row.balance) : computedBalance;

  return {
    balance,
    subscriptionBalance,
    purchasedBalance,
    hasUnlimitedAccess: row.has_unlimited_access === true,
  };
}

// ---- Initialization ----

let isInitialized = false;
let currentPurchasesUserId: string | null = null;
let initializationPromise: Promise<boolean> | null = null;

async function ensureInitializedForCurrentUser(): Promise<boolean> {
  // RevenueCat is not available on web
  if (isWeb || !Purchases) return false;

  if (isInitialized) {
    return true;
  }

  if (!REVENUECAT_API_KEY) {
    console.warn('RevenueCat API key not set');
    return false;
  }

  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    try {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error) {
        throw new Error(`RevenueCat user lookup failed: ${error.message}`);
      }

      if (!user) {
        console.warn('RevenueCat init skipped because no authenticated user is available');
        return false;
      }

      await initPurchases(user.id);
      return isInitialized;
    } catch (error) {
      console.error('RevenueCat lazy init failed:', error);
      Sentry.captureException(error, { tags: { module: 'purchases', operation: 'lazy_init' } });
      return false;
    } finally {
      initializationPromise = null;
    }
  })();

  return initializationPromise;
}

export async function initPurchases(userId: string): Promise<void> {
  if (isWeb || !Purchases) return;

  if (!REVENUECAT_API_KEY) {
    console.warn('RevenueCat API key not set');
    return;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (LOG_LEVEL) Purchases.setLogLevel(LOG_LEVEL.WARN as any);

    if (!isInitialized) {
      await Purchases.configure({
        apiKey: REVENUECAT_API_KEY,
        appUserID: userId,
      });
      isInitialized = true;
      currentPurchasesUserId = userId;
      return;
    }

    if (currentPurchasesUserId === userId) {
      return;
    }

    await Purchases.logIn(userId);
    currentPurchasesUserId = userId;
  } catch (error) {
    console.error('RevenueCat init failed:', error);
    Sentry.captureException(error, { tags: { module: 'purchases', operation: 'init' } });
  }
}

export async function resetPurchasesUser(): Promise<void> {
  if (isWeb || !Purchases || !isInitialized) return;

  try {
    await Purchases.logOut();
    currentPurchasesUserId = null;
  } catch (error) {
    console.error('RevenueCat logout failed:', error);
    Sentry.captureException(error, { tags: { module: 'purchases', operation: 'logout' } });
  }
}

// ---- Offerings ----

/** Returns true if the error is a RevenueCat configuration problem (not a code bug). */
function isOfferingsConfigError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const msg = String((error as { message?: string }).message ?? '').toLowerCase();
  return (
    msg.includes('offerings empty') ||
    msg.includes('could be fetched from') ||
    msg.includes('check the underlying error') ||
    msg.includes('why-are-offerings-empty')
  );
}

export async function getOfferings(): Promise<PurchasesOfferingType | null> {
  if (isWeb || !Purchases) return null;
  if (!(await ensureInitializedForCurrentUser())) return null;

  try {
    const offerings = await Purchases.getOfferings();
    return offerings.current;
  } catch (error) {
    if (isOfferingsConfigError(error)) {
      // Dashboard / App Store Connect configuration issue — log as warning, not exception
      console.warn('RevenueCat offerings unavailable (configuration issue):', error);
      Sentry.captureMessage('RevenueCat offerings empty – check dashboard configuration', {
        level: 'warning',
        tags: { module: 'purchases', operation: 'getOfferings' },
      });
    } else {
      console.error('Failed to fetch offerings:', error);
      Sentry.captureException(error, { tags: { module: 'purchases', operation: 'getOfferings' } });
    }
    return null;
  }
}

// ---- Purchase Flow ----

export async function purchasePackage(
  pkg: PurchasesPackageType,
): Promise<{ success: boolean; customerInfo?: CustomerInfoType; error?: string }> {
  if (isWeb || !Purchases) return { success: false, error: 'not_available_on_web' };
  if (!(await ensureInitializedForCurrentUser())) return { success: false, error: 'not_initialized' };

  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);

    // Token minting is handled server-side via RevenueCat webhook
    // The webhook calls add_tokens_internal when a purchase is verified

    return { success: true, customerInfo };
  } catch (error: unknown) {
    const isUserCancelled =
      typeof error === 'object' &&
      error !== null &&
      'userCancelled' in error &&
      (error as { userCancelled?: unknown }).userCancelled === true;

    if (isUserCancelled) {
      return { success: false, error: 'cancelled' };
    }
    console.error('Purchase failed:', error);
    Sentry.captureException(error, { tags: { module: 'purchases', operation: 'purchase' } });
    return { success: false, error: getErrorMessage(error) };
  }
}

// ---- Subscription Status ----

export async function getCustomerInfo(): Promise<CustomerInfoType | null> {
  if (isWeb || !Purchases) return null;
  if (!(await ensureInitializedForCurrentUser())) return null;

  try {
    return await Purchases.getCustomerInfo();
  } catch (error) {
    console.error('Failed to get customer info:', error);
    Sentry.captureException(error, { tags: { module: 'purchases', operation: 'getCustomerInfo' } });
    return null;
  }
}

export function hasUnlimitedEntitlement(customerInfo: CustomerInfoType): boolean {
  return customerInfo.entitlements.active[UNLIMITED_ENTITLEMENT_ID] !== undefined;
}

export function hasActiveSubscription(customerInfo: CustomerInfoType): boolean {
  return customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined || hasUnlimitedEntitlement(customerInfo);
}

export function getActiveSubscriptionId(customerInfo: CustomerInfoType): string | null {
  const entitlement = customerInfo.entitlements.active[ENTITLEMENT_ID] ?? customerInfo.entitlements.active[UNLIMITED_ENTITLEMENT_ID];
  if (!entitlement) return null;
  return entitlement.productIdentifier;
}

// ---- Token Management (Supabase) ----
// These functions work on ALL platforms including web.

export async function getCreditWallet(): Promise<CreditWallet & { balance: number }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ...EMPTY_WALLET };

  const { data, error } = await supabase
    .from('user_tokens')
    .select('balance, subscription_balance, purchased_balance, has_unlimited_access')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error && !isMissingColumnError(error)) {
    return { ...EMPTY_WALLET };
  }

  if (!error) {
    return normalizeWalletRow(data as CreditWalletRow | null);
  }

  // Legacy fallback while environments are still migrating.
  const { data: legacyData, error: legacyError } = await supabase
    .from('user_tokens')
    .select('balance')
    .eq('user_id', user.id)
    .maybeSingle();
  if (legacyError) {
    return { ...EMPTY_WALLET };
  }

  return normalizeWalletRow(legacyData as CreditWalletRow | null);
}

export async function getTokenBalance(): Promise<number> {
  const wallet = await getCreditWallet();
  return wallet.balance;
}

// addTokens removed – token minting is now server-side only (webhook)

export async function consumeMessageCredit(): Promise<boolean> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data, error } = await supabase.rpc('consume_message_credit', {
    p_user_id: user.id,
  });

  return !error && data === true;
}

export async function consumeToken(): Promise<boolean> {
  return consumeMessageCredit();
}

// ---- Access Check ----

export async function canSendMessage(): Promise<{
  allowed: boolean;
  reason?: 'no_tokens' | 'no_subscription';
  tokensLeft?: number;
}> {
  const wallet = await getCreditWallet();

  // If RevenueCat is not initialized (web, Expo Go, missing API key),
  // skip subscription check but still allow sending via Supabase token balance.
  if (!(await ensureInitializedForCurrentUser())) {
    if (wallet.hasUnlimitedAccess) {
      return { allowed: true };
    }
    if (wallet.balance > 0) {
      return { allowed: true, tokensLeft: wallet.balance };
    }
    return { allowed: false, reason: 'no_tokens', tokensLeft: 0 };
  }

  // 1. Check subscription
  const customerInfo = await getCustomerInfo();
  if (wallet.hasUnlimitedAccess) {
    return { allowed: true };
  }
  if (customerInfo && hasActiveSubscription(customerInfo)) {
    if (hasUnlimitedEntitlement(customerInfo)) {
      return { allowed: true };
    }

    const subId = getActiveSubscriptionId(customerInfo);
    if (subId && SUB_TOKEN_LIMITS[resolveCanonicalProductId(subId)] === -1) {
      // Premium unlimited
      return { allowed: true };
    }

    // For capped subscriptions, credits are refilled monthly by webhook
    // Check monthly token balance
    if (wallet.balance > 0) {
      return { allowed: true, tokensLeft: wallet.balance };
    }
    return { allowed: false, reason: 'no_tokens', tokensLeft: 0 };
  }

  // 2. Check one-time token balance
  if (wallet.balance > 0) {
    return { allowed: true, tokensLeft: wallet.balance };
  }

  return { allowed: false, reason: 'no_tokens', tokensLeft: 0 };
}

// ---- Restore Purchases ----

export async function restorePurchases(): Promise<CustomerInfoType | null> {
  if (isWeb || !Purchases) return null;
  if (!(await ensureInitializedForCurrentUser())) return null;

  try {
    const customerInfo = await Purchases.restorePurchases();
    return customerInfo;
  } catch (error) {
    console.error('Restore failed:', error);
    Sentry.captureException(error, { tags: { module: 'purchases', operation: 'restore' } });
    return null;
  }
}
