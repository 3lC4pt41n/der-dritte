// ============================================================
// DER DRITTE – Settings Screen
// Account management: language, legal, logout, account deletion
// ============================================================

import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, ScrollView, Platform } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { type UserIdentity } from '@supabase/supabase-js';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { markIntentionalLogout } from '../lib/authSessionSignals';
import { isAuthE2eDestructiveDryRunEnabled, isAuthE2eHarnessEnabled } from '../lib/authE2e';
import { resolveLinkedAuthProviders, type LinkedAuthProvider, type LinkedAuthProviderState } from '../lib/authIdentitiesCore';
import { getAuthProviderLabel, getAuthUiText, getLocalizedAuthErrorMessage, isLinkingUnavailableError } from '../lib/authUx';
import {
  isAppleSignInAvailable,
  isGoogleSignInAvailable,
  isUserCancelledError,
  linkIdentityWithApple,
  linkIdentityWithGoogle,
} from '../lib/sso';
import { functionsBaseUrl, supabase } from '../lib/supabase';
import { track, resetAnalytics } from '../lib/analytics';
import { Sentry } from '../lib/sentry';
import AuthReauthModal, { type SensitiveReauthAction } from '../components/AuthReauthModal';
import ConfirmActionModal from '../components/ConfirmActionModal';
import MemoryConsentModal from '../components/MemoryConsentModal';
import type { RootStackParamList } from '../types';

type SettingsNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Settings'>;

const EMPTY_LINKED_METHODS: LinkedAuthProviderState = {
  email: false,
  google: false,
  apple: false,
};

const SettingsScreen = () => {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<SettingsNavigationProp>();
  const insets = useSafeAreaInsets();
  const [deleting, setDeleting] = useState(false);
  const [memoryModalVisible, setMemoryModalVisible] = useState(false);
  const [loadingMethods, setLoadingMethods] = useState(true);
  const [linkedMethods, setLinkedMethods] = useState<LinkedAuthProviderState>(EMPTY_LINKED_METHODS);
  const [primaryEmail, setPrimaryEmail] = useState<string | null>(null);
  const [linkingProvider, setLinkingProvider] = useState<Exclude<LinkedAuthProvider, 'email'> | null>(null);
  const [reauthAction, setReauthAction] = useState<SensitiveReauthAction | null>(null);
  const [reauthEmail, setReauthEmail] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<SensitiveReauthAction | null>(null);
  const showGoogleLinking = isGoogleSignInAvailable();
  const showAppleLinking = isAppleSignInAvailable();

  const loadLinkedMethods = useCallback(async () => {
    setLoadingMethods(true);

    try {
      const [
        {
          data: { user },
          error: userError,
        },
        { data: identitiesData, error: identitiesError },
      ] = await Promise.all([supabase.auth.getUser(), supabase.auth.getUserIdentities()]);

      if (userError) throw userError;
      if (identitiesError) throw identitiesError;

      const resolved = resolveLinkedAuthProviders({
        email: user?.email ?? null,
        identities: (identitiesData?.identities ?? []) as Pick<UserIdentity, 'provider'>[],
      });

      setPrimaryEmail(resolved.primaryEmail);
      setLinkedMethods(resolved.providers);
    } catch (err) {
      console.error('Linked auth methods could not be loaded:', err);
      Sentry.captureException(err, { tags: { module: 'settings', operation: 'loadLinkedAuthMethods' } });
    } finally {
      setLoadingMethods(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadLinkedMethods();
    }, [loadLinkedMethods]),
  );

  const executeSignOut = async (scope: 'global' | 'local') => {
    try {
      track('logout', { scope });
      resetAnalytics();
      markIntentionalLogout();
      await supabase.auth.signOut({ scope });
    } catch (err) {
      console.error('Logout error:', err);
      Sentry.captureException(err, { tags: { module: 'settings', operation: 'logout', scope } });
    }
  };

  const handleLogout = async () => executeSignOut('local');

  const closeReauthModal = () => {
    setReauthAction(null);
    setReauthEmail(null);
  };

  const closeConfirmModal = () => {
    setConfirmAction(null);
  };

  const requireReauthForAction = async (action: SensitiveReauthAction) => {
    try {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error) throw error;

      const email = user?.email?.trim() || null;
      if (!email) {
        Alert.alert(t('common.error'), getAuthUiText(i18n.language, 'reauthMissingEmail'));
        return;
      }

      setReauthEmail(email);
      setReauthAction(action);
    } catch (err) {
      console.error('Sensitive action reauthentication setup failed:', err);
      Sentry.captureException(err, { tags: { module: 'settings', operation: 'requireReauth', action } });
      Alert.alert(t('common.error'), getLocalizedAuthErrorMessage(err, i18n.language, t('auth.error')));
    }
  };

  const handleGlobalLogout = () => setConfirmAction('global_logout');

  const handleLinkIdentity = async (provider: 'apple' | 'google') => {
    setLinkingProvider(provider);

    try {
      if (provider === 'google') {
        await linkIdentityWithGoogle();
      } else {
        await linkIdentityWithApple();
      }

      track('auth_method_linked', { provider });

      if (Platform.OS === 'web') {
        return;
      }

      await loadLinkedMethods();
      Alert.alert(getAuthUiText(i18n.language, 'identityLinkedSuccessTitle'), getAuthUiText(i18n.language, 'identityLinkedSuccessMessage'));
    } catch (err) {
      if (!isUserCancelledError(err)) {
        console.error('Identity linking failed:', err);
        Sentry.captureException(err, {
          tags: { module: 'settings', operation: 'linkIdentity', provider },
        });
        Alert.alert(
          t('common.error'),
          isLinkingUnavailableError(err)
            ? getAuthUiText(i18n.language, 'linkingUnavailable')
            : getLocalizedAuthErrorMessage(err, i18n.language, t('auth.error')),
        );
      }
    } finally {
      setLinkingProvider(null);
    }
  };

  const handleDeleteAccount = () => setConfirmAction('delete_account');

  const handleSensitiveActionVerified = async () => {
    const action = reauthAction;
    closeReauthModal();

    if (action === 'global_logout') {
      await executeSignOut('global');
      return;
    }

    if (action === 'delete_account') {
      await executeAccountDeletion();
    }
  };

  const executeAccountDeletion = async () => {
    setDeleting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        Alert.alert(t('common.error'), t('settings.deleteNotLoggedIn'));
        setDeleting(false);
        return;
      }

      if (isAuthE2eDestructiveDryRunEnabled()) {
        track('account_deleted', { mode: 'e2e_dry_run' });
        resetAnalytics();
        markIntentionalLogout();
        await supabase.auth.signOut({ scope: 'local' });
        return;
      }

      const response = await fetch(`${functionsBaseUrl}/delete-account`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ confirm: 'DELETE' }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || `HTTP ${response.status}`);
      }

      // Account deleted — sign out locally
      track('account_deleted');
      resetAnalytics();
      markIntentionalLogout();
      await supabase.auth.signOut({ scope: 'local' });
    } catch (err) {
      console.error('Account deletion failed:', err);
      Sentry.captureException(err, { tags: { module: 'settings', operation: 'deleteAccount' } });
      Alert.alert(t('common.error'), t('settings.deleteError'));
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmSensitiveAction = () => {
    const action = confirmAction;
    closeConfirmModal();

    if (!action) {
      return;
    }

    void requireReauthForAction(action);
  };

  const renderAuthMethodRow = (provider: LinkedAuthProvider) => {
    const isConnected = linkedMethods[provider];
    const isLinkable = provider === 'google' ? showGoogleLinking : provider === 'apple' ? showAppleLinking : false;
    const isBusy = linkingProvider === provider;

    return (
      <View key={provider} style={styles.methodRow}>
        <View style={styles.methodLabelGroup}>
          <Text style={styles.methodLabel}>{getAuthProviderLabel(i18n.language, provider)}</Text>
          <Text style={styles.methodStatus}>
            {isConnected ? getAuthUiText(i18n.language, 'statusConnected') : getAuthUiText(i18n.language, 'statusNotConnected')}
          </Text>
        </View>
        {!isConnected && provider !== 'email' && isLinkable ? (
          <TouchableOpacity
            style={[styles.methodActionButton, isBusy ? styles.methodActionButtonDisabled : null]}
            onPress={() => {
              void handleLinkIdentity(provider);
            }}
            disabled={Boolean(linkingProvider)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={
              provider === 'google' ? getAuthUiText(i18n.language, 'linkGoogle') : getAuthUiText(i18n.language, 'linkApple')
            }
          >
            {isBusy ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.methodActionText}>
                {provider === 'google' ? getAuthUiText(i18n.language, 'linkGoogle') : getAuthUiText(i18n.language, 'linkApple')}
              </Text>
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={[styles.container, { paddingBottom: 32 + insets.bottom }]}
      keyboardShouldPersistTaps="handled"
    >
      {/* Language */}
      <TouchableOpacity
        testID="settings-language-button"
        style={styles.card}
        onPress={() => navigation.navigate('LanguagePicker')}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('settings.language')}
      >
        <Text style={styles.cardTitle}>{t('settings.language')}</Text>
        <Text style={styles.cardDesc}>{t('settings.languageDesc')}</Text>
      </TouchableOpacity>

      {/* Legal */}
      <TouchableOpacity
        testID="settings-legal-button"
        style={styles.card}
        onPress={() => navigation.navigate('Legal')}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('legal.title')}
      >
        <Text style={styles.cardTitle}>{t('legal.title')}</Text>
        <Text style={styles.cardDesc}>{t('settings.legalDesc')}</Text>
      </TouchableOpacity>

      {/* Memory & Privacy */}
      <TouchableOpacity
        testID="settings-memory-button"
        style={styles.card}
        onPress={() => setMemoryModalVisible(true)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('memoryConsent.title')}
      >
        <Text style={styles.cardTitle}>{t('memoryConsent.title')}</Text>
        <Text style={styles.cardDesc}>{t('memoryConsent.settingsDesc')}</Text>
      </TouchableOpacity>

      {/* Memory Insight */}
      <TouchableOpacity
        testID="settings-memory-insight-button"
        style={styles.card}
        onPress={() => navigation.navigate('MemoryInsight')}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('memoryInsight.title')}
      >
        <Text style={styles.cardTitle}>{t('memoryInsight.title')}</Text>
        <Text style={styles.cardDesc}>{t('memoryInsight.settingsDesc')}</Text>
      </TouchableOpacity>

      {isAuthE2eHarnessEnabled() ? (
        <TouchableOpacity
          testID="settings-open-reset-password-button"
          style={styles.card}
          onPress={() => navigation.navigate('PasswordReset')}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('nav.passwordReset')}
        >
          <Text style={styles.cardTitle}>{t('nav.passwordReset')}</Text>
          <Text style={styles.cardDesc}>E2E auth harness only.</Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{getAuthUiText(i18n.language, 'linkedMethodsTitle')}</Text>
        <Text style={styles.cardDesc}>{getAuthUiText(i18n.language, 'linkedMethodsDescription')}</Text>
        {primaryEmail ? (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>{getAuthUiText(i18n.language, 'primaryEmailLabel')}</Text>
            <Text style={styles.metaValue}>{primaryEmail}</Text>
          </View>
        ) : null}
        {loadingMethods ? (
          <View style={styles.loadingMethods}>
            <ActivityIndicator color="#6B8F71" />
          </View>
        ) : (
          <View style={styles.methodList}>
            {renderAuthMethodRow('email')}
            {renderAuthMethodRow('google')}
            {renderAuthMethodRow('apple')}
          </View>
        )}
      </View>

      {/* Local logout */}
      <TouchableOpacity
        testID="settings-logout-button"
        style={styles.card}
        onPress={handleLogout}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={getAuthUiText(i18n.language, 'localLogoutTitle')}
      >
        <Text style={styles.cardTitle}>{getAuthUiText(i18n.language, 'localLogoutTitle')}</Text>
        <Text style={styles.cardDesc}>{getAuthUiText(i18n.language, 'localLogoutDescription')}</Text>
      </TouchableOpacity>

      {/* Global logout */}
      <TouchableOpacity
        testID="settings-global-logout-button"
        style={styles.card}
        onPress={handleGlobalLogout}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={getAuthUiText(i18n.language, 'globalLogoutTitle')}
      >
        <Text style={styles.cardTitle}>{getAuthUiText(i18n.language, 'globalLogoutTitle')}</Text>
        <Text style={styles.cardDesc}>{getAuthUiText(i18n.language, 'globalLogoutDescription')}</Text>
      </TouchableOpacity>

      {/* Danger Zone */}
      <View style={styles.dangerSection}>
        <Text style={styles.dangerLabel}>{t('settings.dangerZone')}</Text>
        <TouchableOpacity
          testID="settings-delete-account-button"
          style={styles.deleteButton}
          onPress={handleDeleteAccount}
          disabled={deleting}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('settings.deleteAccount')}
        >
          {deleting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.deleteButtonText}>{t('settings.deleteAccount')}</Text>}
        </TouchableOpacity>
        <Text style={styles.deleteHint}>{t('settings.deleteHint')}</Text>
      </View>
      <AuthReauthModal
        visible={reauthAction !== null}
        action={reauthAction}
        email={reauthEmail}
        onClose={closeReauthModal}
        onVerified={handleSensitiveActionVerified}
      />
      <ConfirmActionModal
        visible={confirmAction !== null}
        title={
          confirmAction === 'delete_account' ? t('settings.deleteFinalTitle') : getAuthUiText(i18n.language, 'globalLogoutConfirmTitle')
        }
        description={
          confirmAction === 'delete_account' ? t('settings.deleteFinalMessage') : getAuthUiText(i18n.language, 'globalLogoutConfirmMessage')
        }
        confirmLabel={
          confirmAction === 'delete_account' ? t('settings.deleteFinalConfirm') : getAuthUiText(i18n.language, 'globalLogoutConfirmAction')
        }
        onClose={closeConfirmModal}
        onConfirm={handleConfirmSensitiveAction}
        testIDPrefix={confirmAction === 'delete_account' ? 'settings-delete-confirm' : 'settings-global-logout-confirm'}
      />
      <MemoryConsentModal visible={memoryModalVisible} onClose={() => setMemoryModalVisible(false)} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
    backgroundColor: '#FAFAF8',
  },
  container: {
    flexGrow: 1,
    backgroundColor: '#FAFAF8',
    padding: 24,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 12,
    padding: 20,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 14,
    color: '#8B8B8B',
    lineHeight: 20,
  },
  metaRow: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F0EEE9',
  },
  metaLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8B8B8B',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  metaValue: {
    fontSize: 15,
    color: '#2D2D2D',
  },
  loadingMethods: {
    paddingTop: 20,
    paddingBottom: 8,
    alignItems: 'center',
  },
  methodList: {
    marginTop: 16,
    gap: 12,
  },
  methodRow: {
    borderWidth: 1,
    borderColor: '#F0EEE9',
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  methodLabelGroup: {
    flex: 1,
    gap: 4,
  },
  methodLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2D2D2D',
  },
  methodStatus: {
    fontSize: 13,
    color: '#8B8B8B',
  },
  methodActionButton: {
    minWidth: 132,
    backgroundColor: '#6B8F71',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  methodActionButtonDisabled: {
    opacity: 0.7,
  },
  methodActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  dangerSection: {
    marginTop: 32,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#E8E5E0',
  },
  dangerLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#C85A54',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  deleteButton: {
    backgroundColor: '#C85A54',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteHint: {
    fontSize: 12,
    color: '#8B8B8B',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 16,
  },
});

export default SettingsScreen;
