import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getCurrentLanguage } from '../i18n';

const LEGAL_BASE_URL = process.env.EXPO_PUBLIC_LEGAL_BASE_URL ?? 'https://3lc4pt41n.github.io/der_dritte/legal';

const LegalScreen = () => {
  const { t } = useTranslation();

  const openLegalPage = (path: string) => {
    const lang = getCurrentLanguage();
    void Linking.openURL(`${LEGAL_BASE_URL}/${path}?lang=${lang}`);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>{t('legal.title')}</Text>

      <TouchableOpacity
        testID="legal-privacy-button"
        style={styles.linkCard}
        onPress={() => openLegalPage('privacy.html')}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('legal.privacy')}
      >
        <Text style={styles.linkTitle}>{t('legal.privacy')}</Text>
        <Text style={styles.linkDesc}>{t('legal.privacyDesc')}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        testID="legal-terms-button"
        style={styles.linkCard}
        onPress={() => openLegalPage('terms.html')}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('legal.terms')}
      >
        <Text style={styles.linkTitle}>{t('legal.terms')}</Text>
        <Text style={styles.linkDesc}>{t('legal.termsDesc')}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        testID="legal-impressum-button"
        style={styles.linkCard}
        onPress={() => openLegalPage('impressum.html')}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('legal.impressum')}
      >
        <Text style={styles.linkTitle}>{t('legal.impressum')}</Text>
        <Text style={styles.linkDesc}>{t('legal.impressumDesc')}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAF8',
    padding: 24,
  },
  heading: {
    fontSize: 22,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 24,
  },
  linkCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 12,
    padding: 20,
    marginBottom: 12,
  },
  linkTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 4,
  },
  linkDesc: {
    fontSize: 14,
    color: '#8B8B8B',
    lineHeight: 20,
  },
});

export default LegalScreen;
