// ============================================================
// DER DRITTE – Purchases Hook
//
// React hook for managing purchase state, offerings,
// and token balance throughout the app.
// Works on all platforms — RevenueCat features gracefully
// degrade on web.
// ============================================================

import { useState, useEffect, useCallback } from 'react';
import {
  getOfferings,
  getCustomerInfo,
  getTokenBalance,
  hasActiveSubscription,
  getActiveSubscriptionId,
  purchasePackage,
  restorePurchases,
  canSendMessage,
  consumeMessageCredit,
  SUB_TOKEN_LIMITS,
  resolveCanonicalProductId,
} from '../lib/purchases';

// Use generic types to avoid direct import of react-native-purchases on web
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PurchasesOffering = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PurchasesPackage = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CustomerInfo = any;

export interface PurchaseState {
  // Offerings
  offering: PurchasesOffering | null;
  loadingOfferings: boolean;
  offeringError: string | null;

  // Subscription
  isSubscribed: boolean;
  activeSubId: string | null;
  isUnlimited: boolean;

  // Tokens
  tokenBalance: number;
  loadingTokens: boolean;

  // Actions
  purchase: (pkg: PurchasesPackage) => Promise<{ success: boolean; error?: string }>;
  restore: () => Promise<boolean>;
  reload: () => Promise<void>;
  refreshState: () => Promise<void>;
  checkCanSend: () => Promise<{ allowed: boolean; reason?: string; tokensLeft?: number }>;
  useToken: () => Promise<boolean>;
}

export function usePurchases(): PurchaseState {
  const [offering, setOffering] = useState<PurchasesOffering | null>(null);
  const [loadingOfferings, setLoadingOfferings] = useState(true);
  const [offeringError, setOfferingError] = useState<string | null>(null);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [tokenBalance, setTokenBalance] = useState(0);
  const [loadingTokens, setLoadingTokens] = useState(true);

  // Derived state
  const isSubscribed = customerInfo ? hasActiveSubscription(customerInfo) : false;
  const activeSubId = customerInfo ? getActiveSubscriptionId(customerInfo) : null;
  const isUnlimited = isSubscribed && activeSubId ? SUB_TOKEN_LIMITS[resolveCanonicalProductId(activeSubId)] === -1 : false;

  // Load offerings
  const loadOfferings = useCallback(async () => {
    setLoadingOfferings(true);
    setOfferingError(null);
    try {
      const current = await getOfferings();
      setOffering(current);
      if (!current) {
        setOfferingError('unavailable');
      }
    } catch (err) {
      console.error('Load offerings error:', err);
      setOffering(null);
      setOfferingError('unavailable');
    } finally {
      setLoadingOfferings(false);
    }
  }, []);

  // Load customer info + tokens
  const refreshState = useCallback(async () => {
    setLoadingTokens(true);
    try {
      const [info, balance] = await Promise.all([getCustomerInfo(), getTokenBalance()]);
      setCustomerInfo(info);
      setTokenBalance(balance);
    } catch (err) {
      console.error('Refresh state error:', err);
    } finally {
      setLoadingTokens(false);
    }
  }, []);

  const reload = useCallback(async () => {
    await Promise.all([loadOfferings(), refreshState()]);
  }, [loadOfferings, refreshState]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Purchase a package
  const purchase = useCallback(
    async (pkg: PurchasesPackage) => {
      const result = await purchasePackage(pkg);
      if (result.success) {
        // Refresh state after purchase
        await refreshState();
      }
      return { success: result.success, error: result.error };
    },
    [refreshState],
  );

  // Restore purchases
  const restore = useCallback(async () => {
    const info = await restorePurchases();
    if (info) {
      setCustomerInfo(info);
      await refreshState();
      return true;
    }
    return false;
  }, [refreshState]);

  // Check if user can send a message
  const checkCanSend = useCallback(async () => {
    return canSendMessage();
  }, []);

  // Consume a token
  const useToken = useCallback(async () => {
    if (isUnlimited) return true;
    const success = await consumeMessageCredit();
    if (success) {
      setTokenBalance((prev) => Math.max(0, prev - 1));
    }
    return success;
  }, [isUnlimited]);

  return {
    offering,
    loadingOfferings,
    offeringError,
    isSubscribed,
    activeSubId,
    isUnlimited,
    tokenBalance,
    loadingTokens,
    purchase,
    restore,
    reload,
    refreshState,
    checkCanSend,
    useToken,
  };
}
