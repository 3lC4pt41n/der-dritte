import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getDateLocale } from '../i18n';
import { colors, spacing, radii, minTouchSize } from '../theme';

interface Props {
  pausedSince: string | null;
  onResume: () => void;
  loading?: boolean;
}

const PauseScreen: React.FC<Props> = ({ pausedSince, onResume, loading }) => {
  const { t } = useTranslation();

  const formatTime = (iso: string | null): string => {
    if (!iso) return '';
    const date = new Date(iso);
    return date.toLocaleTimeString(getDateLocale(), { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>{t('async.pauseScreenTitle')}</Text>
        <Text style={styles.body}>{t('async.pauseScreenBody')}</Text>
        {pausedSince && <Text style={styles.since}>{t('async.pausedSince', { time: formatTime(pausedSince) })}</Text>}
        <TouchableOpacity
          style={[styles.resumeButton, loading && styles.buttonDisabled]}
          onPress={onResume}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={t('async.resumeButton')}
        >
          <Text style={styles.resumeButtonText}>{loading ? t('common.loading') : t('async.resumeButton')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default PauseScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  content: { alignItems: 'center', gap: spacing.lg, maxWidth: 320 },
  title: { fontSize: 28, fontWeight: '600', color: colors.textPrimary },
  body: { fontSize: 16, color: colors.textSecondary, textAlign: 'center', lineHeight: 22 },
  since: { fontSize: 14, color: colors.textTertiary, fontWeight: '500' },
  resumeButton: {
    backgroundColor: colors.brand,
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing['3xl'],
    alignItems: 'center',
    minHeight: minTouchSize,
    marginTop: spacing.md,
  },
  resumeButtonText: { color: colors.textInverse, fontSize: 16, fontWeight: '600' },
  buttonDisabled: { opacity: 0.6 },
});
