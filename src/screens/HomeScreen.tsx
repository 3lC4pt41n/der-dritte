import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { getMyRooms } from '../lib/db/rooms';
import { supabase } from '../lib/supabase';
import { type RoomWithParticipants, type RootStackParamList } from '../types';
import { getDateLocale } from '../i18n';
import { usePurchases } from '../hooks/usePurchases';
import { getErrorMessage } from '../lib/errors';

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

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'waiting':
        return '#D4A574';
      case 'private_phase':
        return '#7BA0C4';
      case 'ready_phase':
        return '#A3C47B';
      case 'shared_active':
      case 'active':
        return '#6B8F71';
      case 'paused':
        return '#C28556';
      case 'closed':
        return '#9B9B9B';
      default:
        return '#8B8B8B';
    }
  };

  const getStatusLabel = (status: string): string => {
    switch (status) {
      case 'waiting':
        return t('home.statusWaiting');
      case 'private_phase':
        return t('home.statusPrivatePhase');
      case 'ready_phase':
        return t('home.statusReadyPhase');
      case 'shared_active':
        return t('home.statusSharedActive');
      case 'active':
        return t('home.statusActive');
      case 'paused':
        return t('home.statusPaused');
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
    const statusColor = getStatusColor(item.status || 'waiting');
    const statusLabel = getStatusLabel(item.status || 'waiting');

    return (
      <TouchableOpacity
        testID={`home-room-card-${item.id}`}
        style={styles.roomCard}
        onPress={() => handleRoomPress(item)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${item.title || t('home.defaultRoomTitle')} - ${statusLabel}`}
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
    <View style={styles.container}>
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
          <Text style={styles.actionButtonText}>{t('home.createRoom')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="home-join-room-button"
          style={[styles.actionButton, styles.joinButton]}
          onPress={() => navigation.navigate('JoinRoom')}
          accessibilityRole="button"
          accessibilityLabel={t('home.joinRoom')}
        >
          <Text style={styles.actionButtonText}>{t('home.joinRoom')}</Text>
        </TouchableOpacity>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color="#6B8F71" size="large" />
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF8' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E5E0',
  },
  headerTitle: { fontSize: 28, fontWeight: '600', color: '#2D2D2D' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerActionButton: { paddingHorizontal: 12, paddingVertical: 6 },
  headerActionText: { fontSize: 12, color: '#8B8B8B' },
  tokenBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 24,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#F0F7F1',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C7DEC9',
  },
  tokenBarText: { fontSize: 13, color: '#2D5E33', fontWeight: '500' },
  tokenBarAction: { fontSize: 12, color: '#6B8F71', fontWeight: '600' },
  actionButtons: { flexDirection: 'row', paddingHorizontal: 24, paddingVertical: 16, gap: 12 },
  actionButton: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  createButton: { backgroundColor: '#6B8F71' },
  joinButton: { borderWidth: 1, borderColor: '#6B8F71' },
  actionButtonText: { fontSize: 13, fontWeight: '600', color: '#2D2D2D' },
  errorBanner: {
    marginHorizontal: 24,
    marginVertical: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#F5E6E0',
    borderRadius: 6,
    borderLeftWidth: 4,
    borderLeftColor: '#C85A54',
  },
  errorText: { fontSize: 13, color: '#C85A54', lineHeight: 18 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 24, paddingVertical: 16, gap: 12, flexGrow: 1 },
  roomCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8E5E0', borderRadius: 8, padding: 16 },
  roomCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  roomCardInfo: { flex: 1, marginRight: 12 },
  roomTitle: { fontSize: 16, fontWeight: '600', color: '#2D2D2D', marginBottom: 4 },
  roomParticipant: { fontSize: 13, color: '#8B8B8B' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  statusText: { fontSize: 11, fontWeight: '600', color: '#FFFFFF' },
  roomDate: { fontSize: 12, color: '#B8B5B0' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#2D2D2D', marginBottom: 8 },
  emptyText: { fontSize: 14, color: '#8B8B8B', textAlign: 'center', lineHeight: 20 },
});

export default HomeScreen;
