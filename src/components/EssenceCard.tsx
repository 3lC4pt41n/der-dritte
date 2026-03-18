import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, typo, radii } from '../theme';

interface EssenceCardProps {
  kind: string;
  content: string;
  version: number;
}

const ESSENCE_KIND_KEYS: Record<string, string> = {
  needs: 'essence.needs',
  summary: 'essence.summary',
  hot_topics: 'essence.hotTopics',
  agreements: 'essence.agreements',
  bridge: 'essence.bridge',
  post_conflict_summary: 'essence.postConflictSummary',
};

const EssenceCard: React.FC<EssenceCardProps> = ({ kind, content, version }) => {
  const { t } = useTranslation();
  const kindLabel = ESSENCE_KIND_KEYS[kind] ? t(ESSENCE_KIND_KEYS[kind]) : kind;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.kindLabel}>{kindLabel}</Text>
        <Text style={styles.version}>{t('common.version', { number: version })}</Text>
      </View>
      <Text style={styles.content}>{content}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginVertical: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  kindLabel: {
    ...typo.overline,
    color: colors.brand,
  },
  version: {
    ...typo.caption,
    color: colors.textTertiary,
  },
  content: {
    ...typo.small,
    color: colors.textPrimary,
  },
});

export default EssenceCard;
