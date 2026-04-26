// ============================================================
// DER DRITTE – Paywall Screen
//
// Shows subscription and token package options.
// Accessible from Home screen or when user runs out of tokens.
// ============================================================

import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Platform } from 'react-native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, minTouchSize } from '../theme';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PurchasesPackage = any;

import { usePurchases } from '../hooks/usePurchases';
import { TOKEN_PACKAGES, SUB_TOKEN_LIMITS, resolveCanonicalProductId } from '../lib/purchases';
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
  const purchaseCompletedRef = useRef(false);
  const paywallMountedAtRef = useRef(Date.now());

  // Track paywall view on mount
  React.useEffect(() => {
    track('paywall_viewed');
  }, []);

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', () => {
      if (!purchaseCompletedRef.current) {
        track('paywall_dismissed', {
          time_on_screen_ms: Date.now() - paywallMountedAtRef.current,
        });
      }
    });

    return unsubscribe;
  }, [navigation]);

  const handlePurchase = async (pkg: PurchasesPackage) => {
    setPurchasing(true);
    try {
      const result = await purchase(pkg);
      if (result.success) {
        purchaseCompletedRef.current = true;
        track('purchase_completed', { package_id: pkg.identifier });
        Alert.alert(t('paywall.successTitle'), t('paywall.successMessage'), [{ text: t('common.ok'), onPress: () => navigation.goBack() }]);
      } else if (result.error !== 'cancelled') {
        const errorCode = result.error ?? 'unknown';
        track('purchase_failed', { package_id: pkg.identifier, error_code: errorCode });
        Alert.alert(t('common.error'), errorCode);
      }
    } finally {
      setPurchasing(false);
    }
  };

  const handlePackagePress = (pkg: PurchasesPackage) => {
    track('package_selected', {
      package_id: pkg.identifier,
      product_id: pkg.product.identifier,
    });
    void handlePurchase(pkg);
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
      const canonicalId = resolveCanonicalProductId(pkg.product.identifier);
      if (TOKEN_PACKAGES[canonicalId]) {
        tokenPackages.push(pkg);
      } else if (SUB_TOKEN_LIMITS[canonicalId] !== undefined) {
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

  if (Platform.OS === 'web') {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text testID="paywall-title" style={styles.headerTitle}>
            {t('paywall.title')}
          </Text>
          <Text style={styles.headerSubtitle}>{t('paywall.subtitle')}</Text>
        </View>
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
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>{t('paywall.webNotAvailableTitle', { defaultValue: 'Käufe über die App' })}</Text>
          <Text style={styles.stateText}>
            {t('paywall.webNotAvailableMessage', {
              defaultValue:
                'Abos und Nachrichtenpakete kannst du in der iOS- oder Android-App kaufen. Dein Guthaben ist auf allen Plattformen verfügbar.',
            })}
          </Text>
        </View>
      </ScrollView>
    );
  }

  if (loadingOfferings) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.brand} />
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
              <ActivityIndicator size="small" color={colors.surface} />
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
              <ActivityIndicator size="small" color={colors.surface} />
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
              const canonicalId = resolveCanonicalProductId(pkg.product.identifier);
              const tokenLimit = SUB_TOKEN_LIMITS[canonicalId];
              const isActive = activeSubId ? resolveCanonicalProductId(activeSubId) === canonicalId : false;
              const isPopular = canonicalId === 'sub_basis';

              return (
                <TouchableOpacity
                  key={pkg.identifier}
                  style={[styles.packageCard, isPopular && styles.popularCard, isActive && styles.activeCard]}
                  onPress={() => handlePackagePress(pkg)}
                  disabled={purchasing || isActive}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={pkg.product.title || canonicalId}
                >
                  {isPopular && (
                    <View style={styles.popularBadge}>
                      <Text style={styles.popularText}>{t('paywall.popular')}</Text>
                    </View>
                  )}
                  <View style={styles.packageInfo}>
                    <Text style={styles.packageTitle}>{pkg.product.title || canonicalId}</Text>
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
                const canonicalId = resolveCanonicalProductId(pkg.product.identifier);
                const tokenCount = TOKEN_PACKAGES[canonicalId] || 0;

                const sizeLabel = tokenCount <= 50 ? 'S' : tokenCount <= 150 ? 'M' : 'L';
                return (
                  <TouchableOpacity
                    key={pkg.identifier}
                    style={styles.tokenCard}
                    onPress={() => handlePackagePress(pkg)}
                    disabled={purchasing}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={`${tokenCount} ${t('paywall.messages')}`}
                  >
                    <View style={styles.tokenIcon}>
                      <Text style={styles.tokenIconText}>{sizeLabel}</Text>
                    </View>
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
          <ActivityIndicator size="small" color={colors.textSecondary} />
        ) : (
          <Text style={styles.restoreText}>{t('paywall.restorePurchases')}</Text>
        )}
      </TouchableOpacity>

      {/* Loading overlay */}
      {purchasing && (
        <View style={styles.purchasingOverlay}>
          <ActivityIndicator size="large" color={colors.brand} />
          <Text style={styles.purchasingText}>{t('paywall.processing')}</Text>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: 40 },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  statusCard: {
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 16,
    backgroundColor: colors.successLight,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.successBorder,
  },
  statusTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.success,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  statusText: {
    fontSize: 15,
    color: colors.success,
    fontWeight: '500',
  },
  tokenCount: {
    fontSize: 14,
    color: colors.success,
    marginTop: 4,
  },
  stateCard: {
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 16,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  stateText: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: 14,
  },
  retryButton: {
    backgroundColor: colors.brand,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    minHeight: minTouchSize,
    justifyContent: 'center',
  },
  retryButtonDisabled: {
    opacity: 0.7,
  },
  retryButtonText: {
    color: colors.surface,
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
    color: colors.textPrimary,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 16,
  },
  packageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    marginBottom: 10,
  },
  popularCard: {
    borderColor: colors.brand,
    borderWidth: 2,
  },
  activeCard: {
    backgroundColor: colors.bg,
    borderColor: colors.brand,
  },
  popularBadge: {
    position: 'absolute',
    top: -10,
    right: 16,
    backgroundColor: colors.brand,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  popularText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.surface,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  packageInfo: { flex: 1 },
  packageTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  packageDescription: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  priceContainer: { alignItems: 'flex-end' },
  priceText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  pricePeriod: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  activeLabel: {
    position: 'absolute',
    top: 8,
    right: 12,
    fontSize: 10,
    fontWeight: '600',
    color: colors.brand,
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
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  tokenIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.brand,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  tokenIconText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.surface,
  },
  tokenAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  tokenLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  tokenPrice: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.brand,
  },
  restoreButton: {
    alignItems: 'center',
    paddingVertical: 16,
    marginHorizontal: 24,
    minHeight: minTouchSize,
    justifyContent: 'center',
  },
  restoreText: {
    fontSize: 13,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  purchasingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: `rgba(${parseInt(colors.bg.slice(1, 3), 16)}, ${parseInt(colors.bg.slice(3, 5), 16)}, ${parseInt(colors.bg.slice(5, 7), 16)}, 0.9)`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  purchasingText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 12,
  },
});

export default PaywallScreen;
