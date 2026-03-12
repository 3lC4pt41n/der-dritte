import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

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
    backgroundColor: '#F0EDE8',
    borderRadius: 8,
    padding: 12,
    marginVertical: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  kindLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B8F71',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  version: {
    fontSize: 11,
    color: '#999',
  },
  content: {
    fontSize: 14,
    color: '#2D2D2D',
    lineHeight: 20,
  },
});

export default EssenceCard;
