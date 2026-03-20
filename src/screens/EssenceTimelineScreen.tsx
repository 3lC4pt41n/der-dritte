import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity, type ListRenderItem } from 'react-native';
import { type RouteProp, useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, radii, minTouchSize } from '../theme';
import { type RootStackParamList, type Essence, type EssenceCard } from '../types';
import { getEssences, getEssenceCards, subscribeToEssences, subscribeToEssenceCards } from '../lib/db/essences';
import EssenceCardComponent from '../components/EssenceCard';
import GfkEssenceCard from '../components/GfkEssenceCard';
import { getDateLocale } from '../i18n';

type EssenceTimelineScreenRouteProp = RouteProp<RootStackParamList, 'EssenceTimeline'>;

interface Props {
  route: EssenceTimelineScreenRouteProp;
}

// Unified timeline item: either a legacy essence or a GFK card
type TimelineItem = { type: 'legacy'; data: Essence; timestamp: number } | { type: 'gfk'; data: EssenceCard; timestamp: number };

export default function EssenceTimelineScreen({ route }: Props) {
  const { t } = useTranslation();
  const { room_id } = route.params;
  const [essences, setEssences] = useState<Essence[]>([]);
  const [essenceCards, setEssenceCards] = useState<EssenceCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(false);
      const [legacyData, gfkData] = await Promise.all([getEssences(room_id), getEssenceCards(room_id)]);
      setEssences(legacyData);
      setEssenceCards(gfkData);
    } catch (error) {
      console.error('Essence timeline load failed:', error);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [room_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  // Realtime subscriptions
  useEffect(() => {
    const unsubLegacy = subscribeToEssences(room_id, (next) => {
      setEssences((prev) => {
        if (prev.some((item) => item.id === next.id)) return prev;
        return [next, ...prev];
      });
    });
    const unsubGfk = subscribeToEssenceCards(room_id, (next) => {
      setEssenceCards((prev) => {
        if (prev.some((item) => item.id === next.id)) return prev;
        return [next, ...prev];
      });
    });
    return () => {
      unsubLegacy();
      unsubGfk();
    };
  }, [room_id]);

  // Merge and sort by timestamp descending
  const timelineItems = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [];

    for (const essence of essences) {
      items.push({ type: 'legacy', data: essence, timestamp: new Date(essence.created_at).getTime() });
    }
    for (const card of essenceCards) {
      items.push({ type: 'gfk', data: card, timestamp: new Date(card.created_at).getTime() });
    }

    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [essences, essenceCards]);

  const renderItem: ListRenderItem<TimelineItem> = ({ item }) => {
    const dateStr = new Date(item.timestamp).toLocaleString(getDateLocale());

    if (item.type === 'gfk') {
      const phaseLabel =
        item.data.trigger_phase === 'after_shared'
          ? t('essence.phaseShared')
          : item.data.trigger_phase === 'manual'
            ? t('essence.phaseManual')
            : t('essence.phasePrivate');

      return (
        <View style={styles.timelineEntry}>
          <Text style={styles.timestamp}>{dateStr}</Text>
          <View style={styles.phaseTag}>
            <Text style={styles.phaseTagText}>{phaseLabel}</Text>
          </View>
          <GfkEssenceCard card={item.data} />
        </View>
      );
    }

    return (
      <View style={styles.timelineEntry}>
        <Text style={styles.timestamp}>{dateStr}</Text>
        <View style={styles.legacyTag}>
          <Text style={styles.legacyTagText}>
            {item.data.user_id ? t('roomOverview.essencePersonal') : t('roomOverview.essenceShared')}
          </Text>
        </View>
        <EssenceCardComponent kind={item.data.kind} content={item.data.content} version={item.data.version} />
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{t('common.error')}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadData}>
          <Text style={styles.retryButtonText}>{t('errorBoundary.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (timelineItems.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>{t('roomOverview.noEssences')}</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={timelineItems}
      renderItem={renderItem}
      keyExtractor={(item) => `${item.type}-${item.type === 'gfk' ? item.data.id : item.data.id}`}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 16 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg, gap: 16 },
  emptyText: { fontSize: 16, color: colors.textTertiary },
  errorText: { fontSize: 16, color: colors.error, marginBottom: 12 },
  retryButton: {
    backgroundColor: colors.brand,
    borderRadius: radii.sm,
    paddingHorizontal: 20,
    paddingVertical: 10,
    minHeight: minTouchSize,
  },
  retryButtonText: { color: colors.textInverse, fontSize: 14, fontWeight: '600' },
  timelineEntry: { gap: 6 },
  timestamp: { fontSize: 11, color: colors.textTertiary, fontWeight: '500' },
  phaseTag: {
    backgroundColor: colors.successLight,
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  phaseTagText: { fontSize: 10, color: colors.success, fontWeight: '600', textTransform: 'uppercase' },
  legacyTag: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  legacyTagText: { fontSize: 10, color: colors.textSecondary, fontWeight: '600', textTransform: 'uppercase' },
});
