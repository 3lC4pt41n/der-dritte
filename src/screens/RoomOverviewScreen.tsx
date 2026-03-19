import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, ScrollView, Clipboard, Share } from 'react-native';
import { type RouteProp, useFocusEffect } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { colors, radii, minTouchSize } from '../theme';
import {
  type RootStackParamList,
  type RoomWithParticipants,
  type RoomState,
  type ParticipantRole,
  type Essence,
  type EssenceCard,
} from '../types';
import { getRoom, getMyRole, getRoomState, setReadyForSharedRoom, activateSharedRoom, pauseRoom, resumeRoom } from '../lib/db/rooms';
import { getEssences, subscribeToEssences, getEssenceCards, subscribeToEssenceCards } from '../lib/db/essences';
import { supabase } from '../lib/supabase';
import EssenceCardComponent from '../components/EssenceCard';
import GfkEssenceCard from '../components/GfkEssenceCard';
import ReadinessCard from '../components/ReadinessCard';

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
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [myRole, setMyRole] = useState<ParticipantRole | null>(null);
  const [essences, setEssences] = useState<Essence[]>([]);
  const [essenceCards, setEssenceCards] = useState<EssenceCard[]>([]);
  const [essenceError, setEssenceError] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [pauseLoading, setPauseLoading] = useState(false);

  const loadRoomData = useCallback(async () => {
    try {
      setLoading(true);
      const [roomData, role, state, essenceData] = await Promise.all([
        getRoom(room_id),
        getMyRole(room_id),
        getRoomState(room_id),
        getEssences(room_id),
      ]);
      setRoom(roomData);
      setMyRole(role);
      setRoomState(state);
      setEssences(essenceData);

      // GFK cards: separate try to surface errors
      try {
        const gfkCards = await getEssenceCards(room_id);
        setEssenceCards(gfkCards);
        setEssenceError(false);
      } catch (gfkErr) {
        console.error('GFK essence cards load failed:', gfkErr);
        setEssenceError(true);
      }
    } catch (error) {
      Alert.alert(t('common.error'), t('roomOverview.loadError'));
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [room_id, t]);

  useEffect(() => {
    loadRoomData();
  }, [loadRoomData]);

  // Re-fetch on screen focus (covers: returning from PrivateRoom, app foreground, partner readiness)
  useFocusEffect(
    useCallback(() => {
      loadRoomData();
    }, [loadRoomData]),
  );

  // Lightweight refetch: only room + state view (not essences) on status changes.
  // Full reload happens on screen focus (useFocusEffect above).
  const refreshRoomState = useCallback(async () => {
    try {
      const [roomData, state] = await Promise.all([getRoom(room_id), getRoomState(room_id)]);
      setRoom(roomData);
      setRoomState(state);
    } catch (error) {
      console.error('Room state refresh failed:', error);
    }
  }, [room_id]);

  useEffect(() => {
    const channel = supabase
      .channel(`room-overview:${room_id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room_id}` }, () => {
        refreshRoomState();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [room_id, refreshRoomState]);

  // Realtime: room_participants readiness changes (A6/E7)
  useEffect(() => {
    const channel = supabase
      .channel(`room-participants:${room_id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'room_participants', filter: `room_id=eq.${room_id}` }, () => {
        refreshRoomState();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [room_id, refreshRoomState]);

  // Realtime: legacy essences
  useEffect(() => {
    const unsubscribe = subscribeToEssences(room_id, (nextEssence) => {
      setEssences((prev) => {
        if (prev.some((item) => item.id === nextEssence.id)) return prev;
        return [nextEssence, ...prev];
      });
    });

    return () => unsubscribe();
  }, [room_id]);

  // Realtime: GFK essence cards
  useEffect(() => {
    const unsubscribe = subscribeToEssenceCards(room_id, (nextCard) => {
      setEssenceCards((prev) => {
        if (prev.some((item) => item.id === nextCard.id)) return prev;
        return [nextCard, ...prev];
      });
    });

    return () => unsubscribe();
  }, [room_id]);

  // ---- Navigation Helpers ----

  const getPrivateThreadId = (): string | null => {
    if (!room || !myRole) return null;
    const scope = myRole === 'participant_a' ? 'private_a' : 'private_b';
    const thread = room.threads.find((th) => th.scope === scope);
    return thread?.id || null;
  };

  const getSharedThreadId = (): string | null => {
    if (!room) return null;
    const thread = room.threads.find((th) => th.scope === 'shared');
    return thread?.id || null;
  };

  const getOtherParticipantName = (): string | null => {
    return roomState?.partner_display_name || null;
  };

  const partnerJoined = roomState?.partner_joined ?? false;
  const myReady = roomState?.my_ready ?? false;
  const partnerReady = roomState?.partner_ready ?? false;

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

  const handleToggleReady = async () => {
    try {
      setReadinessLoading(true);
      await setReadyForSharedRoom(room_id, !myReady);
      await loadRoomData();
    } catch (error) {
      Alert.alert(t('common.error'), String(error));
    } finally {
      setReadinessLoading(false);
    }
  };

  const handleActivateShared = async () => {
    try {
      setReadinessLoading(true);
      await activateSharedRoom(room_id);
      await loadRoomData();
    } catch (error) {
      Alert.alert(t('common.error'), String(error));
    } finally {
      setReadinessLoading(false);
    }
  };

  const handlePauseRoom = async () => {
    try {
      setPauseLoading(true);
      await pauseRoom(room_id);
      await loadRoomData();
    } catch (error) {
      Alert.alert(t('common.error'), String(error));
    } finally {
      setPauseLoading(false);
    }
  };

  const handleResumeRoom = async () => {
    try {
      setPauseLoading(true);
      await resumeRoom(room_id);
      await loadRoomData();
    } catch (error) {
      Alert.alert(t('common.error'), String(error));
    } finally {
      setPauseLoading(false);
    }
  };

  // ---- Derived State ----

  const privateThreadId = getPrivateThreadId();
  const sharedThreadId = getSharedThreadId();
  const isPaused = room?.status === 'paused';
  const isClosed = room?.status === 'closed';
  const isSharedActive = room?.status === 'shared_active' || room?.status === 'active';
  const isReferralMode = room?.transition_mode === 'SAFE_FRAME_REFERRAL';
  const isAsyncMode = room?.transition_mode === 'ASYNC_SHARED';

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

  // ---- Render ----

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.brand} />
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

  // ---- Invite Code Section (shared between waiting + private_phase) ----
  const renderInviteCode = () => (
    <View style={styles.waitingBox}>
      {!partnerJoined && <Text style={styles.waitingText}>{t('roomOverview.waiting')}</Text>}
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
  );

  // ---- Room Navigation Cards ----
  const renderRoomCards = () => (
    <View style={styles.cardsContainer}>
      {privateThreadId && (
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
          <Text style={styles.cardArrow}>{'\u2192'}</Text>
        </TouchableOpacity>
      )}
      {isSharedActive && sharedThreadId && !isReferralMode && (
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
          <Text style={styles.cardArrow}>{'\u2192'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderTransitionNotice = () => {
    if (isReferralMode) {
      return (
        <View style={styles.transitionNotice}>
          <Text style={styles.transitionTitle}>{t('roomOverview.referralTitle', { defaultValue: 'Weiterverweis empfohlen' })}</Text>
          <Text style={styles.transitionText}>
            {t('roomOverview.referralDescription', {
              defaultValue:
                'Der gemeinsame Raum wird fuer diesen Fall nicht geoeffnet. Der Dritte empfiehlt einen sicheren menschlichen Rahmen.',
            })}
          </Text>
        </View>
      );
    }

    if (isAsyncMode) {
      return (
        <View style={styles.transitionNotice}>
          <Text style={styles.transitionTitle}>{t('roomOverview.asyncTitle', { defaultValue: 'Versetzter gemeinsamer Raum' })}</Text>
          <Text style={styles.transitionText}>
            {t('roomOverview.asyncDescription', {
              defaultValue: 'Der gemeinsame Raum oeffnet versetzt. Antworten muessen nicht in Echtzeit erfolgen.',
            })}
          </Text>
        </View>
      );
    }

    return null;
  };

  // ---- Essences Section ----
  const renderEssences = () => {
    const hasLegacyEssences = latestEssences.length > 0;
    const hasGfkCards = essenceCards.length > 0;

    if (!hasLegacyEssences && !hasGfkCards && !essenceError) return null;

    return (
      <View testID="roomoverview-essences-section" style={styles.essenceSection}>
        <View style={styles.essenceHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.essenceTitle}>{t('roomOverview.essenceTitle')}</Text>
            <Text style={styles.essenceHint}>{t('roomOverview.essenceHint')}</Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('EssenceTimeline', { room_id })}
            accessibilityRole="button"
            accessibilityLabel={t('roomOverview.viewAllEssences')}
          >
            <Text style={styles.viewAllLink}>{t('roomOverview.viewAllEssences')}</Text>
          </TouchableOpacity>
        </View>

        {/* GFK load error indicator */}
        {essenceError && (
          <TouchableOpacity onPress={loadRoomData} style={styles.essenceErrorBox}>
            <Text style={styles.essenceErrorText}>{t('roomOverview.essenceLoadError')}</Text>
          </TouchableOpacity>
        )}

        {/* GFK Essence Cards (new, shown first) */}
        {essenceCards.map((card) => (
          <GfkEssenceCard key={card.id} card={card} />
        ))}

        {/* Legacy Essences (always shown alongside GFK cards) */}
        {latestEssences.map((essence) => (
          <View key={essence.id} style={styles.essenceCardWrap}>
            <Text style={styles.essenceScopeLabel}>
              {essence.user_id ? t('roomOverview.essencePersonal') : t('roomOverview.essenceShared')}
            </Text>
            <EssenceCardComponent kind={essence.kind} content={essence.content} version={essence.version} />
          </View>
        ))}
      </View>
    );
  };

  // ---- Main Layout by Status ----

  if (isPaused || isClosed) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View testID="roomoverview-state-lifecycle" style={styles.lifecycleContainer}>
          <Text style={styles.title}>{room.title || t('roomOverview.yourRoom')}</Text>
          {getOtherParticipantName() && (
            <View style={styles.participantInfo}>
              <Text style={styles.participantLabel}>{t('roomOverview.withParticipant', { name: getOtherParticipantName() })}</Text>
            </View>
          )}
          <View style={styles.lifecycleBox}>
            <Text style={styles.lifecycleTitle}>
              {isPaused
                ? t('roomOverview.pausedTitle')
                : isReferralMode
                  ? t('roomOverview.referralTitle', { defaultValue: 'Weiterverweis empfohlen' })
                  : t('roomOverview.closedTitle')}
            </Text>
            <Text style={styles.lifecycleDescription}>
              {isPaused
                ? t('roomOverview.pausedDescription')
                : isReferralMode
                  ? t('roomOverview.referralDescription', {
                      defaultValue:
                        'Der gemeinsame Raum wird fuer diesen Fall nicht geoeffnet. Der Dritte empfiehlt einen sicheren menschlichen Rahmen.',
                    })
                  : t('roomOverview.closedDescription')}
            </Text>
          </View>
          <View style={styles.lifecycleActions}>
            {isPaused && (
              <TouchableOpacity
                testID="roomoverview-resume-button"
                style={[styles.actionButton, styles.primaryButton, pauseLoading && styles.buttonDisabled]}
                onPress={handleResumeRoom}
                disabled={pauseLoading}
                accessibilityRole="button"
                accessibilityLabel={t('roomOverview.resumeRoom')}
              >
                <Text style={styles.primaryButtonText}>{pauseLoading ? t('roomOverview.resuming') : t('roomOverview.resumeRoom')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              testID="roomoverview-back-home-button"
              style={[styles.actionButton, isPaused ? styles.secondaryButton : styles.primaryButton]}
              onPress={() => navigation.navigate('Home')}
              accessibilityRole="button"
              accessibilityLabel={t('roomOverview.backToHome')}
            >
              <Text style={isPaused ? styles.secondaryButtonText : styles.primaryButtonText}>{t('roomOverview.backToHome')}</Text>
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
          {renderEssences()}
        </View>
      </ScrollView>
    );
  }

  // Waiting, private_phase, ready_phase, shared_active, or legacy active
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View testID={`roomoverview-state-${room.status}`} style={styles.activeContainer}>
        <Text style={styles.title}>{room.title || t('roomOverview.yourRoom')}</Text>

        {getOtherParticipantName() && (
          <View style={styles.participantInfo}>
            <Text style={styles.participantLabel}>{t('roomOverview.withParticipant', { name: getOtherParticipantName() })}</Text>
          </View>
        )}

        {/* Invite code: show when partner hasn't joined yet */}
        {!partnerJoined && renderInviteCode()}

        {renderTransitionNotice()}

        {/* Readiness card: show during private_phase / ready_phase */}
        {!isReferralMode && (room.status === 'waiting' || room.status === 'private_phase' || room.status === 'ready_phase') && (
          <ReadinessCard
            roomStatus={room.status}
            myReady={myReady}
            partnerReady={partnerReady}
            partnerJoined={partnerJoined}
            loading={readinessLoading}
            onToggleReady={handleToggleReady}
            onActivateShared={handleActivateShared}
          />
        )}

        {/* Room navigation cards */}
        {renderRoomCards()}

        {/* Pause button: available during active phases */}
        {partnerJoined && !isPaused && !isClosed && room.status !== 'waiting' && (
          <TouchableOpacity
            testID="roomoverview-pause-button"
            style={[styles.actionButton, styles.pauseButton, pauseLoading && styles.buttonDisabled]}
            onPress={handlePauseRoom}
            disabled={pauseLoading}
            accessibilityRole="button"
            accessibilityLabel={t('roomOverview.pauseRoom')}
          >
            <Text style={styles.pauseButtonText}>{pauseLoading ? t('roomOverview.pausing') : t('roomOverview.pauseRoom')}</Text>
          </TouchableOpacity>
        )}

        {/* Essences */}
        {renderEssences()}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, padding: 20 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  errorText: { fontSize: 16, color: colors.textPrimary },
  notFoundButton: { marginTop: 20, minWidth: 180, minHeight: minTouchSize },
  title: { fontSize: 28, fontWeight: '600', color: colors.textPrimary, marginBottom: 24 },
  waitingBox: { backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, padding: 24, alignItems: 'center', gap: 16 },
  waitingText: { fontSize: 16, color: colors.textPrimary, fontWeight: '500' },
  inviteCodeLabel: { fontSize: 13, color: colors.textTertiary, fontWeight: '500' },
  inviteCode: { fontSize: 32, fontWeight: 'bold', color: colors.textPrimary, letterSpacing: 2 },
  inviteHint: { fontSize: 13, color: colors.textTertiary, textAlign: 'center' },
  waitingActions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 8 },
  actionButton: { flex: 1, borderRadius: radii.sm, paddingVertical: 12, alignItems: 'center', minHeight: minTouchSize },
  primaryButton: { backgroundColor: colors.brand },
  primaryButtonText: { fontSize: 14, color: colors.surface, fontWeight: '600' },
  secondaryButton: { borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surface },
  secondaryButtonText: { fontSize: 14, color: colors.textPrimary, fontWeight: '600' },
  activeContainer: { gap: 24 },
  lifecycleContainer: { gap: 24 },
  lifecycleBox: {
    backgroundColor: colors.errorLight,
    borderRadius: radii.sm,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.errorBorder,
  },
  lifecycleTitle: { fontSize: 17, fontWeight: '600', color: colors.error, marginBottom: 6 },
  lifecycleDescription: { fontSize: 14, color: colors.error, lineHeight: 20 },
  lifecycleActions: { gap: 10, marginTop: 8 },
  participantInfo: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
  },
  participantLabel: { fontSize: 14, color: colors.textPrimary, fontWeight: '500' },
  cardsContainer: { gap: 16, marginTop: 16 },
  essenceSection: {
    marginTop: 20,
    padding: 16,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 10,
  },
  essenceHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  essenceTitle: { fontSize: 17, fontWeight: '600', color: colors.textPrimary },
  viewAllLink: { fontSize: 13, color: colors.brand, fontWeight: '600', flexShrink: 0 },
  essenceHint: { fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  essenceCardWrap: { gap: 6 },
  essenceScopeLabel: { fontSize: 11, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  transitionNotice: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    padding: 16,
    gap: 6,
  },
  transitionTitle: { fontSize: 16, fontWeight: '600', color: colors.textPrimary },
  transitionText: { fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  essenceErrorBox: {
    backgroundColor: colors.warningLight,
    borderRadius: radii.sm,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  essenceErrorText: { fontSize: 13, color: colors.warning, textAlign: 'center' },
  buttonDisabled: { opacity: 0.6 },
  pauseButton: {
    borderWidth: 1,
    borderColor: colors.warningBorder,
    backgroundColor: colors.warningLight,
    marginTop: 8,
    minHeight: minTouchSize,
  },
  pauseButtonText: { fontSize: 14, color: colors.warning, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardContent: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: colors.textPrimary, marginBottom: 4 },
  cardDescription: { fontSize: 13, color: colors.textTertiary, lineHeight: 18 },
  cardArrow: { fontSize: 24, color: colors.brand, marginLeft: 12 },
});
