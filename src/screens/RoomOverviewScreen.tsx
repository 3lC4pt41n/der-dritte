import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ScrollView, Clipboard, Share } from 'react-native';
import { type RouteProp } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { type RootStackParamList, type RoomWithParticipants, type ParticipantRole, type Essence } from '../types';
import { getRoom, getMyRole } from '../lib/db/rooms';
import { getEssences, subscribeToEssences } from '../lib/db/essences';
import { supabase } from '../lib/supabase';
import EssenceCard from '../components/EssenceCard';

type RoomOverviewScreenRouteProp = RouteProp<RootStackParamList, 'RoomOverview'>;
type RoomOverviewScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'RoomOverview'>;

interface Props {
  route: RoomOverviewScreenRouteProp;
  navigation: RoomOverviewScreenNavigationProp;
}

export default function RoomOverviewScreen({ route, navigation }: Props) {
  const { t } = useTranslation();
  const { room_id } = route.params;
  const [room, setRoom] = useState<RoomWithParticipants | null>(null);
  const [myRole, setMyRole] = useState<ParticipantRole | null>(null);
  const [essences, setEssences] = useState<Essence[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRoomData();
  }, [room_id]);

  useEffect(() => {
    const channel = supabase
      .channel(`room-overview:${room_id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room_id}` }, () => {
        loadRoomData();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [room_id]);

  useEffect(() => {
    const unsubscribe = subscribeToEssences(room_id, (nextEssence) => {
      setEssences((prev) => {
        if (prev.some((item) => item.id === nextEssence.id)) return prev;
        return [nextEssence, ...prev];
      });
    });

    return () => {
      unsubscribe();
    };
  }, [room_id]);

  const loadRoomData = async () => {
    try {
      setLoading(true);
      const [roomData, role, essenceData] = await Promise.all([getRoom(room_id), getMyRole(room_id), getEssences(room_id)]);
      setRoom(roomData);
      setMyRole(role);
      setEssences(essenceData);
    } catch (error) {
      Alert.alert(t('common.error'), t('roomOverview.loadError'));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getPrivateThreadId = (): string | null => {
    if (!room || !myRole) return null;
    const scope = myRole === 'participant_a' ? 'private_a' : 'private_b';
    const thread = room.threads.find((t) => t.scope === scope);
    return thread?.id || null;
  };

  const getSharedThreadId = (): string | null => {
    if (!room) return null;
    const thread = room.threads.find((t) => t.scope === 'shared');
    return thread?.id || null;
  };

  const getOtherParticipantName = (): string | null => {
    if (!room || !myRole) return null;
    const otherRole = myRole === 'participant_a' ? 'participant_b' : 'participant_a';
    const other = room.participants.find((p) => p.role === otherRole);
    return other?.profile?.display_name || null;
  };

  const handleNavigateToPrivateRoom = () => {
    const threadId = getPrivateThreadId();
    if (!threadId) {
      Alert.alert(t('common.error'), t('roomOverview.loadError'));
      return;
    }
    navigation.navigate('PrivateRoom', { room_id, thread_id: threadId });
  };

  const handleNavigateToSharedRoom = () => {
    const threadId = getSharedThreadId();
    if (!threadId) {
      Alert.alert(t('common.error'), t('roomOverview.loadError'));
      return;
    }
    navigation.navigate('SharedRoom', { room_id, thread_id: threadId });
  };

  const handleCopyInviteCode = () => {
    if (!room?.invite_code) return;
    Clipboard.setString(room.invite_code);
    Alert.alert(t('roomOverview.copied'));
  };

  const handleShareInviteCode = async () => {
    if (!room?.invite_code) return;
    try {
      await Share.share({
        message: t('roomOverview.shareMessage', { code: room.invite_code }),
      });
    } catch (error) {
      console.error('Share invite code failed:', error);
    }
  };

  const privateThreadId = getPrivateThreadId();
  const sharedThreadId = getSharedThreadId();
  const isPaused = room?.status === 'paused';
  const isClosed = room?.status === 'closed';

  const latestEssences = useMemo(() => {
    const latestByKindAndScope = new Map<string, Essence>();

    for (const essence of essences) {
      const key = `${essence.kind}:${essence.user_id ?? 'shared'}`;
      const existing = latestByKindAndScope.get(key);
      if (!existing || existing.version < essence.version) {
        latestByKindAndScope.set(key, essence);
      }
    }

    return Array.from(latestByKindAndScope.values()).sort((a, b) => {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [essences]);

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#6B8F71" />
      </View>
    );
  }

  if (!room) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{t('roomOverview.notFound')}</Text>
        <TouchableOpacity
          testID="roomoverview-back-home-button"
          style={[styles.actionButton, styles.primaryButton, styles.notFoundButton]}
          onPress={() => navigation.navigate('Home')}
          accessibilityRole="button"
          accessibilityLabel={t('roomOverview.backToHome')}
        >
          <Text style={styles.primaryButtonText}>{t('roomOverview.backToHome')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {room.status === 'waiting' ? (
        <View testID="roomoverview-state-waiting" style={styles.waitingContainer}>
          <Text style={styles.title}>{room.title || t('roomOverview.yourRoom')}</Text>
          <View style={styles.waitingBox}>
            <Text style={styles.waitingText}>{t('roomOverview.waiting')}</Text>
            <Text style={styles.inviteCodeLabel}>{t('roomOverview.inviteCode')}</Text>
            <Text style={styles.inviteCode}>{room.invite_code}</Text>
            <Text style={styles.inviteHint}>{t('roomOverview.shareHint')}</Text>
            <View style={styles.waitingActions}>
              <TouchableOpacity
                testID="roomoverview-copy-code-button"
                style={[styles.actionButton, styles.secondaryButton]}
                onPress={handleCopyInviteCode}
                accessibilityRole="button"
                accessibilityLabel={t('roomOverview.copyCode')}
              >
                <Text style={styles.secondaryButtonText}>{t('roomOverview.copyCode')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="roomoverview-share-code-button"
                style={[styles.actionButton, styles.secondaryButton]}
                onPress={handleShareInviteCode}
                accessibilityRole="button"
                accessibilityLabel={t('roomOverview.shareCode')}
              >
                <Text style={styles.secondaryButtonText}>{t('roomOverview.shareCode')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : room.status === 'active' ? (
        <View testID="roomoverview-state-active" style={styles.activeContainer}>
          <Text style={styles.title}>{room.title || t('roomOverview.yourRoom')}</Text>
          {getOtherParticipantName() && (
            <View style={styles.participantInfo}>
              <Text style={styles.participantLabel}>{t('roomOverview.withParticipant', { name: getOtherParticipantName() })}</Text>
            </View>
          )}
          <View style={styles.cardsContainer}>
            <TouchableOpacity
              testID="roomoverview-open-private-button"
              style={styles.card}
              onPress={handleNavigateToPrivateRoom}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t('roomOverview.privateRoom')}
            >
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>{t('roomOverview.privateRoom')}</Text>
                <Text style={styles.cardDescription}>{t('roomOverview.privateRoomDesc')}</Text>
              </View>
              <Text style={styles.cardArrow}>→</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="roomoverview-open-shared-button"
              style={styles.card}
              onPress={handleNavigateToSharedRoom}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t('roomOverview.sharedRoom')}
            >
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>{t('roomOverview.sharedRoom')}</Text>
                <Text style={styles.cardDescription}>{t('roomOverview.sharedRoomDesc')}</Text>
              </View>
              <Text style={styles.cardArrow}>→</Text>
            </TouchableOpacity>
          </View>
          <View testID="roomoverview-essences-section" style={styles.essenceSection}>
            <Text style={styles.essenceTitle}>{t('roomOverview.essenceTitle')}</Text>
            <Text style={styles.essenceHint}>{t('roomOverview.essenceHint')}</Text>
            {latestEssences.length === 0 ? (
              <Text style={styles.essenceEmptyText}>{t('roomOverview.noEssences')}</Text>
            ) : (
              latestEssences.map((essence) => (
                <View key={`${essence.id}`} style={styles.essenceCardWrap}>
                  <Text style={styles.essenceScopeLabel}>
                    {essence.user_id ? t('roomOverview.essencePersonal') : t('roomOverview.essenceShared')}
                  </Text>
                  <EssenceCard kind={essence.kind} content={essence.content} version={essence.version} />
                </View>
              ))
            )}
          </View>
        </View>
      ) : isPaused || isClosed ? (
        <View testID="roomoverview-state-lifecycle" style={styles.lifecycleContainer}>
          <Text style={styles.title}>{room.title || t('roomOverview.yourRoom')}</Text>
          {getOtherParticipantName() && (
            <View style={styles.participantInfo}>
              <Text style={styles.participantLabel}>{t('roomOverview.withParticipant', { name: getOtherParticipantName() })}</Text>
            </View>
          )}
          <View style={styles.lifecycleBox}>
            <Text style={styles.lifecycleTitle}>{isPaused ? t('roomOverview.pausedTitle') : t('roomOverview.closedTitle')}</Text>
            <Text style={styles.lifecycleDescription}>
              {isPaused ? t('roomOverview.pausedDescription') : t('roomOverview.closedDescription')}
            </Text>
          </View>
          <View style={styles.lifecycleActions}>
            <TouchableOpacity
              testID="roomoverview-back-home-button"
              style={[styles.actionButton, styles.primaryButton]}
              onPress={() => navigation.navigate('Home')}
              accessibilityRole="button"
              accessibilityLabel={t('roomOverview.backToHome')}
            >
              <Text style={styles.primaryButtonText}>{t('roomOverview.backToHome')}</Text>
            </TouchableOpacity>
            {privateThreadId && (
              <TouchableOpacity
                testID="roomoverview-open-private-readonly-button"
                style={[styles.actionButton, styles.secondaryButton]}
                onPress={handleNavigateToPrivateRoom}
                accessibilityRole="button"
                accessibilityLabel={t('roomOverview.openPrivateReadOnly')}
              >
                <Text style={styles.secondaryButtonText}>{t('roomOverview.openPrivateReadOnly')}</Text>
              </TouchableOpacity>
            )}
            {sharedThreadId && (
              <TouchableOpacity
                testID="roomoverview-open-shared-readonly-button"
                style={[styles.actionButton, styles.secondaryButton]}
                onPress={handleNavigateToSharedRoom}
                accessibilityRole="button"
                accessibilityLabel={t('roomOverview.openSharedReadOnly')}
              >
                <Text style={styles.secondaryButtonText}>{t('roomOverview.openSharedReadOnly')}</Text>
              </TouchableOpacity>
            )}
          </View>
          <View testID="roomoverview-essences-section" style={styles.essenceSection}>
            <Text style={styles.essenceTitle}>{t('roomOverview.essenceTitle')}</Text>
            <Text style={styles.essenceHint}>{t('roomOverview.essenceHint')}</Text>
            {latestEssences.length === 0 ? (
              <Text style={styles.essenceEmptyText}>{t('roomOverview.noEssences')}</Text>
            ) : (
              latestEssences.map((essence) => (
                <View key={`${essence.id}`} style={styles.essenceCardWrap}>
                  <Text style={styles.essenceScopeLabel}>
                    {essence.user_id ? t('roomOverview.essencePersonal') : t('roomOverview.essenceShared')}
                  </Text>
                  <EssenceCard kind={essence.kind} content={essence.content} version={essence.version} />
                </View>
              ))
            )}
          </View>
        </View>
      ) : (
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>{t('roomOverview.loadError')}</Text>
          <TouchableOpacity
            testID="roomoverview-back-home-button"
            style={[styles.actionButton, styles.primaryButton, styles.notFoundButton]}
            onPress={() => navigation.navigate('Home')}
            accessibilityRole="button"
            accessibilityLabel={t('roomOverview.backToHome')}
          >
            <Text style={styles.primaryButtonText}>{t('roomOverview.backToHome')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF8' },
  content: { flexGrow: 1, padding: 20 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAFAF8' },
  errorText: { fontSize: 16, color: '#2D2D2D' },
  notFoundButton: { marginTop: 20, minWidth: 180 },
  title: { fontSize: 28, fontWeight: '600', color: '#2D2D2D', marginBottom: 24 },
  waitingContainer: { gap: 32 },
  waitingBox: { backgroundColor: '#F0EDE8', borderRadius: 12, padding: 24, alignItems: 'center', gap: 16 },
  waitingText: { fontSize: 16, color: '#2D2D2D', fontWeight: '500' },
  inviteCodeLabel: { fontSize: 13, color: '#999', fontWeight: '500' },
  inviteCode: { fontSize: 32, fontWeight: 'bold', color: '#2D2D2D', letterSpacing: 2 },
  inviteHint: { fontSize: 13, color: '#999', textAlign: 'center' },
  waitingActions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 8 },
  actionButton: { flex: 1, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  primaryButton: { backgroundColor: '#6B8F71' },
  primaryButtonText: { fontSize: 14, color: '#FFFFFF', fontWeight: '600' },
  secondaryButton: { borderWidth: 1, borderColor: '#6B8F71', backgroundColor: '#FFFFFF' },
  secondaryButtonText: { fontSize: 14, color: '#2D2D2D', fontWeight: '600' },
  activeContainer: { gap: 24 },
  lifecycleContainer: { gap: 24 },
  lifecycleBox: { backgroundColor: '#F5E6E0', borderRadius: 12, padding: 18, borderWidth: 1, borderColor: '#E8D1C8' },
  lifecycleTitle: { fontSize: 17, fontWeight: '600', color: '#8A4B3C', marginBottom: 6 },
  lifecycleDescription: { fontSize: 14, color: '#6B4B42', lineHeight: 20 },
  lifecycleActions: { gap: 10, marginTop: 8 },
  participantInfo: { backgroundColor: '#F0EDE8', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 8 },
  participantLabel: { fontSize: 14, color: '#2D2D2D', fontWeight: '500' },
  cardsContainer: { gap: 16, marginTop: 16 },
  essenceSection: {
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8E5E0',
    backgroundColor: '#FFFFFF',
    gap: 10,
  },
  essenceTitle: { fontSize: 17, fontWeight: '600', color: '#2D2D2D' },
  essenceHint: { fontSize: 13, lineHeight: 18, color: '#666' },
  essenceEmptyText: { fontSize: 13, color: '#999' },
  essenceCardWrap: { gap: 6 },
  essenceScopeLabel: { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5 },
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardContent: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#2D2D2D', marginBottom: 4 },
  cardDescription: { fontSize: 13, color: '#999', lineHeight: 18 },
  cardArrow: { fontSize: 24, color: '#6B8F71', marginLeft: 12 },
});
