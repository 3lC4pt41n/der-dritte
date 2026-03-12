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
  ScrollView,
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

type SharedRoomScreenRouteProp = RouteProp<RootStackParamList, 'SharedRoom'>;

interface Props {
  route: SharedRoomScreenRouteProp;
}

interface MediatorSuggestion {
  id: string;
  text: string;
}

const SharedRoomScreen: React.FC<Props> = ({ route }) => {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { room_id, thread_id } = route.params;
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isMediatorTyping, setIsMediatorTyping] = useState(false);
  const [suggestions, setSuggestions] = useState<MediatorSuggestion[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [roomStatus, setRoomStatus] = useState<RoomStatus | null>(null);
  const [dismissedSafetyMessageId, setDismissedSafetyMessageId] = useState<string | null>(null);
  const flatListRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    getCurrentUser();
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
      .channel(`room-status-shared:${room_id}`)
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

  const getCurrentUser = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    setCurrentUserId(user?.id || null);
  };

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
    setSuggestions([]);
    setSending(true);
    try {
      // Get current user
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      setCurrentUserId((prev) => prev || user.id);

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
        body: JSON.stringify({ room_id, thread_id, message: userMessage, scope: 'shared' }),
      });
      if (!response.ok) throw new Error('API request failed');
      const data: { suggested_rewrites?: string[] } = await response.json();
      if (Array.isArray(data.suggested_rewrites)) {
        setSuggestions(data.suggested_rewrites.map((text: string, idx: number) => ({ id: `${idx}`, text })));
      }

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

  const handleUseSuggestion = (suggestionText: string) => {
    setMessageText(suggestionText);
    setSuggestions([]);
  };

  const renderMessage: ListRenderItem<Message> = ({ item }) => {
    const isMediator = item.sender_type === 'mediator';
    const isUserOwn = item.sender_user_id === currentUserId;
    if (isMediator) {
      return (
        <View style={styles.mediatorMessageRow}>
          <View style={styles.mediatorBubble}>
            <Text style={styles.mediatorSenderName}>Der Dritte</Text>
            <Text style={styles.mediatorMessageText}>{item.content}</Text>
          </View>
        </View>
      );
    }
    return (
      <View style={[styles.messageRow, isUserOwn ? styles.userMessageRow : styles.otherMessageRow]}>
        <View style={[styles.messageBubble, isUserOwn ? styles.userBubble : styles.otherBubble]}>
          <Text style={[styles.messageText, isUserOwn && styles.userMessageText]}>{item.content}</Text>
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
            scrollEventThrottle={16}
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
                  <TouchableOpacity key={suggestion.id} style={styles.suggestionChip} onPress={() => handleUseSuggestion(suggestion.text)}>
                    <Text style={styles.suggestionText}>{suggestion.text}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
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
            />
            <TouchableOpacity
              testID="sharedchat-send-button"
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
  messageBubble: { maxWidth: '80%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  userBubble: { backgroundColor: '#6B8F71' },
  otherBubble: { backgroundColor: '#E8E5E0' },
  mediatorBubble: { backgroundColor: '#F0EDE8', maxWidth: '85%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  typingBubble: { opacity: 0.9 },
  senderName: { fontSize: 12, fontWeight: '600', color: '#666', marginBottom: 4 },
  mediatorSenderName: { fontSize: 12, fontWeight: '600', color: '#999', marginBottom: 4, fontStyle: 'italic' },
  messageText: { fontSize: 16, color: '#2D2D2D', lineHeight: 20 },
  userMessageText: { color: '#fff' },
  mediatorMessageText: { fontSize: 16, color: '#2D2D2D', lineHeight: 20, fontStyle: 'italic' },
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
