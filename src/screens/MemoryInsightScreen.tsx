// ============================================================
// DER DRITTE – R6 Sprint 4: Memory Insight Screen
// ============================================================
// Shows the user their stored memories (user-level + dyad-level).
// Allows deletion of individual memories or all at once.
// Accessible from SettingsScreen via "Memory & Privacy" card.
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { track } from '../lib/analytics';

interface MemoryRow {
  id: string;
  kind: string;
  content: { label?: string; description?: string; total_incidents?: number; [key: string]: unknown };
  confidence: string;
  created_at: string;
  updated_at: string;
  source: 'user' | 'dyad';
}

const KIND_LABELS: Record<string, Record<string, string>> = {
  conflict_pattern: { de: 'Konfliktmuster', en: 'Conflict Pattern' },
  emotional_signature: { de: 'Emotionales Muster', en: 'Emotional Pattern' },
  communication_style: { de: 'Kommunikationsstil', en: 'Communication Style' },
  growth_moment: { de: 'Wachstumsmoment', en: 'Growth Moment' },
  safety_profile: { de: 'Sicherheitsprofil', en: 'Safety Profile' },
  recurring_topic: { de: 'Wiederkehrendes Thema', en: 'Recurring Topic' },
  interaction_pattern: { de: 'Interaktionsmuster', en: 'Interaction Pattern' },
  breakthrough: { de: 'Durchbruch', en: 'Breakthrough' },
  shared_need: { de: 'Gemeinsames Bedürfnis', en: 'Shared Need' },
  resolution_strategy: { de: 'Lösungsstrategie', en: 'Resolution Strategy' },
};

const CONFIDENCE_STEP = 0.1;
const CONFIDENCE_MAX = 1.0;
const CONFIDENCE_MIN = 0.1;

const MemoryInsightScreen = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'de' ? 'de' : 'en';
  const [memories, setMemories] = useState<MemoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const loadMemories = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Load user memories
      const { data: userMems } = await supabase
        .from('user_memory')
        .select('id, kind, content, confidence, created_at, updated_at')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });

      // Load dyad memories (visible ones only — RLS handles visibility)
      const { data: dyadMems } = await supabase
        .from('dyad_memory')
        .select('id, kind, content, confidence, created_at, updated_at')
        .order('updated_at', { ascending: false });

      const combined: MemoryRow[] = [
        ...((userMems ?? []) as MemoryRow[]).map((m) => ({ ...m, source: 'user' as const })),
        ...((dyadMems ?? []) as MemoryRow[]).map((m) => ({ ...m, source: 'dyad' as const })),
      ].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

      setMemories(combined);
    } catch (err) {
      console.error('Failed to load memories:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMemories();
  }, [loadMemories]);

  const handleDeleteSingle = (memory: MemoryRow) => {
    Alert.alert(t('memoryInsight.deleteTitle'), t('memoryInsight.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('memoryInsight.deleteConfirm'),
        style: 'destructive',
        onPress: () => deleteSingleMemory(memory),
      },
    ]);
  };

  const deleteSingleMemory = async (memory: MemoryRow) => {
    setDeleting(memory.id);
    try {
      const table = memory.source === 'user' ? 'user_memory' : 'dyad_memory';
      const { error } = await supabase.from(table).delete().eq('id', memory.id);
      if (error) throw error;
      setMemories((prev) => prev.filter((m) => m.id !== memory.id));
      track('memory_deleted_single', { kind: memory.kind, source: memory.source });
    } catch (err) {
      console.error('Failed to delete memory:', err);
      Alert.alert(t('common.error'), t('memoryInsight.deleteError'));
    } finally {
      setDeleting(null);
    }
  };

  const handleDeleteAll = () => {
    Alert.alert(t('memoryInsight.deleteAllTitle'), t('memoryInsight.deleteAllMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('memoryInsight.deleteAllConfirm'),
        style: 'destructive',
        onPress: deleteAllMemories,
      },
    ]);
  };

  const deleteAllMemories = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.rpc('delete_user_memory');
      if (error) throw error;
      setMemories([]);
      track('memory_deleted_all');
    } catch (err) {
      console.error('Failed to delete all memories:', err);
      Alert.alert(t('common.error'), t('memoryInsight.deleteError'));
    } finally {
      setLoading(false);
    }
  };

  const getKindLabel = (kind: string): string => {
    return KIND_LABELS[kind]?.[lang] ?? kind;
  };

  const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const adjustConfidence = async (memory: MemoryRow, direction: 'up' | 'down') => {
    const currentConfidence = parseFloat(memory.confidence) || 0.5;
    const newConfidence =
      direction === 'up'
        ? Math.min(currentConfidence + CONFIDENCE_STEP, CONFIDENCE_MAX)
        : Math.max(currentConfidence - CONFIDENCE_STEP, CONFIDENCE_MIN);

    const rounded = Math.round(newConfidence * 100) / 100;
    const table = memory.source === 'user' ? 'user_memory' : 'dyad_memory';

    try {
      const { error } = await supabase
        .from(table)
        .update({ confidence: String(rounded) })
        .eq('id', memory.id);
      if (error) throw error;
      setMemories((prev) => prev.map((m) => (m.id === memory.id ? { ...m, confidence: String(rounded) } : m)));
      track('memory_confidence_feedback', { kind: memory.kind, source: memory.source, direction, new_confidence: rounded });
    } catch (err) {
      console.error('Failed to adjust confidence:', err);
    }
  };

  const renderMemoryItem = ({ item }: { item: MemoryRow }) => {
    const isSafety = item.kind === 'safety_profile';
    const description =
      typeof item.content?.description === 'string'
        ? item.content.description
        : isSafety && typeof item.content?.total_incidents === 'number'
          ? `${item.content.total_incidents} ${lang === 'de' ? 'Vorfall/Vorfälle' : 'incident(s)'}`
          : JSON.stringify(item.content);

    return (
      <View style={[styles.card, isSafety && styles.safetyCard]}>
        <View style={styles.cardHeader}>
          <View style={styles.kindBadge}>
            <Text style={styles.kindText}>{getKindLabel(item.kind)}</Text>
          </View>
          <Text style={styles.sourceTag}>
            {item.source === 'dyad' ? (lang === 'de' ? 'Beziehung' : 'Relationship') : lang === 'de' ? 'Persönlich' : 'Personal'}
          </Text>
        </View>
        {item.content?.label && <Text style={styles.label}>{item.content.label as string}</Text>}
        <Text style={styles.description}>{description}</Text>
        <View style={styles.cardFooter}>
          <Text style={styles.meta}>
            {item.confidence} · {formatDate(item.updated_at)}
          </Text>
          <View style={styles.feedbackRow}>
            {!isSafety && (
              <>
                <TouchableOpacity
                  onPress={() => adjustConfidence(item, 'up')}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={lang === 'de' ? 'Relevant' : 'Relevant'}
                  style={styles.feedbackButton}
                >
                  <Text style={styles.feedbackUp}>+</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => adjustConfidence(item, 'down')}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={lang === 'de' ? 'Weniger relevant' : 'Less relevant'}
                  style={styles.feedbackButton}
                >
                  <Text style={styles.feedbackDown}>-</Text>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity
              onPress={() => handleDeleteSingle(item)}
              disabled={deleting === item.id}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('memoryInsight.deleteOne')}
            >
              {deleting === item.id ? (
                <ActivityIndicator size="small" color="#C85A54" />
              ) : (
                <Text style={styles.deleteLink}>{t('memoryInsight.deleteOne')}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#6B8E7B" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {memories.length === 0 ? (
        <View style={styles.centerContainer}>
          <Text style={styles.emptyTitle}>{t('memoryInsight.emptyTitle')}</Text>
          <Text style={styles.emptyDesc}>{t('memoryInsight.emptyDesc')}</Text>
        </View>
      ) : (
        <>
          <FlatList
            data={memories}
            renderItem={renderMemoryItem}
            keyExtractor={(item) => `${item.source}-${item.id}`}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadMemories();
                }}
                tintColor="#6B8E7B"
              />
            }
          />
          <View style={styles.footer}>
            <TouchableOpacity style={styles.deleteAllButton} onPress={handleDeleteAll} activeOpacity={0.7}>
              <Text style={styles.deleteAllText}>{t('memoryInsight.deleteAll')}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF8' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  list: { padding: 16, paddingBottom: 80 },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  safetyCard: { borderColor: '#E8C5C3', backgroundColor: '#FFF9F9' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  kindBadge: {
    backgroundColor: '#F0EDE8',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  kindText: { fontSize: 12, fontWeight: '600', color: '#6B6B6B' },
  sourceTag: { fontSize: 11, color: '#8B8B8B', fontStyle: 'italic' },
  label: { fontSize: 15, fontWeight: '600', color: '#2D2D2D', marginBottom: 4 },
  description: { fontSize: 14, color: '#4A4A4A', lineHeight: 20, marginBottom: 8 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { fontSize: 12, color: '#8B8B8B' },
  feedbackRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  feedbackButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F0EDE8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  feedbackUp: { fontSize: 16, fontWeight: '700', color: '#6B8E7B' },
  feedbackDown: { fontSize: 16, fontWeight: '700', color: '#A0A0A0' },
  deleteLink: { fontSize: 13, color: '#C85A54', fontWeight: '500' },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#2D2D2D', marginBottom: 8 },
  emptyDesc: { fontSize: 14, color: '#8B8B8B', textAlign: 'center', lineHeight: 20 },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: '#E8E5E0', backgroundColor: '#FAFAF8' },
  deleteAllButton: {
    backgroundColor: '#C85A54',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  deleteAllText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});

export default MemoryInsightScreen;
