import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, radii, shadows, minTouchSize } from '../theme';

interface Props {
  referralMessage: string;
  onBackToOverview: () => void;
}

const COUNSELING_URL = 'https://online-beratung.de';

const ReferralScreen: React.FC<Props> = ({ referralMessage, onBackToOverview }) => {
  const { t } = useTranslation();

  const handleFindCounselor = () => {
    void Linking.openURL(COUNSELING_URL);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>{t('referral.screenTitle')}</Text>
        <Text style={styles.body}>{t('referral.screenBody')}</Text>

        <View style={styles.messageCard}>
          <Text style={styles.messageSender}>{t('common.derDritte')}</Text>
          <Text style={styles.messageText}>{referralMessage}</Text>
        </View>

        <View style={styles.divider} />

        <Text style={styles.statusText}>{t('referral.sessionStatus')}</Text>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={onBackToOverview}
          accessibilityRole="button"
          accessibilityLabel={t('referral.backToOverview')}
        >
          <Text style={styles.primaryButtonText}>{t('referral.backToOverview')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleFindCounselor}
          accessibilityRole="button"
          accessibilityLabel={t('referral.findCounselor')}
        >
          <Text style={styles.secondaryButtonText}>{t('referral.findCounselor')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

export default ReferralScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: spacing.xl, paddingTop: spacing['3xl'], gap: spacing.xl, alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '600', color: colors.textPrimary, textAlign: 'center' },
  body: { fontSize: 16, color: colors.textSecondary, textAlign: 'center', lineHeight: 22 },
  messageCard: {
    backgroundColor: colors.mediatorBubble,
    borderRadius: radii.md,
    padding: spacing.lg,
    width: '100%',
    gap: spacing.sm,
    ...shadows.sm,
  },
  messageSender: { fontSize: 12, fontWeight: '600', color: colors.textTertiary, fontStyle: 'italic' },
  messageText: { fontSize: 16, color: colors.textPrimary, lineHeight: 22, fontStyle: 'italic' },
  divider: { height: 1, backgroundColor: colors.divider, width: '100%' },
  statusText: { fontSize: 14, fontWeight: '500', color: colors.textTertiary },
  primaryButton: {
    backgroundColor: colors.brand,
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing['3xl'],
    alignItems: 'center',
    minHeight: minTouchSize,
    width: '100%',
  },
  primaryButtonText: { color: colors.textInverse, fontSize: 16, fontWeight: '600' },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.brand,
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing['3xl'],
    alignItems: 'center',
    minHeight: minTouchSize,
    width: '100%',
    backgroundColor: colors.surface,
  },
  secondaryButtonText: { color: colors.brand, fontSize: 16, fontWeight: '600' },
});
