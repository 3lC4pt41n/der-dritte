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
import { type RootStackParamList, type Message } from '../types';
import SafetyBanner from '../components/SafetyBanner';
import ScreenErrorBoundary from '../components/ScreenErrorBoundary';
import { useChatRoom } from '../hooks/useChatRoom';

type PrivateRoomScreenRouteProp = RouteProp<RootStackParamList, 'PrivateRoom'>;

interface Props {
  route: PrivateRoomScreenRouteProp;
}

const PrivateRoomScreenContent: React.FC<Props> = ({ route }) => {
  const { t } = useTranslation();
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
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <View style={styles.banner}>
        <Text style={styles.bannerText}>{t('chat.privateBanner')}</Text>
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
          <View style={styles.inputContainer}>
            <TextInput
              testID="privatechat-input"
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
  mediatorMessageRow: { justifyContent: 'flex-start' },
  messageBubble: { maxWidth: '80%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  userBubble: { backgroundColor: '#6B8F71' },
  mediatorBubble: { backgroundColor: '#F0EDE8' },
  typingBubble: { opacity: 0.9 },
  senderName: { fontSize: 12, fontWeight: '600', color: '#666', marginBottom: 4 },
  messageText: { fontSize: 16, color: '#2D2D2D', lineHeight: 20 },
  userMessageText: { color: '#fff' },
  typingText: { fontSize: 14, color: '#666', fontStyle: 'italic' },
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
