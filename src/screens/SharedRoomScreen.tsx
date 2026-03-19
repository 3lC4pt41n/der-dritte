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
  Platform,
  ActivityIndicator,
  type ListRenderItem,
  ScrollView,
} from 'react-native';
import { type RouteProp, useNavigation } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { type RootStackParamList, type Message } from '../types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, minTouchSize } from '../theme';
import SafetyBanner from '../components/SafetyBanner';
import ScreenErrorBoundary from '../components/ScreenErrorBoundary';
import { useChatRoom } from '../hooks/useChatRoom';
import { requestManualEssence } from '../services/mediation';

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
    currentUserId,
    readOnlyReason,
    isReadOnly,
    transitionMode,
    showSafetyBanner,
    latestSafetyMessageId,
    dismissSafetyBanner,
    sendMessage,
  } = useChatRoom({
    roomId: room_id,
    threadId: thread_id,
    scope: 'shared',
  });

  const [suggestions, setSuggestions] = useState<MediatorSuggestion[]>([]);
  const [manualEssenceLoading, setManualEssenceLoading] = useState(false);
  const flatListRef = useRef<FlatList<Message>>(null);
  const isAsyncShared = transitionMode === 'ASYNC_SHARED';

  const visibleMessages = useMemo(() => {
    return messages.filter((messageItem) => {
      // Hide machine translation helper messages; shared room should stay mediator-led.
      if (isTranslationMediatorMessage(messageItem)) return false;

      // Show only own user messages. Foreign user messages are intentionally hidden.
      if (messageItem.sender_type === 'user') {
        return messageItem.sender_user_id === currentUserId;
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

  const renderMessage: ListRenderItem<Message> = ({ item }) => {
    const isMediator = item.sender_type === 'mediator';
    const isUserOwn = item.sender_user_id === currentUserId;
    const showDeescalationHint = isBilingualDeescalationMessage(item);
    const showParaphraseHint = isParaphraseMessage(item);

    if (isMediator) {
      return (
        <View style={styles.mediatorMessageRow}>
          <View style={[styles.mediatorBubble, showParaphraseHint && styles.paraphraseBubble]}>
            <Text style={styles.mediatorSenderName}>Der Dritte</Text>
            {showParaphraseHint && <Text style={styles.paraphraseHint}>{t('chat.paraphraseHint')}</Text>}
            {showDeescalationHint && <Text style={styles.deescalationHint}>{t('chat.deescalatedHint')}</Text>}
            <Text style={styles.mediatorMessageText}>{item.content}</Text>
          </View>
        </View>
      );
    }
    return (
      <View style={[styles.messageRow, isUserOwn ? styles.userMessageRow : styles.otherMessageRow]}>
        <View style={styles.messageStack}>
          <View style={[styles.messageBubble, isUserOwn ? styles.userBubble : styles.otherBubble]}>
            <Text style={[styles.messageText, isUserOwn && styles.userMessageText]}>{item.content}</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 30} style={styles.container}>
      <View style={styles.banner}>
        <Text style={styles.bannerText}>{t('chat.sharedBanner')}</Text>
      </View>
      {isAsyncShared && (
        <View style={styles.asyncBanner}>
          <Text style={styles.asyncBannerTitle}>{t('chat.asyncTitle', { defaultValue: 'Versetzter gemeinsamer Raum' })}</Text>
          <Text style={styles.asyncBannerText}>
            {t('chat.asyncDescription', {
              defaultValue:
                'Die Antworten laufen hier versetzt. Nutzt den Raum eher wie einen sorgfaeltig gefuehrten Austausch als wie einen Live-Chat.',
            })}
          </Text>
        </View>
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
            scrollEventThrottle={16}
            onLayout={scrollToBottom}
            onContentSizeChange={scrollToBottom}
            ListFooterComponent={
              isMediatorTyping && !isAsyncShared ? (
                <View style={styles.mediatorMessageRow}>
                  <View style={[styles.mediatorBubble, styles.typingBubble]}>
                    <Text style={styles.mediatorSenderName}>Der Dritte</Text>
                    <Text style={styles.typingText}>{t('chat.mediatorTyping')}</Text>
                  </View>
                </View>
              ) : null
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
          <View style={[styles.inputContainer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <TextInput
              testID="sharedchat-input"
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
              testID="sharedchat-send-button"
              style={[styles.sendButton, (sending || isReadOnly) && styles.sendButtonDisabled]}
              onPress={handleSendMessage}
              disabled={sending || !messageText.trim() || isReadOnly}
              accessibilityRole="button"
              accessibilityLabel={t('common.send')}
            >
              <Text style={styles.sendButtonText}>{sending ? t('common.sending') : t('common.send')}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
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
});
