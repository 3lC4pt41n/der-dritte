import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { getMyRooms } from '../lib/db/rooms';
import { supabase } from '../lib/supabase';
import { type RoomWithParticipants, type RootStackParamList } from '../types';
import { getDateLocale } from '../i18n';
import { usePurchases } from '../hooks/usePurchases';
import { getErrorMessage } from '../lib/errors';
import { colors, spacing, radii, minTouchSize, hitSlop } from '../theme';

type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

const HomeScreen = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<HomeScreenNavigationProp>();
  const { tokenBalance, isUnlimited, loadingTokens, refreshState } = usePurchases();
  const [rooms, setRooms] = useState<RoomWithParticipants[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadCurrentUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (mounted) {
        setCurrentUserId(user?.id || null);
      }
    };
    loadCurrentUser();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUserId(session?.user?.id || null);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getMyRooms();
      setRooms(data || []);
    } catch (err: unknown) {
      setError(t('home.loadError'));
      console.error(getErrorMessage(err, 'Could not load rooms'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      loadRooms();
      refreshState();
    }, [loadRooms, refreshState]),
  );

  const getStatusColor = (room: RoomWithParticipants): string => {
    const status = room.status || 'waiting';
    const tm = room.transition_mode;

    if ((status === 'shared_active' || status === 'active') && tm === 'ASYNC_SHARED') {
      return colors.statusPaused; // yellow for async
    }
    if (tm === 'SAFE_FRAME_REFERRAL') {
      return colors.statusClosed; // gray for referral
    }

    switch (status) {
      case 'waiting':
        return colors.statusWaiting;
      case 'private_phase':
        return colors.statusPrivate;
      case 'ready_phase':
        return colors.statusReady;
      case 'shared_active':
      case 'active':
        return colors.statusActive;
      case 'paused':
        return colors.statusPaused;
      case 'closed':
        return colors.statusClosed;
      default:
        return colors.textTertiary;
    }
  };

  const getStatusLabel = (room: RoomWithParticipants): string => {
    const status = room.status || 'waiting';
    const tm = room.transition_mode;

    // New states based on transition_mode
    if (status === 'shared_active' || status === 'active') {
      if (tm === 'LIVE_SHARED') return t('sessionList.statusLiveShared');
      if (tm === 'ASYNC_SHARED') return t('sessionList.statusAsyncShared');
      if (tm === 'SAFE_FRAME_REFERRAL') return t('sessionList.statusReferral');
    }

    if (status === 'closed' && tm === 'SAFE_FRAME_REFERRAL') {
      return t('sessionList.statusReferral');
    }

    // Existing states
    switch (status) {
      case 'waiting':
        return t('home.statusWaiting');
      case 'private_phase':
        return t('sessionList.statusClarifying');
      case 'ready_phase':
        return t('home.statusReadyPhase');
      case 'shared_active':
        return t('home.statusSharedActive');
      case 'active':
        return t('home.statusActive');
      case 'paused':
        return t('sessionList.statusPaused');
      case 'closed':
        return t('home.statusCompleted');
      default:
        return t('home.statusUnknown');
    }
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString(getDateLocale(), {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
    });
  };

  const handleRoomPress = (room: RoomWithParticipants) => {
    navigation.navigate('RoomOverview', { room_id: room.id });
  };

  const renderRoomCard = ({ item }: { item: RoomWithParticipants }) => {
    const otherParticipantName =
      item.participants?.find((participant) => participant.user_id !== currentUserId)?.profile?.display_name ||
      item.participants?.find((participant) => participant.profile?.display_name)?.profile?.display_name ||
      t('home.defaultParticipant');
    const statusColor = getStatusColor(item);
    const statusLabel = getStatusLabel(item);

    return (
      <TouchableOpacity
        testID={`home-room-card-${item.id}`}
        style={styles.roomCard}
        onPress={() => handleRoomPress(item)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${item.title || t('home.defaultRoomTitle')} - ${statusLabel}`}
        accessibilityHint={t('home.roomCardHint') || 'Tippe, um den Raum zu öffnen'}
      >
        <View style={styles.roomCardTop}>
          <View style={styles.roomCardInfo}>
            <Text style={styles.roomTitle}>{item.title || t('home.defaultRoomTitle')}</Text>
            <Text style={styles.roomParticipant}>{otherParticipantName}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
            <Text style={styles.statusText}>{statusLabel}</Text>
          </View>
        </View>
        <Text style={styles.roomDate}>{formatDate(item.created_at)}</Text>
      </TouchableOpacity>
    );
  };

  const emptyComponent = (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyTitle}>{t('home.noRooms')}</Text>
      <Text style={styles.emptyText}>{t('home.noRoomsHint')}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text testID="home-title" style={styles.headerTitle}>
          {t('home.title')}
        </Text>
        <TouchableOpacity
          testID="home-settings-button"
          style={styles.headerActionButton}
          onPress={() => navigation.navigate('Settings')}
          accessibilityRole="button"
          accessibilityLabel={t('nav.settings')}
          hitSlop={hitSlop}
        >
          <Text style={styles.headerActionText}>{t('nav.settings')}</Text>
        </TouchableOpacity>
      </View>

      {/* Token Balance Bar */}
      <TouchableOpacity
        testID="home-token-bar"
        style={styles.tokenBar}
        onPress={() => navigation.navigate('Paywall')}
        disabled={loadingTokens}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('nav.paywall')}
      >
        <Text style={styles.tokenBarText}>
          {loadingTokens
            ? t('common.loading')
            : isUnlimited
              ? t('paywall.unlimited')
              : t('paywall.tokensRemaining', { count: tokenBalance })}
        </Text>
        {!loadingTokens && !isUnlimited && <Text style={styles.tokenBarAction}>{t('paywall.buyMore')}</Text>}
      </TouchableOpacity>

      <View style={styles.actionButtons}>
        <TouchableOpacity
          testID="home-create-room-button"
          style={[styles.actionButton, styles.createButton]}
          onPress={() => navigation.navigate('RoomSetup')}
          accessibilityRole="button"
          accessibilityLabel={t('home.createRoom')}
        >
          <Text style={styles.createButtonText}>{t('home.createRoom')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="home-join-room-button"
          style={[styles.actionButton, styles.joinButton]}
          onPress={() => navigation.navigate('JoinRoom')}
          accessibilityRole="button"
          accessibilityLabel={t('home.joinRoom')}
        >
          <Text style={styles.joinButtonText}>{t('home.joinRoom')}</Text>
        </TouchableOpacity>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.brand} size="large" />
        </View>
      ) : (
        <FlatList
          data={rooms}
          renderItem={renderRoomCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={emptyComponent}
          scrollIndicatorInsets={{ right: 1 }}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: 8,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: { fontSize: 28, fontWeight: '600', color: colors.textPrimary },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headerActionButton: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, minHeight: minTouchSize },
  headerActionText: { fontSize: 14, fontWeight: '600', color: colors.brand },
  tokenBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.successLight,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.successBorder,
  },
  tokenBarText: { fontSize: 13, color: colors.success, fontWeight: '500' },
  tokenBarAction: { fontSize: 12, color: colors.brand, fontWeight: '600' },
  actionButtons: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  actionButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: minTouchSize,
  },
  createButton: { backgroundColor: colors.brand },
  joinButton: { borderWidth: 1, borderColor: colors.brand },
  createButtonText: { fontSize: 14, fontWeight: '600', color: colors.textInverse },
  joinButtonText: { fontSize: 14, fontWeight: '600', color: colors.brand },
  errorBanner: {
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.errorLight,
    borderRadius: radii.sm,
    borderLeftWidth: 4,
    borderLeftColor: colors.error,
  },
  errorText: { fontSize: 13, color: colors.error, lineHeight: 18 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm, flexGrow: 1 },
  roomCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: spacing.md },
  roomCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.sm },
  roomCardInfo: { flex: 1, marginRight: spacing.sm },
  roomTitle: { fontSize: 16, fontWeight: '600', color: colors.textPrimary, marginBottom: 4 },
  roomParticipant: { fontSize: 13, color: colors.textSecondary },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radii.sm },
  statusText: { fontSize: 11, fontWeight: '600', color: colors.textInverse },
  roomDate: { fontSize: 12, color: colors.textTertiary },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.lg },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: colors.textPrimary, marginBottom: spacing.xs },
  emptyText: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20 },
});

export default HomeScreen;
