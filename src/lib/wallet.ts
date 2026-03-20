export interface CreditWallet {
  subscriptionBalance: number;
  purchasedBalance: number;
  hasUnlimitedAccess?: boolean;
}

export interface CreditConsumptionResult {
  nextWallet: CreditWallet;
  source: 'subscription' | 'purchased';
}

export function computeTotalBalance(wallet: CreditWallet): number {
  return wallet.subscriptionBalance + wallet.purchasedBalance;
}

export function applySubscriptionRefill(wallet: CreditWallet, amount: number): CreditWallet {
  return {
    ...wallet,
    subscriptionBalance: amount,
  };
}

export function consumeWalletCredit(wallet: CreditWallet): CreditConsumptionResult | null {
  if (wallet.subscriptionBalance > 0) {
    return {
      nextWallet: {
        ...wallet,
        subscriptionBalance: wallet.subscriptionBalance - 1,
      },
      source: 'subscription',
    };
  }

  if (wallet.purchasedBalance > 0) {
    return {
      nextWallet: {
        ...wallet,
        purchasedBalance: wallet.purchasedBalance - 1,
      },
      source: 'purchased',
    };
  }

  return null;
}
