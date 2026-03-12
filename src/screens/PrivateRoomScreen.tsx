import React, { useState, useEffect, useRef } from 'react';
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
import { type RootStackParamList, type Message, type RoomStatus } from '../types';
import { sendMessage, getMessages, subscribeToMessages } from '../lib/db/messages';
import { getRoom } from '../lib/db/rooms';
import { supabase } from '../lib/supabase';
import { canSendMessage, consumeToken } from '../lib/purchases';
import SafetyBanner from '../components/SafetyBanner';

type PrivateRoomScreenRouteProp = RouteProp<RootStackParamList, 'PrivateRoom'>;

interface Props {
  route: PrivateRoomScreenRouteProp;
}

const PrivateRoomScreen: React.FC<Props> = ({ route }) => {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { room_id, thread_id } = route.params;
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isMediatorTyping, setIsMediatorTyping] = useState(false);
  const [roomStatus, setRoomStatus] = useState<RoomStatus | null>(null);
  const [dismissedSafetyMessageId, setDismissedSafetyMessageId] = useState<string | null>(null);
  const flatListRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    loadMessages();
  }, [thread_id]);

  useEffect(() => {
    setDismissedSafetyMessageId(null);
  }, [thread_id]);

  useEffect(() => {
    loadRoomStatus();
  }, [room_id]);

  useEffect(() => {
    const channel = supabase
      .channel(`room-status-private:${room_id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${room_id}`,
        },
        (payload) => {
          const nextStatus = (payload.new as { status?: RoomStatus }).status;
          if (nextStatus) {
            setRoomStatus(nextStatus);
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room_id]);

  useEffect(() => {
    const unsubscribe = subscribeToMessages(thread_id, (newMessage) => {
      setMessages((prev) => {
        if (prev.some((msg) => msg.id === newMessage.id)) return prev;

        const optimisticIndex = prev.findIndex(
          (msg) =>
            msg.id.startsWith('temp-') &&
            msg.sender_type === 'user' &&
            msg.sender_user_id === newMessage.sender_user_id &&
            msg.content === newMessage.content,
        );

        if (optimisticIndex !== -1) {
          const next = [...prev];
          next[optimisticIndex] = newMessage;
          return next;
        }

        return [...prev, newMessage];
      });
      if (newMessage.sender_type === 'mediator') {
        setIsMediatorTyping(false);
      }
      setTimeout(() => flatListRef.current?.scrollToEnd(), 100);
    });
    return () => unsubscribe();
  }, [thread_id]);

  const loadMessages = async () => {
    try {
      setLoading(true);
      setIsMediatorTyping(false);
      const msgs = await getMessages(thread_id);
      setMessages(msgs);
      setTimeout(() => flatListRef.current?.scrollToEnd(), 100);
    } catch (error) {
      Alert.alert(t('common.error'), t('chat.loadError'));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const loadRoomStatus = async () => {
    try {
      const room = await getRoom(room_id);
      setRoomStatus(room.status);
    } catch (error) {
      console.error('Room status could not be loaded:', error);
    }
  };

  const isReadOnly = roomStatus === 'waiting' || roomStatus === 'paused' || roomStatus === 'closed';

  const getLatestSafetyMessageId = (): string | null => {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const metadata = messages[index].metadata as { safety_flag?: unknown } | null | undefined;
      if (metadata?.safety_flag === true) {
        return messages[index].id;
      }
    }
    return null;
  };

  const latestSafetyMessageId = getLatestSafetyMessageId();
  const showSafetyBanner = Boolean(latestSafetyMessageId) && latestSafetyMessageId !== dismissedSafetyMessageId;

  const getReadOnlyMessage = (): string => {
    switch (roomStatus) {
      case 'paused':
        return t('chat.readOnlyPaused');
      case 'closed':
        return t('chat.readOnlyClosed');
      default:
        return t('chat.readOnlyWaiting');
    }
  };

  const handleSendMessage = async () => {
    if (isReadOnly) {
      Alert.alert(t('common.error'), getReadOnlyMessage());
      return;
    }
    if (!messageText.trim()) return;
    const userMessage = messageText.trim();
    let messagePersisted = false;
    let optimisticMessageId: string | null = null;

    // Token check
    const access = await canSendMessage();
    if (!access.allowed) {
      Alert.alert(t('paywall.noTokens'), '', [
        { text: t('paywall.buyMore'), onPress: () => navigation.navigate('Paywall') },
        { text: t('common.back'), style: 'cancel' },
      ]);
      return;
    }

    setMessageText('');
    setSending(true);
    try {
      // Get current user
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      optimisticMessageId = `temp-${Date.now()}`;
      const optimisticMessage: Message = {
        id: optimisticMessageId,
        thread_id,
        sender_type: 'user',
        sender_user_id: user.id,
        content: userMessage,
        metadata: { optimistic: true },
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticMessage]);
      setTimeout(() => flatListRef.current?.scrollToEnd(), 100);

      // Send message to DB
      const savedUserMessage = await sendMessage(thread_id, userMessage, 'user', user.id);
      setMessages((prev) => {
        const withoutOptimistic = optimisticMessageId ? prev.filter((msg) => msg.id !== optimisticMessageId) : prev;

        if (withoutOptimistic.some((msg) => msg.id === savedUserMessage.id)) {
          return withoutOptimistic;
        }

        return [...withoutOptimistic, savedUserMessage];
      });
      messagePersisted = true;
      setIsMediatorTyping(true);
      setTimeout(() => flatListRef.current?.scrollToEnd(), 100);

      // Get JWT for edge function call
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;

      // Call mediation endpoint
      const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/mediate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ room_id, thread_id, message: userMessage, scope: 'private' }),
      });
      if (!response.ok) throw new Error('API request failed');

      // Charge only after mediation succeeded.
      const consumed = await consumeToken();
      if (!consumed) {
        console.warn('Token could not be consumed after successful mediation');
      }
    } catch (error) {
      setIsMediatorTyping(false);
      Alert.alert(t('common.error'), t('chat.sendError'));
      console.error(error);
      if (!messagePersisted) {
        if (optimisticMessageId) {
          setMessages((prev) => prev.filter((msg) => msg.id !== optimisticMessageId));
        }
        setMessageText(userMessage);
      }
    } finally {
      setSending(false);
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
      {showSafetyBanner && latestSafetyMessageId && <SafetyBanner onDismiss={() => setDismissedSafetyMessageId(latestSafetyMessageId)} />}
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
            />
            <TouchableOpacity
              testID="privatechat-send-button"
              style={[styles.sendButton, (sending || isReadOnly) && styles.sendButtonDisabled]}
              onPress={handleSendMessage}
              disabled={sending || !messageText.trim() || isReadOnly}
            >
              <Text style={styles.sendButtonText}>{sending ? t('common.sending') : t('common.send')}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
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
