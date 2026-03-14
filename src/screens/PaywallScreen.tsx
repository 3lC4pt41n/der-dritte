// ============================================================
// DER DRITTE – Paywall Screen
//
// Shows subscription and token package options.
// Accessible from Home screen or when user runs out of tokens.
// ============================================================

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { type PurchasesPackage } from 'react-native-purchases';

import { usePurchases } from '../hooks/usePurchases';
import { TOKEN_PACKAGES, SUB_TOKEN_LIMITS } from '../lib/purchases';
import { track } from '../lib/analytics';
import type { RootStackParamList } from '../types';

type PaywallNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Paywall'>;

const PaywallScreen = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<PaywallNavigationProp>();
  const { offering, loadingOfferings, offeringError, isSubscribed, activeSubId, isUnlimited, tokenBalance, purchase, restore, reload } =
    usePurchases();

  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [retrying, setRetrying] = useState(false);

  // Track paywall view on mount
  React.useEffect(() => {
    track('paywall_viewed');
  }, []);

  const handlePurchase = async (pkg: PurchasesPackage) => {
    setPurchasing(true);
    try {
      const result = await purchase(pkg);
      if (result.success) {
        track('purchase_completed', { package_id: pkg.identifier });
        Alert.alert(t('paywall.successTitle'), t('paywall.successMessage'), [{ text: 'OK', onPress: () => navigation.goBack() }]);
      } else if (result.error && result.error !== 'cancelled') {
        Alert.alert(t('common.error'), result.error);
      }
    } finally {
      setPurchasing(false);
    }
  };

  const handleRestore = async () => {
    setRestoring(true);
    try {
      const success = await restore();
      if (success) {
        Alert.alert(t('paywall.restoreSuccess'));
      } else {
        Alert.alert(t('paywall.restoreEmpty'));
      }
    } finally {
      setRestoring(false);
    }
  };

  const handleRetryLoad = async () => {
    setRetrying(true);
    try {
      await reload();
    } finally {
      setRetrying(false);
    }
  };

  // Separate packages into subscriptions and token packages
  const subscriptionPackages: PurchasesPackage[] = [];
  const tokenPackages: PurchasesPackage[] = [];

  if (offering?.availablePackages) {
    for (const pkg of offering.availablePackages) {
      const productId = pkg.product.identifier;
      if (TOKEN_PACKAGES[productId]) {
        tokenPackages.push(pkg);
      } else if (SUB_TOKEN_LIMITS[productId] !== undefined) {
        subscriptionPackages.push(pkg);
      }
    }
  }

  // Sort token packages by price (ascending)
  tokenPackages.sort((a, b) => a.product.price - b.product.price);
  // Sort subs by price
  subscriptionPackages.sort((a, b) => a.product.price - b.product.price);

  const hasPurchasablePackages = subscriptionPackages.length > 0 || tokenPackages.length > 0;
  const showCatalogError = Boolean(offeringError);
  const showCatalogEmpty = !showCatalogError && !hasPurchasablePackages;

  if (loadingOfferings) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6B8F71" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <Text testID="paywall-title" style={styles.headerTitle}>
          {t('paywall.title')}
        </Text>
        <Text style={styles.headerSubtitle}>{t('paywall.subtitle')}</Text>
      </View>

      {/* Current Status */}
      {(isSubscribed || tokenBalance > 0) && (
        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>{t('paywall.currentPlan')}</Text>
          {isSubscribed && (
            <Text style={styles.statusText}>
              {isUnlimited ? t('paywall.unlimited') : t('paywall.subscriptionActive', { plan: activeSubId })}
            </Text>
          )}
          {!isUnlimited && <Text style={styles.tokenCount}>{t('paywall.tokensRemaining', { count: tokenBalance })}</Text>}
        </View>
      )}

      {showCatalogError ? (
        <View testID="paywall-state-error" style={styles.stateCard}>
          <Text style={styles.stateTitle}>{t('paywall.loadErrorTitle')}</Text>
          <Text style={styles.stateText}>{t('paywall.loadErrorMessage')}</Text>
          <TouchableOpacity
            testID="paywall-retry-button"
            style={[styles.retryButton, retrying && styles.retryButtonDisabled]}
            onPress={handleRetryLoad}
            disabled={retrying}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t('paywall.retryLoad')}
          >
            {retrying ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.retryButtonText}>{t('paywall.retryLoad')}</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : showCatalogEmpty ? (
        <View testID="paywall-state-empty" style={styles.stateCard}>
          <Text style={styles.stateTitle}>{t('paywall.noPackagesTitle')}</Text>
          <Text style={styles.stateText}>{t('paywall.noPackagesMessage')}</Text>
          <TouchableOpacity
            testID="paywall-retry-button"
            style={[styles.retryButton, retrying && styles.retryButtonDisabled]}
            onPress={handleRetryLoad}
            disabled={retrying}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t('paywall.retryLoad')}
          >
            {retrying ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.retryButtonText}>{t('paywall.retryLoad')}</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* Subscriptions Section */}
          <View testID="paywall-subscriptions-section" style={styles.section}>
            <Text style={styles.sectionTitle}>{t('paywall.subscriptions')}</Text>
            <Text style={styles.sectionSubtitle}>{t('paywall.subscriptionsHint')}</Text>
            {subscriptionPackages.map((pkg) => {
              const productId = pkg.product.identifier;
              const tokenLimit = SUB_TOKEN_LIMITS[productId];
              const isActive = activeSubId === productId;
              const isPopular = productId === 'sub_plus';

              return (
                <TouchableOpacity
                  key={pkg.identifier}
                  style={[styles.packageCard, isPopular && styles.popularCard, isActive && styles.activeCard]}
                  onPress={() => handlePurchase(pkg)}
                  disabled={purchasing || isActive}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={pkg.product.title || productId}
                >
                  {isPopular && (
                    <View style={styles.popularBadge}>
                      <Text style={styles.popularText}>{t('paywall.popular')}</Text>
                    </View>
                  )}
                  <View style={styles.packageInfo}>
                    <Text style={styles.packageTitle}>{pkg.product.title || productId}</Text>
                    <Text style={styles.packageDescription}>
                      {tokenLimit === -1 ? t('paywall.unlimitedMessages') : t('paywall.messagesPerMonth', { count: tokenLimit })}
                    </Text>
                  </View>
                  <View style={styles.priceContainer}>
                    <Text style={styles.priceText}>{pkg.product.priceString}</Text>
                    <Text style={styles.pricePeriod}>{t('paywall.perMonth')}</Text>
                  </View>
                  {isActive && <Text style={styles.activeLabel}>{t('paywall.active')}</Text>}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Token Packages Section */}
          <View testID="paywall-token-packages-section" style={styles.section}>
            <Text style={styles.sectionTitle}>{t('paywall.tokenPackages')}</Text>
            <Text style={styles.sectionSubtitle}>{t('paywall.tokenPackagesHint')}</Text>
            <View style={styles.tokenRow}>
              {tokenPackages.map((pkg) => {
                const productId = pkg.product.identifier;
                const tokenCount = TOKEN_PACKAGES[productId] || 0;

                return (
                  <TouchableOpacity
                    key={pkg.identifier}
                    style={styles.tokenCard}
                    onPress={() => handlePurchase(pkg)}
                    disabled={purchasing}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={`${tokenCount} ${t('paywall.messages')}`}
                  >
                    <Text style={styles.tokenEmoji}>{tokenCount <= 50 ? '💬' : tokenCount <= 150 ? '💬💬' : '💬💬💬'}</Text>
                    <Text style={styles.tokenAmount}>{tokenCount}</Text>
                    <Text style={styles.tokenLabel}>{t('paywall.messages')}</Text>
                    <Text style={styles.tokenPrice}>{pkg.product.priceString}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </>
      )}

      {/* Restore */}
      <TouchableOpacity
        testID="paywall-restore-button"
        style={styles.restoreButton}
        onPress={handleRestore}
        disabled={restoring}
        accessibilityRole="button"
        accessibilityLabel={t('paywall.restorePurchases')}
      >
        {restoring ? (
          <ActivityIndicator size="small" color="#8B8B8B" />
        ) : (
          <Text style={styles.restoreText}>{t('paywall.restorePurchases')}</Text>
        )}
      </TouchableOpacity>

      {/* Loading overlay */}
      {purchasing && (
        <View style={styles.purchasingOverlay}>
          <ActivityIndicator size="large" color="#6B8F71" />
          <Text style={styles.purchasingText}>{t('paywall.processing')}</Text>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF8' },
  content: { paddingBottom: 40 },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAF8',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#2D2D2D',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 15,
    color: '#6B6B6B',
    lineHeight: 22,
  },
  statusCard: {
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 16,
    backgroundColor: '#EBF3EC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C7DEC9',
  },
  statusTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4A7A50',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  statusText: {
    fontSize: 15,
    color: '#2D5E33',
    fontWeight: '500',
  },
  tokenCount: {
    fontSize: 14,
    color: '#4A7A50',
    marginTop: 4,
  },
  stateCard: {
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8E5E0',
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 6,
  },
  stateText: {
    fontSize: 14,
    color: '#6B6B6B',
    lineHeight: 20,
    marginBottom: 14,
  },
  retryButton: {
    backgroundColor: '#6B8F71',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  retryButtonDisabled: {
    opacity: 0.7,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#8B8B8B',
    marginBottom: 16,
  },
  packageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 12,
    marginBottom: 10,
  },
  popularCard: {
    borderColor: '#6B8F71',
    borderWidth: 2,
  },
  activeCard: {
    backgroundColor: '#F0F7F1',
    borderColor: '#6B8F71',
  },
  popularBadge: {
    position: 'absolute',
    top: -10,
    right: 16,
    backgroundColor: '#6B8F71',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  popularText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  packageInfo: { flex: 1 },
  packageTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 2,
  },
  packageDescription: {
    fontSize: 13,
    color: '#6B6B6B',
  },
  priceContainer: { alignItems: 'flex-end' },
  priceText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2D2D2D',
  },
  pricePeriod: {
    fontSize: 11,
    color: '#8B8B8B',
  },
  activeLabel: {
    position: 'absolute',
    top: 8,
    right: 12,
    fontSize: 10,
    fontWeight: '600',
    color: '#6B8F71',
    textTransform: 'uppercase',
  },
  tokenRow: {
    flexDirection: 'row',
    gap: 10,
  },
  tokenCard: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 12,
  },
  tokenEmoji: {
    fontSize: 20,
    marginBottom: 8,
  },
  tokenAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2D2D2D',
  },
  tokenLabel: {
    fontSize: 12,
    color: '#8B8B8B',
    marginBottom: 8,
  },
  tokenPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B8F71',
  },
  restoreButton: {
    alignItems: 'center',
    paddingVertical: 16,
    marginHorizontal: 24,
  },
  restoreText: {
    fontSize: 13,
    color: '#8B8B8B',
    textDecorationLine: 'underline',
  },
  purchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(250, 250, 248, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  purchasingText: {
    fontSize: 14,
    color: '#6B6B6B',
    marginTop: 12,
  },
});

export default PaywallScreen;
