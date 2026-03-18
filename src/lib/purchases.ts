// ============================================================
// DER DRITTE – RevenueCat Integration
//
// Handles in-app purchases and subscriptions via RevenueCat.
// Products:
//   - tokens_starter:  50 messages  ($2.99)
//   - tokens_standard: 150 messages ($6.99)
//   - tokens_pro:      500 messages ($17.99)
//   - sub_basis:       100 msg/mo   ($4.99)
//   - sub_plus:        300 msg/mo   ($9.99)
//   - sub_premium:     unlimited    ($19.99)
// ============================================================

import Purchases, { type PurchasesOffering, type PurchasesPackage, type CustomerInfo, LOG_LEVEL } from 'react-native-purchases';
import { Platform } from 'react-native';
import { supabase } from './supabase';
import { getErrorMessage } from './errors';
import { Sentry } from './sentry';

// ---- Constants ----

const REVENUECAT_API_KEY =
  Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY || process.env.EXPO_PUBLIC_REVENUECAT_API_KEY || ''
    : process.env.EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY || process.env.EXPO_PUBLIC_REVENUECAT_API_KEY || '';

export const ENTITLEMENT_ID = 'mediation_access';

export const TOKEN_PACKAGES: Record<string, number> = {
  tokens_starter: 50,
  tokens_standard: 150,
  tokens_pro: 500,
};

export const SUB_TOKEN_LIMITS: Record<string, number> = {
  sub_basis: 100,
  sub_plus: 300,
  sub_premium: -1, // unlimited
};

// ---- Initialization ----

let isInitialized = false;
let currentPurchasesUserId: string | null = null;
let initializationPromise: Promise<boolean> | null = null;

async function ensureInitializedForCurrentUser(): Promise<boolean> {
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
  if (!REVENUECAT_API_KEY) {
    console.warn('RevenueCat API key not set');
    return;
  }

  try {
    Purchases.setLogLevel(LOG_LEVEL.WARN);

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
  if (!isInitialized) {
    return;
  }

  try {
    await Purchases.logOut();
    currentPurchasesUserId = null;
  } catch (error) {
    console.error('RevenueCat logout failed:', error);
    Sentry.captureException(error, { tags: { module: 'purchases', operation: 'logout' } });
  }
}

// ---- Offerings ----

export async function getOfferings(): Promise<PurchasesOffering | null> {
  if (!(await ensureInitializedForCurrentUser())) return null;

  try {
    const offerings = await Purchases.getOfferings();
    return offerings.current;
  } catch (error) {
    console.error('Failed to fetch offerings:', error);
    Sentry.captureException(error, { tags: { module: 'purchases', operation: 'getOfferings' } });
    return null;
  }
}

// ---- Purchase Flow ----

export async function purchasePackage(pkg: PurchasesPackage): Promise<{ success: boolean; customerInfo?: CustomerInfo; error?: string }> {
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

export async function getCustomerInfo(): Promise<CustomerInfo | null> {
  if (!(await ensureInitializedForCurrentUser())) return null;

  try {
    return await Purchases.getCustomerInfo();
  } catch (error) {
    console.error('Failed to get customer info:', error);
    Sentry.captureException(error, { tags: { module: 'purchases', operation: 'getCustomerInfo' } });
    return null;
  }
}

export function hasActiveSubscription(customerInfo: CustomerInfo): boolean {
  return customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
}

export function getActiveSubscriptionId(customerInfo: CustomerInfo): string | null {
  const entitlement = customerInfo.entitlements.active[ENTITLEMENT_ID];
  if (!entitlement) return null;
  return entitlement.productIdentifier;
}

// ---- Token Management (Supabase) ----

export async function getTokenBalance(): Promise<number> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return 0;

  const { data, error } = await supabase.from('user_tokens').select('balance').eq('user_id', user.id).single();

  if (error || !data) return 0;
  return data.balance;
}

// addTokens removed – token minting is now server-side only (webhook)

export async function consumeToken(): Promise<boolean> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data, error } = await supabase.rpc('consume_token', {
    p_user_id: user.id,
  });

  return !error && data === true;
}

// ---- Access Check ----

export async function canSendMessage(): Promise<{
  allowed: boolean;
  reason?: 'no_tokens' | 'no_subscription';
  tokensLeft?: number;
}> {
  // If RevenueCat is not initialized (e.g. Expo Go, missing API key),
  // skip subscription check but still allow sending via Supabase token balance.
  if (!(await ensureInitializedForCurrentUser())) {
    const balance = await getTokenBalance();
    if (balance > 0) {
      return { allowed: true, tokensLeft: balance };
    }
    return { allowed: false, reason: 'no_tokens', tokensLeft: 0 };
  }

  // 1. Check subscription
  const customerInfo = await getCustomerInfo();
  if (customerInfo && hasActiveSubscription(customerInfo)) {
    const subId = getActiveSubscriptionId(customerInfo);
    if (subId && SUB_TOKEN_LIMITS[subId] === -1) {
      // Premium unlimited
      return { allowed: true };
    }

    // For basis/plus subs, tokens are refilled monthly by webhook
    // Check monthly token balance
    const balance = await getTokenBalance();
    if (balance > 0) {
      return { allowed: true, tokensLeft: balance };
    }
    return { allowed: false, reason: 'no_tokens', tokensLeft: 0 };
  }

  // 2. Check one-time token balance
  const balance = await getTokenBalance();
  if (balance > 0) {
    return { allowed: true, tokensLeft: balance };
  }

  return { allowed: false, reason: 'no_tokens', tokensLeft: 0 };
}

// ---- Restore Purchases ----

export async function restorePurchases(): Promise<CustomerInfo | null> {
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
