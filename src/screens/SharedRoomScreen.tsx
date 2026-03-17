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
import SafetyBanner from '../components/SafetyBanner';
import ScreenErrorBoundary from '../components/ScreenErrorBoundary';
import { useChatRoom } from '../hooks/useChatRoom';
import { supabase } from '../lib/supabase';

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
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/mediate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          room_id,
          thread_id,
          message: '',
          scope: 'shared',
          action: 'generate_essence',
          language: i18n.language,
        }),
      });

      if (!response.ok) {
        throw new Error(`Manual essence request failed (HTTP ${response.status})`);
      }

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
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <View style={styles.banner}>
        <Text style={styles.bannerText}>{t('chat.sharedBanner')}</Text>
      </View>
      {isReadOnly && (
        <View style={styles.readOnlyBanner}>
          <Text style={styles.readOnlyText}>{getReadOnlyMessage()}</Text>
        </View>
      )}
      {showSafetyBanner && latestSafetyMessageId && <SafetyBanner onDismiss={() => dismissSafetyBanner(latestSafetyMessageId)} />}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#6B8F71" />
        </View>
      ) : (
        <>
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
              isMediatorTyping ? (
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
          <View style={styles.inputContainer}>
            <TextInput
              testID="sharedchat-input"
              style={styles.input}
              placeholder={t('chat.placeholder')}
              placeholderTextColor="#999"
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
  container: { flex: 1, backgroundColor: '#FAFAF8' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  banner: { backgroundColor: '#F0EDE8', borderBottomWidth: 1, borderBottomColor: '#E8E5E0', paddingHorizontal: 16, paddingVertical: 12 },
  bannerText: { fontSize: 13, color: '#666', textAlign: 'center', fontWeight: '500', lineHeight: 18 },
  readOnlyBanner: {
    backgroundColor: '#F5E6E0',
    borderBottomWidth: 1,
    borderBottomColor: '#E8D1C8',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  readOnlyText: { fontSize: 13, color: '#8A4B3C', textAlign: 'center', lineHeight: 18, fontWeight: '500' },
  messageList: { paddingHorizontal: 12, paddingVertical: 12 },
  messageRow: { flexDirection: 'row', marginVertical: 6 },
  userMessageRow: { justifyContent: 'flex-end' },
  otherMessageRow: { justifyContent: 'flex-start' },
  mediatorMessageRow: { flexDirection: 'row', justifyContent: 'center', marginVertical: 6 },
  messageStack: { maxWidth: '80%', gap: 6 },
  messageBubble: { maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  userBubble: { backgroundColor: '#6B8F71' },
  otherBubble: { backgroundColor: '#E8E5E0' },
  mediatorBubble: { backgroundColor: '#F0EDE8', maxWidth: '85%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  typingBubble: { opacity: 0.9 },
  mediatorSenderName: { fontSize: 12, fontWeight: '600', color: '#999', marginBottom: 4, fontStyle: 'italic' },
  messageText: { fontSize: 16, color: '#2D2D2D', lineHeight: 20 },
  userMessageText: { color: '#fff' },
  mediatorMessageText: { fontSize: 16, color: '#2D2D2D', lineHeight: 20, fontStyle: 'italic' },
  paraphraseBubble: {
    borderLeftWidth: 3,
    borderLeftColor: '#A8C5AE',
  },
  paraphraseHint: {
    fontSize: 11,
    color: '#5A7D60',
    marginBottom: 6,
    fontWeight: '600',
  },
  deescalationHint: {
    fontSize: 11,
    color: '#7A6A4E',
    marginBottom: 6,
    fontWeight: '600',
  },
  typingText: { fontSize: 14, color: '#666', fontStyle: 'italic' },
  suggestionsContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F5F3F1',
    borderTopWidth: 1,
    borderTopColor: '#E8E5E0',
  },
  suggestionsLabel: { fontSize: 12, fontWeight: '600', color: '#666', marginBottom: 8, paddingHorizontal: 4 },
  suggestionsList: { gap: 8, paddingHorizontal: 4 },
  suggestionChip: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  suggestionText: { fontSize: 13, color: '#2D2D2D' },
  manualEssenceContainer: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  manualEssenceButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#EAF4EC',
    borderWidth: 1,
    borderColor: '#BFD9C3',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  manualEssenceButtonText: {
    color: '#2D2D2D',
    fontSize: 13,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#E8E5E0',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#2D2D2D',
    backgroundColor: '#fff',
    maxHeight: 100,
  },
  sendButton: {
    backgroundColor: '#6B8F71',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: { opacity: 0.5 },
  sendButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});
