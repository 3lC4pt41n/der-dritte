import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  type ListRenderItem,
} from 'react-native';
import { type RouteProp, useNavigation } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { type RootStackParamList, type Message, type RoomState, type RoomStatus } from '../types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, minTouchSize } from '../theme';
import SafetyBanner from '../components/SafetyBanner';
import ScreenErrorBoundary from '../components/ScreenErrorBoundary';
import { useChatRoom } from '../hooks/useChatRoom';
import { supabase } from '../lib/supabase';
import ReadinessCard from '../components/ReadinessCard';
import { activateSharedRoom, getRoom, getRoomState, getThread, setReadyForSharedRoom } from '../lib/db/rooms';
import { bootstrapPrivateGreetingRequest, requestManualEssence } from '../services/mediation';

type PrivateRoomScreenRouteProp = RouteProp<RootStackParamList, 'PrivateRoom'>;

interface Props {
  route: PrivateRoomScreenRouteProp;
}

const PrivateRoomScreenContent: React.FC<Props> = ({ route }) => {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { room_id, thread_id } = route.params;

  const {
    messages,
    messageText,
    setMessageText,
    loading,
    loadError,
    sending,
    isMediatorTyping,
    readOnlyReason,
    isReadOnly,
    showSafetyBanner,
    latestSafetyMessageId,
    dismissSafetyBanner,
    sendMessage,
  } = useChatRoom({
    roomId: room_id,
    threadId: thread_id,
    scope: 'private',
  });

  const flatListRef = useRef<FlatList<Message>>(null);
  const bootstrapRequestedRef = useRef(false);
  const previousPartnerJoinedRef = useRef<boolean | null>(null);
  const [roomStatus, setRoomStatus] = useState<RoomStatus | null>(null);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [manualEssenceLoading, setManualEssenceLoading] = useState(false);

  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    });
  };

  useEffect(() => {
    if (loadError) {
      Alert.alert(t('common.error'), t('chat.loadError'));
    }
  }, [loadError, t]);

  const refreshReadinessState = async () => {
    try {
      const [roomData, state] = await Promise.all([getRoom(room_id), getRoomState(room_id)]);
      setRoomStatus(roomData.status);
      setRoomState(state);
    } catch (error) {
      console.error('Private room readiness refresh failed:', error);
    }
  };

  useEffect(() => {
    void refreshReadinessState();
  }, [room_id]);

  useEffect(() => {
    const channel = supabase
      .channel(`private-room-status:${room_id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room_id}` }, () => {
        void refreshReadinessState();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room_id]);

  useEffect(() => {
    const channel = supabase
      .channel(`private-room-participants:${room_id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'room_participants', filter: `room_id=eq.${room_id}` }, () => {
        void refreshReadinessState();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room_id]);

  useEffect(() => {
    bootstrapRequestedRef.current = false;
  }, [thread_id]);

  useEffect(() => {
    if (loading || isReadOnly || messages.length > 0 || bootstrapRequestedRef.current) {
      return;
    }

    bootstrapRequestedRef.current = true;
    let cancelled = false;

    const bootstrapPrivateGreeting = async () => {
      try {
        await bootstrapPrivateGreetingRequest({
          roomId: room_id,
          threadId: thread_id,
          language: i18n.language,
        });
      } catch (error) {
        console.error('Private bootstrap failed:', error);
        if (!cancelled) {
          // Allow retry on next render if the initial bootstrap call failed.
          bootstrapRequestedRef.current = false;
        }
      }
    };

    void bootstrapPrivateGreeting();

    return () => {
      cancelled = true;
    };
  }, [loading, isReadOnly, messages.length, room_id, thread_id, i18n.language]);

  const partnerJoined = roomState?.partner_joined ?? false;
  const myReady = roomState?.my_ready ?? false;
  const partnerReady = roomState?.partner_ready ?? false;
  const isReferralMode = roomState?.transition_mode === 'SAFE_FRAME_REFERRAL';
  const isAsyncMode = roomState?.transition_mode === 'ASYNC_SHARED';

  useEffect(() => {
    const previous = previousPartnerJoinedRef.current;
    if (previous === false && partnerJoined) {
      Alert.alert(t('chat.partnerJoinedTitle'), t('chat.partnerJoinedMessage'));
    }
    previousPartnerJoinedRef.current = partnerJoined;
  }, [partnerJoined, t]);

  const handleToggleReady = async () => {
    try {
      setReadinessLoading(true);
      await setReadyForSharedRoom(room_id, !myReady);
      await refreshReadinessState();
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
      await refreshReadinessState();

      const sharedThread = await getThread(room_id, 'shared');
      if (sharedThread) {
        navigation.navigate('SharedRoom', { room_id, thread_id: sharedThread.id });
      } else {
        navigation.navigate('RoomOverview', { room_id });
      }
    } catch (error) {
      Alert.alert(t('common.error'), String(error));
    } finally {
      setReadinessLoading(false);
    }
  };

  const handleRequestManualEssence = async () => {
    try {
      setManualEssenceLoading(true);
      await requestManualEssence({
        roomId: room_id,
        threadId: thread_id,
        scope: 'private',
        language: i18n.language,
      });

      Alert.alert(t('chat.manualEssenceTitle'), t('chat.manualEssenceQueued'));
    } catch (error) {
      Alert.alert(t('common.error'), t('chat.sendError'));
      console.error('Manual essence request failed:', error);
    } finally {
      setManualEssenceLoading(false);
    }
  };

  const getReadOnlyMessage = (): string => {
    switch (readOnlyReason) {
      case 'paused':
        return t('chat.readOnlyPaused');
      case 'closed':
        return t('chat.readOnlyClosed');
      default:
        return t('chat.readOnlyWaiting');
    }
  };

  const handleSendMessage = async () => {
    const result = await sendMessage();

    switch (result.status) {
      case 'read_only':
        Alert.alert(t('common.error'), getReadOnlyMessage());
        return;
      case 'no_tokens':
        Alert.alert(t('paywall.noTokens'), '', [
          { text: t('paywall.buyMore'), onPress: () => navigation.navigate('Paywall') },
          { text: t('common.back'), style: 'cancel' },
        ]);
        return;
      case 'error':
        Alert.alert(t('common.error'), t('chat.sendError'));
        console.error(result.error);
        return;
      default:
        return;
    }
  };

  const renderMessage: ListRenderItem<Message> = ({ item }) => {
    const isMediator = item.sender_type === 'mediator';
    const isUser = item.sender_type === 'user';
    return (
      <View style={[styles.messageRow, isUser && styles.userMessageRow, isMediator && styles.mediatorMessageRow]}>
        <View style={[styles.messageBubble, isUser && styles.userBubble, isMediator && styles.mediatorBubble]}>
          {isMediator && <Text style={styles.senderName}>Der Dritte</Text>}
          <Text style={[styles.messageText, isUser && styles.userMessageText]}>{item.content}</Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 30} style={styles.container}>
      <View style={styles.banner}>
        <Text style={styles.bannerText}>{t('chat.privateBanner')}</Text>
      </View>
      {(isReferralMode || isAsyncMode) && (
        <View style={styles.transitionBanner}>
          <Text style={styles.transitionBannerTitle}>
            {isReferralMode
              ? t('chat.referralTitle', { defaultValue: 'Weiterverweis empfohlen' })
              : t('chat.asyncTitle', { defaultValue: 'Versetzter gemeinsamer Raum' })}
          </Text>
          <Text style={styles.transitionBannerText}>
            {isReferralMode
              ? t('chat.referralDescription', {
                  defaultValue:
                    'Der gemeinsame Raum wird fuer diesen Fall nicht geoeffnet. Der naechste Schritt ist ein sicherer menschlicher Rahmen.',
                })
              : t('chat.asyncDescription', {
                  defaultValue: 'Wenn ihr beide so weit seid, oeffnet sich der gemeinsame Raum versetzt statt in Echtzeit.',
                })}
          </Text>
        </View>
      )}
      {!isReferralMode && (roomStatus === 'waiting' || roomStatus === 'private_phase' || roomStatus === 'ready_phase') && (
        <ReadinessCard
          roomStatus={roomStatus}
          myReady={myReady}
          partnerReady={partnerReady}
          partnerJoined={partnerJoined}
          loading={readinessLoading}
          onToggleReady={handleToggleReady}
          onActivateShared={handleActivateShared}
        />
      )}
      {isReadOnly && (
        <View style={styles.readOnlyBanner}>
          <Text style={styles.readOnlyText}>{getReadOnlyMessage()}</Text>
        </View>
      )}
      {showSafetyBanner && latestSafetyMessageId && <SafetyBanner onDismiss={() => dismissSafetyBanner(latestSafetyMessageId)} />}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.brand} />
        </View>
      ) : (
        <>
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.messageList}
            onEndReachedThreshold={0.1}
            scrollEventThrottle={16}
            onLayout={scrollToBottom}
            onContentSizeChange={scrollToBottom}
            ListFooterComponent={
              isMediatorTyping ? (
                <View style={[styles.messageRow, styles.mediatorMessageRow]}>
                  <View style={[styles.messageBubble, styles.mediatorBubble, styles.typingBubble]}>
                    <Text style={styles.senderName}>Der Dritte</Text>
                    <Text style={styles.typingText}>{t('chat.mediatorTyping')}</Text>
                  </View>
                </View>
              ) : null
            }
          />
          <View style={styles.manualEssenceContainer}>
            <TouchableOpacity
              style={[styles.manualEssenceButton, (manualEssenceLoading || isReadOnly) && styles.sendButtonDisabled]}
              onPress={handleRequestManualEssence}
              disabled={manualEssenceLoading || isReadOnly}
              accessibilityRole="button"
              accessibilityLabel={t('chat.manualEssenceCta')}
            >
              <Text style={styles.manualEssenceButtonText}>
                {manualEssenceLoading ? t('chat.manualEssenceLoading') : t('chat.manualEssenceCta')}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={[styles.inputContainer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.privacyIndicator}>
              <Text style={styles.privacyIcon}>🔒</Text>
              <Text style={styles.privacyText}>{t('chat.privateInputLabel')}</Text>
            </View>
            <View style={styles.inputRow}>
              <TextInput
                testID="privatechat-input"
                style={styles.input}
                placeholder={t('chat.placeholder')}
                placeholderTextColor={colors.textTertiary}
                value={messageText}
                onChangeText={setMessageText}
                multiline
                editable={!sending && !isReadOnly}
                accessibilityLabel={t('chat.placeholder')}
              />
              <TouchableOpacity
                testID="privatechat-send-button"
                style={[styles.sendButton, (sending || isReadOnly) && styles.sendButtonDisabled]}
                onPress={handleSendMessage}
                disabled={sending || !messageText.trim() || isReadOnly}
                accessibilityRole="button"
                accessibilityLabel={t('common.send')}
              >
                <Text style={styles.sendButtonText}>{sending ? t('common.sending') : t('common.send')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
};

const PrivateRoomScreen: React.FC<Props> = (props) => {
  const { t } = useTranslation();
  const [boundaryKey, setBoundaryKey] = useState(0);

  return (
    <ScreenErrorBoundary
      key={boundaryKey}
      title={t('errorBoundary.chatTitle')}
      message={t('errorBoundary.chatMessage')}
      retryLabel={t('errorBoundary.retry')}
      onRetry={() => setBoundaryKey((prev) => prev + 1)}
      testIDPrefix="privatechat"
    >
      <PrivateRoomScreenContent {...props} />
    </ScreenErrorBoundary>
  );
};

export default PrivateRoomScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  banner: {
    backgroundColor: colors.surfaceMuted,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bannerText: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', fontWeight: '500', lineHeight: 18 },
  transitionBanner: {
    backgroundColor: colors.surfaceMuted,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 8,
    borderRadius: 12,
    padding: 14,
  },
  transitionBannerTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  transitionBannerText: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  readOnlyBanner: {
    backgroundColor: colors.errorLight,
    borderBottomWidth: 1,
    borderBottomColor: colors.errorBorder,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  readOnlyText: { fontSize: 13, color: colors.error, textAlign: 'center', lineHeight: 18, fontWeight: '500' },
  messageList: { paddingHorizontal: 12, paddingVertical: 12 },
  messageRow: { flexDirection: 'row', marginVertical: 6 },
  userMessageRow: { justifyContent: 'flex-end' },
  mediatorMessageRow: { justifyContent: 'flex-start' },
  messageBubble: { maxWidth: '80%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  userBubble: { backgroundColor: colors.userBubble },
  mediatorBubble: { backgroundColor: colors.mediatorBubble },
  typingBubble: { opacity: 0.9 },
  senderName: { fontSize: 12, fontWeight: '600', color: colors.textSecondary, marginBottom: 4 },
  messageText: { fontSize: 16, color: colors.textPrimary, lineHeight: 20 },
  userMessageText: { color: colors.userBubbleText },
  typingText: { fontSize: 14, color: colors.textSecondary, fontStyle: 'italic' },
  manualEssenceContainer: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  manualEssenceButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.successLight,
    borderWidth: 1,
    borderColor: colors.successBorder,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: minTouchSize,
  },
  manualEssenceButtonText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  privacyIndicator: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 4, gap: 4 },
  privacyIcon: { fontSize: 11 },
  privacyText: { fontSize: 11, color: colors.textTertiary, fontWeight: '500' },
  inputContainer: {
    flexDirection: 'column',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    maxHeight: 100,
  },
  sendButton: {
    backgroundColor: colors.brand,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: minTouchSize,
  },
  sendButtonDisabled: { opacity: 0.5 },
  sendButtonText: { color: colors.textInverse, fontSize: 14, fontWeight: '600' },
});
