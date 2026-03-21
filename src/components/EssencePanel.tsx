// ============================================================
// DER DRITTE – Essence Panel
// ============================================================
// Displays essences inside a room screen (tab content).
// Shows GFK cards and legacy essences filtered by scope:
//  - 'shared': only shared essences (user_id is null)
//  - 'private': personal essences first, then shared below
//  - 'all': everything (fallback)

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, typo, radii } from '../theme';
import EssenceCard from './EssenceCard';
import GfkEssenceCard from './GfkEssenceCard';
import { getEssences, getEssenceCards, subscribeToEssences, subscribeToEssenceCards } from '../lib/db/essences';
import { requestManualEssence } from '../services/mediation';
import { getCurrentLanguage } from '../i18n';
import type { Essence, EssenceCard as EssenceCardType } from '../types';

type EssencePanelScope = 'shared' | 'private' | 'all';

interface EssencePanelProps {
  roomId: string;
  threadId: string;
  scope: EssencePanelScope;
  currentUserId?: string;
  isReadOnly?: boolean;
}

export default function EssencePanel({ roomId, threadId, scope, currentUserId, isReadOnly }: EssencePanelProps) {
  const { t } = useTranslation();
  const [essences, setEssences] = useState<Essence[]>([]);
  const [gfkCards, setGfkCards] = useState<EssenceCardType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [manualLoading, setManualLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [loadedEssences, loadedCards] = await Promise.all([
        getEssences(roomId),
        getEssenceCards(roomId),
      ]);
      setEssences(loadedEssences);
      setGfkCards(loadedCards);
    } catch (err) {
      setError(err);
      console.error('EssencePanel: Failed to load essences', err);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    void loadData();

    const unsubEssences = subscribeToEssences(roomId, (newEssence) => {
      setEssences((prev) => {
        if (prev.some((e) => e.id === newEssence.id)) return prev;
        return [newEssence, ...prev];
      });
    });

    const unsubCards = subscribeToEssenceCards(roomId, (newCard) => {
      setGfkCards((prev) => {
        if (prev.some((c) => c.id === newCard.id)) return prev;
        return [newCard, ...prev];
      });
    });

    return () => {
      unsubEssences();
      unsubCards();
    };
  }, [roomId, loadData]);

  // Deduplicate legacy essences: keep newest version per kind + scope
  const latestEssences = useMemo(() => {
    const seen = new Map<string, Essence>();
    const sorted = [...essences].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    for (const e of sorted) {
      const key = `${e.kind}:${e.user_id ?? 'shared'}`;
      if (!seen.has(key)) {
        seen.set(key, e);
      }
    }
    return Array.from(seen.values());
  }, [essences]);

  // Filter by scope
  const filteredEssences = useMemo(() => {
    if (scope === 'shared') {
      return latestEssences.filter((e) => e.user_id === null);
    }
    if (scope === 'private' && currentUserId) {
      // Personal first, then shared
      const personal = latestEssences.filter((e) => e.user_id === currentUserId);
      const shared = latestEssences.filter((e) => e.user_id === null);
      return [...personal, ...shared];
    }
    return latestEssences;
  }, [latestEssences, scope, currentUserId]);

  const filteredCards = useMemo(() => {
    if (scope === 'shared') {
      return gfkCards.filter((c) => c.trigger_phase === 'after_shared' || c.trigger_phase === 'manual');
    }
    // For private and all: show everything
    return gfkCards;
  }, [gfkCards, scope]);

  const personalEssences = useMemo(
    () => (currentUserId ? filteredEssences.filter((e) => e.user_id === currentUserId) : []),
    [filteredEssences, currentUserId],
  );
  const sharedEssences = useMemo(
    () => filteredEssences.filter((e) => e.user_id === null),
    [filteredEssences],
  );

  const handleRequestManualEssence = async () => {
    setManualLoading(true);
    try {
      await requestManualEssence({
        roomId,
        threadId,
        scope: scope === 'shared' ? 'shared' : 'private',
        language: getCurrentLanguage(),
      });
    } catch {
      // Silently fail — the button will just re-enable
    } finally {
      setManualLoading(false);
    }
  };

  const hasContent = filteredCards.length > 0 || filteredEssences.length > 0;

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <TouchableOpacity onPress={loadData}>
          <Text style={styles.errorText}>{t('roomOverview.essenceLoadError')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {!hasContent && (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>{t('roomOverview.noEssences')}</Text>
        </View>
      )}

      {/* GFK Essence Cards */}
      {filteredCards.length > 0 && (
        <View style={styles.section}>
          {filteredCards.map((card) => (
            <View key={card.id} style={styles.cardWrapper}>
              <Text style={styles.phaseTag}>
                {card.trigger_phase === 'after_private'
                  ? t('essence.phasePrivate')
                  : card.trigger_phase === 'after_shared'
                    ? t('essence.phaseShared')
                    : t('essence.phaseManual')}
              </Text>
              <GfkEssenceCard card={card} />
            </View>
          ))}
        </View>
      )}

      {/* Legacy: personal essences (only in private scope) */}
      {scope === 'private' && personalEssences.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('roomOverview.essencePersonal')}</Text>
          {personalEssences.map((e) => (
            <EssenceCard key={e.id} kind={e.kind} content={e.content} version={e.version} />
          ))}
        </View>
      )}

      {/* Legacy: shared essences */}
      {sharedEssences.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('roomOverview.essenceShared')}</Text>
          {sharedEssences.map((e) => (
            <EssenceCard key={e.id} kind={e.kind} content={e.content} version={e.version} />
          ))}
        </View>
      )}

      {/* Manual essence request button */}
      {!isReadOnly && (
        <TouchableOpacity
          style={[styles.manualButton, manualLoading && styles.manualButtonDisabled]}
          onPress={handleRequestManualEssence}
          disabled={manualLoading}
          accessibilityRole="button"
          accessibilityLabel={t('chat.manualEssenceCta')}
        >
          <Text style={styles.manualButtonText}>
            {manualLoading ? t('chat.manualEssenceLoading') : t('chat.manualEssenceCta')}
          </Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['3xl'],
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  errorText: {
    ...typo.small,
    color: colors.warning,
    textAlign: 'center',
  },
  emptyContainer: {
    paddingVertical: spacing['4xl'],
    alignItems: 'center',
  },
  emptyText: {
    ...typo.body,
    color: colors.textTertiary,
    textAlign: 'center',
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typo.overline,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  cardWrapper: {
    marginBottom: spacing.sm,
  },
  phaseTag: {
    ...typo.overline,
    color: colors.brand,
    marginBottom: spacing.xs,
  },
  manualButton: {
    backgroundColor: colors.successLight,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  manualButtonDisabled: {
    opacity: 0.5,
  },
  manualButtonText: {
    ...typo.buttonSmall,
    color: colors.success,
  },
});
