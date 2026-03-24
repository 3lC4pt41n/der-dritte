// ============================================================
// DER DRITTE – Settings Screen
// Account management: language, legal, logout, account deletion
// ============================================================

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { track, resetAnalytics } from '../lib/analytics';
import { Sentry } from '../lib/sentry';
import MemoryConsentModal from '../components/MemoryConsentModal';
import type { RootStackParamList } from '../types';

type SettingsNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Settings'>;

const SettingsScreen = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<SettingsNavigationProp>();
  const [deleting, setDeleting] = useState(false);
  const [memoryModalVisible, setMemoryModalVisible] = useState(false);

  const handleLogout = async () => {
    try {
      track('logout');
      resetAnalytics();
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(t('settings.deleteTitle'), t('settings.deleteMessage'), [
      { text: t('settings.deleteCancel'), style: 'cancel' },
      {
        text: t('settings.deleteConfirm'),
        style: 'destructive',
        onPress: () => confirmDeletion(),
      },
    ]);
  };

  const confirmDeletion = () => {
    // Second confirmation — this is irreversible
    Alert.alert(t('settings.deleteFinalTitle'), t('settings.deleteFinalMessage'), [
      { text: t('settings.deleteCancel'), style: 'cancel' },
      {
        text: t('settings.deleteFinalConfirm'),
        style: 'destructive',
        onPress: () => executeAccountDeletion(),
      },
    ]);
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

      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
      const response = await fetch(`${supabaseUrl}/functions/v1/delete-account`, {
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
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Account deletion failed:', err);
      Sentry.captureException(err, { tags: { module: 'settings', operation: 'deleteAccount' } });
      Alert.alert(t('common.error'), t('settings.deleteError'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={styles.container}>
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

      {/* Logout */}
      <TouchableOpacity
        testID="settings-logout-button"
        style={styles.card}
        onPress={handleLogout}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('common.logout')}
      >
        <Text style={styles.cardTitle}>{t('common.logout')}</Text>
        <Text style={styles.cardDesc}>{t('settings.logoutDesc')}</Text>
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
      <MemoryConsentModal visible={memoryModalVisible} onClose={() => setMemoryModalVisible(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
