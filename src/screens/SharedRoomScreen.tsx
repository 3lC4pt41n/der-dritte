import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  ActivityIndicator,
  type ListRenderItem,
  ScrollView,
  Linking,
} from 'react-native';
import { type RouteProp, useNavigation } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { type RootStackParamList, type Message, type ParticipantRole } from '../types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, minTouchSize } from '../theme';
import SafetyBanner from '../components/SafetyBanner';
import ScreenErrorBoundary from '../components/ScreenErrorBoundary';
import { useChatRoom } from '../hooks/useChatRoom';
import { requestManualEssence, bootstrapSharedGreetingRequest } from '../services/mediation';
import PauseScreen from '../components/PauseScreen';
import AsyncMessageWrapper from '../components/AsyncMessageWrapper';
import { getRoom, pauseRoom, resumeRoom, getMyRole } from '../lib/db/rooms';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCurrentLanguage } from '../i18n';
import RoomTabBar, { type RoomTab } from '../components/RoomTabBar';
import EssencePanel from '../components/EssencePanel';
import ProcessContractModal from '../components/ProcessContractModal';

type SharedRoomScreenRouteProp = RouteProp<RootStackParamList, 'SharedRoom'>;

interface Props {
  route: SharedRoomScreenRouteProp;
}

interface MediatorSuggestion {
  id: string;
  text: string;
}

interface MediatorMessageMetadata {
  is_translation?: unknown;
  is_paraphrase?: unknown;
  mode?: unknown;
  bilingual?: unknown;
}

function isTranslationMediatorMessage(message: Message): boolean {
  if (message.sender_type !== 'mediator') {
    return false;
  }

  const metadata = message.metadata as MediatorMessageMetadata | null | undefined;
  return metadata?.is_translation === true;
}

function isBilingualDeescalationMessage(message: Message): boolean {
  if (message.sender_type !== 'mediator') {
    return false;
  }

  const metadata = message.metadata as MediatorMessageMetadata | null | undefined;
  return metadata?.bilingual === true && metadata?.mode === 'DEESCALATE_REWRITE';
}

function isParaphraseMessage(message: Message): boolean {
  if (message.sender_type !== 'mediator') {
    return false;
  }

  const metadata = message.metadata as MediatorMessageMetadata | null | undefined;
  return metadata?.is_paraphrase === true;
}

const SharedRoomScreenContent: React.FC<Props> = ({ route }) => {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { room_id, thread_id } = route.params;
  const currentLanguage = getCurrentLanguage();
  const mediatorName = t('common.derDritte');

  const {
    messages,
    messageText,
    setMessageText,
    loading,
    loadError,
    sending,
    isMediatorTyping,
    currentUserId,
    readOnlyReason,
    isReadOnly,
    transitionMode,
    intensityAssessment,
    roomStatus,
    showSafetyBanner,
    latestSafetyMessageId,
    dismissSafetyBanner,
    sendMessage,
  } = useChatRoom({
    roomId: room_id,
    threadId: thread_id,
    scope: 'shared',
  });

  const [activeTab, setActiveTab] = useState<RoomTab>('chat');
  const [suggestions, setSuggestions] = useState<MediatorSuggestion[]>([]);
  const [manualEssenceLoading, setManualEssenceLoading] = useState(false);
  const flatListRef = useRef<FlatList<Message>>(null);
  const isAsyncShared = transitionMode === 'ASYNC_SHARED';
  const isShielded = isAsyncShared && intensityAssessment?.shielded === true;
  const isPaused = roomStatus === 'paused';
  const [pauseLoading, setPauseLoading] = useState(false);
  const [showDisclaimerDone, setShowDisclaimerDone] = useState(true); // default true to avoid flash; set false once we know it hasn't been shown
  const [isInputDisabledByReferral, setIsInputDisabledByReferral] = useState(false);
  const [exitReferralHint, setExitReferralHint] = useState<string | null>(null);
  const [pausedSince, setPausedSince] = useState<string | null>(null);
  // DR S4: Process contract modal state
  const [showContractModal, setShowContractModal] = useState(false);
  const [contractConfirmed, setContractConfirmed] = useState(false);
  const [participantRole, setParticipantRole] = useState<ParticipantRole | null>(null);

  const visibleMessages = useMemo(() => {
    return messages.filter((messageItem) => {
      // Hide machine translation helper messages; shared room should stay mediator-led.
      if (isTranslationMediatorMessage(messageItem)) return false;

      if (messageItem.sender_type === 'user') {
        // Own messages: always visible
        if (messageItem.sender_user_id === currentUserId) return true;
        // Other participant's messages: visible only when gate passed them as direct
        // (RLS enforces this at DB level too — defense in depth)
        return messageItem.visibility === 'direct';
      }

      // Show untargeted mediator messages and mediator messages targeted to me.
      if (!messageItem.target_user_id) return true;
      return messageItem.target_user_id === currentUserId;
    });
  }, [messages, currentUserId]);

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

  // Detect exit-referral: primarily via room status + transition_mode (set by backend),
  // with metadata.escalation as secondary signal for immediate feedback before room update propagates.
  useEffect(() => {
    // Primary path: backend sets room to closed + SAFE_FRAME_REFERRAL
    if ((roomStatus === 'closed' && transitionMode === 'SAFE_FRAME_REFERRAL') || transitionMode === 'SAFE_FRAME_REFERRAL') {
      setIsInputDisabledByReferral(true);
      setExitReferralHint(t('referral.exitReferralHint'));
      return;
    }

    // Secondary path: catch the mediator message metadata before the room update arrives
    if (messages.length === 0) return;
    const lastMsg = messages[messages.length - 1];
    if (lastMsg.sender_type !== 'mediator') return;
    const metadata = lastMsg.metadata as Record<string, unknown> | null;
    if (metadata?.escalation === 'human_referral' || metadata?.exit_gate === 'referral') {
      setIsInputDisabledByReferral(true);
      setExitReferralHint(t('referral.exitReferralHint'));
    }
  }, [messages, roomStatus, transitionMode, t]);

  // Persistent live-shared disclaimer: shown once per room, then never again.
  const disclaimerStorageKey = `@disclaimer_shown:${room_id}`;

  useEffect(() => {
    // On mount: check if disclaimer was already shown for this room
    void AsyncStorage.getItem(disclaimerStorageKey).then((value) => {
      setShowDisclaimerDone(value === 'true');
    });
  }, [disclaimerStorageKey]);

  useEffect(() => {
    if (showDisclaimerDone || transitionMode !== 'LIVE_SHARED' || isAsyncShared) return;
    // Show for 8 seconds, then persist as done
    const timer = setTimeout(() => {
      setShowDisclaimerDone(true);
      void AsyncStorage.setItem(disclaimerStorageKey, 'true');
    }, 8000);
    return () => clearTimeout(timer);
  }, [showDisclaimerDone, transitionMode, isAsyncShared, disclaimerStorageKey]);

  // DR S4: Load participant role on mount
  useEffect(() => {
    let isMounted = true;

    (async () => {
      try {
        const role = await getMyRole(room_id);
        if (isMounted) {
          setParticipantRole(role);
        }
      } catch (err) {
        console.error('Failed to load participant role:', err);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [room_id]);

  // DR S4: Auto-show process contract modal when entering shared room
  useEffect(() => {
    if (roomStatus === 'shared_active' && !contractConfirmed && !loading) {
      setShowContractModal(true);
    }
  }, [roomStatus, contractConfirmed, loading]);

  // Bootstrap shared room opening statement: triggers when contract is already
  // confirmed (e.g. page reload, second participant entering) and no mediator
  // messages exist yet. Idempotent — server skips if a message already exists.
  useEffect(() => {
    if (!contractConfirmed || loading) return;
    const hasMediatorMessage = messages.some((m) => m.sender_type === 'mediator');
    if (hasMediatorMessage) return;

    void bootstrapSharedGreetingRequest({
      roomId: room_id,
      threadId: thread_id,
      language: currentLanguage,
    }).catch((err) => console.warn('Shared bootstrap failed (non-blocking):', err));
  }, [contractConfirmed, loading, messages, room_id, thread_id, currentLanguage]);

  // Load pausedSince timestamp when room is paused
  useEffect(() => {
    if (!isPaused) {
      setPausedSince(null);
      return;
    }
    // room.updated_at reflects the last status change = pause moment
    void getRoom(room_id)
      .then((room) => {
        setPausedSince(room.updated_at);
      })
      .catch(() => {
        // Fallback: use current time if room fetch fails
        setPausedSince(new Date().toISOString());
      });
  }, [isPaused, room_id]);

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
    setSuggestions([]);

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
      case 'sent':
        setSuggestions(result.suggestedRewrites.map((text, idx) => ({ id: `${idx}`, text })));
        return;
      default:
        return;
    }
  };

  const handleUseSuggestion = (suggestionText: string) => {
    setMessageText(suggestionText);
    setSuggestions([]);
  };

  const handleRequestManualEssence = async () => {
    try {
      setManualEssenceLoading(true);
      await requestManualEssence({
        roomId: room_id,
        threadId: thread_id,
        scope: 'shared',
        language: currentLanguage,
      });

      Alert.alert(t('chat.manualEssenceTitle'), t('chat.manualEssenceQueued'));
    } catch (error) {
      Alert.alert(t('common.error'), t('chat.sendError'));
      console.error('Manual essence request failed:', error);
    } finally {
      setManualEssenceLoading(false);
    }
  };

  const handlePauseRoom = async () => {
    Alert.alert(t('async.pauseConfirmTitle'), t('async.pauseConfirmBody'), [
      { text: t('async.pauseCancel'), style: 'cancel' },
      {
        text: t('async.pauseStart'),
        onPress: async () => {
          try {
            setPauseLoading(true);
            await pauseRoom(room_id);
          } catch (error) {
            Alert.alert(t('common.error'), String(error));
          } finally {
            setPauseLoading(false);
          }
        },
      },
    ]);
  };

  const handleResumeRoom = async () => {
    try {
      setPauseLoading(true);
      await resumeRoom(room_id);
    } catch (error) {
      Alert.alert(t('common.error'), String(error));
    } finally {
      setPauseLoading(false);
    }
  };

  const renderMessage: ListRenderItem<Message> = ({ item }) => {
    const isMediator = item.sender_type === 'mediator';
    const isUserOwn = item.sender_user_id === currentUserId;
    const isOtherUser = item.sender_type === 'user' && !isUserOwn;
    const showDeescalationHint = isBilingualDeescalationMessage(item);
    const showParaphraseHint = isParaphraseMessage(item);
    const showMediatedHint = isMediator && (item.metadata as Record<string, unknown> | null)?.gate_mediated === true;

    const wrapAsync = (node: React.ReactElement) => {
      if (!isAsyncShared) return node;
      return (
        <AsyncMessageWrapper createdAt={item.created_at} isMediator={isMediator}>
          {node}
        </AsyncMessageWrapper>
      );
    };

    if (isMediator) {
      return wrapAsync(
        <View style={styles.mediatorMessageRow}>
          <View style={[styles.mediatorBubble, showParaphraseHint && styles.paraphraseBubble, isShielded && styles.shieldedMediatorBubble]}>
            <Text style={styles.mediatorSenderName}>{mediatorName}</Text>
            {showParaphraseHint && <Text style={styles.paraphraseHint}>{t('chat.paraphraseHint')}</Text>}
            {showDeescalationHint && <Text style={styles.deescalationHint}>{t('chat.deescalatedHint')}</Text>}
            <Text style={styles.mediatorMessageText}>{item.content}</Text>
            {showMediatedHint && <Text style={styles.mediatedHint}>{t('chat.mediatedHint')}</Text>}
          </View>
        </View>,
      );
    }

    // Other participant's direct messages (Shared Room v2)
    if (isOtherUser) {
      return wrapAsync(
        <View style={[styles.messageRow, styles.otherMessageRow]}>
          <View style={styles.messageStack}>
            <View style={[styles.messageBubble, styles.otherDirectBubble]}>
              <Text style={styles.otherDirectSenderHint}>{t('chat.otherParticipant')}</Text>
              <Text style={styles.messageText}>{item.content}</Text>
            </View>
          </View>
        </View>,
      );
    }

    return wrapAsync(
      <View style={[styles.messageRow, styles.userMessageRow]}>
        <View style={styles.messageStack}>
          <View style={[styles.messageBubble, styles.userBubble]}>
            <Text style={[styles.messageText, styles.userMessageText]}>{item.content}</Text>
          </View>
        </View>
      </View>,
    );
  };

  if (isPaused && isAsyncShared) {
    return <PauseScreen pausedSince={pausedSince} onResume={handleResumeRoom} loading={pauseLoading} />;
  }

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={insets.top + 44} style={styles.container}>
      <View style={styles.banner}>
        <Text style={styles.bannerText}>{t('chat.sharedBanner')}</Text>
      </View>
      {isAsyncShared && (
        <View style={styles.asyncBanner}>
          <Text style={styles.asyncBannerTitle}>{t('chat.asyncTitle')}</Text>
          <Text style={styles.asyncBannerText}>{t('chat.asyncDescription')}</Text>
        </View>
      )}
      {!isAsyncShared && !showDisclaimerDone && transitionMode === 'LIVE_SHARED' && (
        <View style={styles.disclaimerBanner}>
          <Text style={styles.disclaimerText}>{t('shared.noLiteralQuotesDisclaimer')}</Text>
        </View>
      )}
      {isShielded && (
        <View style={styles.shieldedBanner}>
          <Text style={styles.shieldedText}>{t('shielded.disclaimer')}</Text>
        </View>
      )}
      {isReadOnly && (
        <View style={styles.readOnlyBanner}>
          <Text style={styles.readOnlyText}>{getReadOnlyMessage()}</Text>
        </View>
      )}
      {showSafetyBanner && latestSafetyMessageId && <SafetyBanner onDismiss={() => dismissSafetyBanner(latestSafetyMessageId)} />}
      <RoomTabBar activeTab={activeTab} onTabChange={setActiveTab} />
      {activeTab === 'essences' ? (
        <EssencePanel
          roomId={room_id}
          threadId={thread_id}
          scope="shared"
          currentUserId={currentUserId ?? undefined}
          isReadOnly={isReadOnly}
        />
      ) : loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.brand} />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <TouchableOpacity style={styles.transparencyBanner} accessibilityRole="button" accessibilityLabel={t('chat.transparencyHint')}>
            <Text style={styles.transparencyIcon}>ℹ️</Text>
            <Text style={styles.transparencyText}>{t('chat.transparencyHint')}</Text>
          </TouchableOpacity>
          <FlatList
            ref={flatListRef}
            data={visibleMessages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.messageList}
            style={{ flex: 1 }}
            scrollEventThrottle={16}
            onLayout={scrollToBottom}
            onContentSizeChange={scrollToBottom}
            ListFooterComponent={
              <>
                {isMediatorTyping && !isAsyncShared && (
                  <View style={styles.mediatorMessageRow}>
                    <View style={[styles.mediatorBubble, styles.typingBubble]}>
                      <Text style={styles.mediatorSenderName}>{mediatorName}</Text>
                      <Text style={styles.typingText}>{t('chat.mediatorTyping')}</Text>
                    </View>
                  </View>
                )}
                {isAsyncShared && !isMediatorTyping && !isInputDisabledByReferral && (
                  <View style={styles.asyncWaitingContainer}>
                    <Text style={styles.asyncWaitingText}>{t('async.waitingForOther')}</Text>
                  </View>
                )}
              </>
            }
          />
          {suggestions.length > 0 && (
            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionsLabel}>{t('chat.suggestions')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionsList}>
                {suggestions.map((suggestion) => (
                  <TouchableOpacity
                    key={suggestion.id}
                    style={styles.suggestionChip}
                    onPress={() => handleUseSuggestion(suggestion.text)}
                    accessibilityRole="button"
                    accessibilityLabel={suggestion.text}
                  >
                    <Text style={styles.suggestionText}>{suggestion.text}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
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
          {isAsyncShared && !isInputDisabledByReferral && (
            <TouchableOpacity
              style={styles.pauseButton}
              onPress={handlePauseRoom}
              disabled={pauseLoading}
              accessibilityRole="button"
              accessibilityLabel={t('async.pauseButton')}
            >
              <Text style={styles.pauseButtonText}>{t('async.pauseButton')}</Text>
            </TouchableOpacity>
          )}
          {isInputDisabledByReferral && exitReferralHint && (
            <View style={styles.exitReferralContainer}>
              <Text style={styles.exitReferralText}>{exitReferralHint}</Text>
              <View style={styles.exitReferralButtons}>
                <TouchableOpacity
                  style={styles.exitReferralButton}
                  onPress={() => Linking.openURL('https://online-beratung.de')}
                  accessibilityRole="button"
                  accessibilityLabel={t('referral.findCounselor')}
                >
                  <Text style={styles.exitReferralButtonText}>{t('referral.findCounselor')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.exitReferralButtonSecondary}
                  onPress={handlePauseRoom}
                  accessibilityRole="button"
                  accessibilityLabel={t('referral.continueLater')}
                >
                  <Text style={styles.exitReferralButtonSecondaryText}>{t('referral.continueLater')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          <View style={[styles.inputContainer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <TextInput
              testID="sharedchat-input"
              style={styles.input}
              placeholder={t('chat.placeholder')}
              placeholderTextColor={colors.textTertiary}
              value={messageText}
              onChangeText={setMessageText}
              multiline
              editable={!sending && !isReadOnly && !isInputDisabledByReferral}
              accessibilityLabel={t('chat.placeholder')}
            />
            <TouchableOpacity
              testID="sharedchat-send-button"
              style={[
                styles.sendButton,
                (sending || !messageText.trim() || isReadOnly || isInputDisabledByReferral) && styles.sendButtonDisabled,
              ]}
              onPress={handleSendMessage}
              disabled={sending || !messageText.trim() || isReadOnly || isInputDisabledByReferral}
              accessibilityRole="button"
              accessibilityLabel={t('common.send')}
            >
              <Text style={styles.sendButtonText}>{sending ? t('common.sending') : t('common.send')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      {/* DR S4: Process Contract Modal */}
      <ProcessContractModal
        visible={showContractModal}
        roomId={room_id}
        threadId={thread_id}
        language={currentLanguage}
        participantRole={participantRole ?? undefined}
        onConfirmed={() => {
          setContractConfirmed(true);
          setShowContractModal(false);
          // Trigger shared room opening statement from mediator (idempotent — skips if already exists)
          void bootstrapSharedGreetingRequest({
            roomId: room_id,
            threadId: thread_id,
            language: currentLanguage,
          }).catch((err) => console.warn('Shared bootstrap failed (non-blocking):', err));
        }}
        onClose={() => setShowContractModal(false)}
      />
    </KeyboardAvoidingView>
  );
};

const SharedRoomScreen: React.FC<Props> = (props) => {
  const { t } = useTranslation();
  const [boundaryKey, setBoundaryKey] = useState(0);

  return (
    <ScreenErrorBoundary
      key={boundaryKey}
      title={t('errorBoundary.chatTitle')}
      message={t('errorBoundary.chatMessage')}
      retryLabel={t('errorBoundary.retry')}
      onRetry={() => setBoundaryKey((prev) => prev + 1)}
      testIDPrefix="sharedchat"
    >
      <SharedRoomScreenContent {...props} />
    </ScreenErrorBoundary>
  );
};

export default SharedRoomScreen;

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
  asyncBanner: {
    backgroundColor: colors.surfaceMuted,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  asyncBannerTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  asyncBannerText: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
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
  otherMessageRow: { justifyContent: 'flex-start' },
  mediatorMessageRow: { flexDirection: 'row', justifyContent: 'center', marginVertical: 6 },
  messageStack: { maxWidth: '80%', gap: 6 },
  messageBubble: { maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  userBubble: { backgroundColor: colors.userBubble },
  otherBubble: { backgroundColor: colors.otherBubble },
  mediatorBubble: { backgroundColor: colors.mediatorBubble, maxWidth: '85%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  typingBubble: { opacity: 0.9 },
  mediatorSenderName: { fontSize: 12, fontWeight: '600', color: colors.textTertiary, marginBottom: 4, fontStyle: 'italic' },
  messageText: { fontSize: 16, color: colors.textPrimary, lineHeight: 20 },
  userMessageText: { color: colors.userBubbleText },
  mediatorMessageText: { fontSize: 16, color: colors.textPrimary, lineHeight: 20, fontStyle: 'italic' },
  paraphraseBubble: {
    borderLeftWidth: 3,
    borderLeftColor: colors.brandMuted,
  },
  paraphraseHint: {
    fontSize: 11,
    color: colors.brandDark,
    marginBottom: 6,
    fontWeight: '600',
  },
  deescalationHint: {
    fontSize: 11,
    color: colors.warning,
    marginBottom: 6,
    fontWeight: '600',
  },
  typingText: { fontSize: 14, color: colors.textSecondary, fontStyle: 'italic' },
  suggestionsContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.surfaceWarm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  suggestionsLabel: { fontSize: 12, fontWeight: '600', color: colors.textSecondary, marginBottom: 8, paddingHorizontal: 4 },
  suggestionsList: { gap: 8, paddingHorizontal: 4 },
  suggestionChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minHeight: minTouchSize,
  },
  suggestionText: { fontSize: 13, color: colors.textPrimary },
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
  transparencyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.successLight,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.successBorder,
  },
  transparencyIcon: { fontSize: 14 },
  transparencyText: { fontSize: 12, color: colors.success, flex: 1, lineHeight: 16 },
  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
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
  disclaimerBanner: {
    backgroundColor: colors.surfaceWarm,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  disclaimerText: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 18, fontStyle: 'italic' },
  shieldedBanner: {
    backgroundColor: colors.warningLight,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.warningBorder,
  },
  shieldedText: { fontSize: 13, color: colors.warning, textAlign: 'center', lineHeight: 18 },
  pauseButton: {
    alignSelf: 'center',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 4,
  },
  pauseButtonText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  exitReferralContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.warningLight,
    borderTopWidth: 1,
    borderTopColor: colors.warningBorder,
    gap: 10,
  },
  exitReferralText: { fontSize: 13, color: colors.warning, lineHeight: 18, textAlign: 'center' },
  exitReferralButtons: { flexDirection: 'row', gap: 8 },
  exitReferralButton: {
    flex: 1,
    backgroundColor: colors.brand,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  exitReferralButtonText: { color: colors.textInverse, fontSize: 14, fontWeight: '600' },
  exitReferralButtonSecondary: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.brand,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: colors.surface,
    minHeight: 44,
    justifyContent: 'center',
  },
  exitReferralButtonSecondaryText: { color: colors.brand, fontSize: 14, fontWeight: '600' },
  shieldedMediatorBubble: {
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  mediatedHint: {
    fontSize: 11,
    color: colors.textTertiary,
    marginTop: 6,
    fontStyle: 'italic',
  },
  otherDirectBubble: {
    backgroundColor: colors.surfaceMuted,
    borderLeftWidth: 3,
    borderLeftColor: colors.border,
  },
  otherDirectSenderHint: {
    fontSize: 11,
    color: colors.textTertiary,
    fontWeight: '600',
    marginBottom: 4,
  },
  asyncWaitingContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
  },
  asyncWaitingText: {
    fontSize: 13,
    color: colors.textTertiary,
    fontStyle: 'italic',
  },
});
