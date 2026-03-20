import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, type SupportedLanguage, storeLanguage } from '../i18n';
import { syncProfileLanguage } from '../lib/supabase';

interface Props {
  onLanguageSelected: () => void;
}

const LanguagePickerScreen: React.FC<Props> = ({ onLanguageSelected }) => {
  const { i18n, t } = useTranslation();

  const handleSelectLanguage = async (lang: SupportedLanguage) => {
    await i18n.changeLanguage(lang);
    await storeLanguage(lang);
    await syncProfileLanguage(lang);
    onLanguageSelected();
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('common.derDritte')}</Text>
          <Text style={styles.subtitle}>{t('languagePicker.title')}</Text>
          <Text style={styles.subtitleSmall}>{t('languagePicker.subtitle')}</Text>
        </View>

        <View style={styles.languageList}>
          {(Object.entries(SUPPORTED_LANGUAGES) as [SupportedLanguage, { label: string; flag: string }][]).map(
            ([code, { label, flag }]) => (
              <TouchableOpacity
                key={code}
                testID={`language-option-${code}`}
                style={styles.languageButton}
                onPress={() => handleSelectLanguage(code)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={label}
              >
                <Text style={styles.flag}>{flag}</Text>
                <Text style={styles.languageLabel}>{label}</Text>
              </TouchableOpacity>
            ),
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAF8',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    fontSize: 36,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 16,
    color: '#8B8B8B',
    marginBottom: 4,
  },
  subtitleSmall: {
    fontSize: 14,
    color: '#B8B5B0',
  },
  languageList: {
    gap: 12,
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 16,
  },
  flag: {
    fontSize: 28,
  },
  languageLabel: {
    fontSize: 18,
    fontWeight: '500',
    color: '#2D2D2D',
  },
});

export default LanguagePickerScreen;
