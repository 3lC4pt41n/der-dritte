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
  ListRenderItem,
} from 'react-native';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../types';
import { sendMessage, getMessages, subscribeToMessages } from '../lib/db/messages';

type PrivateRoomScreenRouteProp = RouteProp<RootStackParamList, 'PrivateRoom'>;

interface Props {
  route: PrivateRoomScreenRouteProp;
}

interface Message {
  id: string;
  thread_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: 'user' | 'mediator';
  content: string;
  created_at: string;
}

export const PrivateRoomScreen: React.FC<Props> = ({ route }) => {
  const { room_id, thread_id } = route.params;
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    loadMessages();
  }, [thread_id]);

  useEffect(() => {
    const unsubscribe = subscribeToMessages(thread_id, (newMessages) => {
      setMessages(newMessages);
      setTimeout(() => flatListRef.current?.scrollToEnd(), 100);
    });

    return () => unsubscribe();
  }, [thread_id]);

  const loadMessages = async () => {
    try {
      setLoading(true);
      const msgs = await getMessages(thread_id);
      setMessages(msgs);
      setTimeout(() => flatListRef.current?.scrollToEnd(), 100);
    } catch (error) {
      Alert.alert('Fehler', 'Nachrichten konnten nicht geladen werden.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!messageText.trim()) return;

    const userMessage = messageText.trim();
    setMessageText('');
    setSending(true);

    try {
      // Save user message
      await sendMessage({
        thread_id,
        content: userMessage,
      });

      // Call mediation API
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_API_URL}/api/mediate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            room_id,
            thread_id,
            message: userMessage,
            scope: 'private',
          }),
        }
      );

      if (!response.ok) {
        throw new Error('API request failed');
      }

      // Mediator response is automatically saved via realtime subscription
    } catch (error) {
      Alert.alert('Fehler', 'Nachricht konnte nicht gesendet werden.');
      console.error(error);
      setMessageText(userMessage); // Restore text on error
    } finally {
      setSending(false);
    }
  };

  const renderMessage: ListRenderItem<Message> = ({ item }) => {
    const isMediator = item.sender_role === 'mediator';
    const isUser = item.sender_role === 'user';

    return (
      <View
        style={[
          styles.messageRow,
          isUser && styles.userMessageRow,
          isMediator && styles.mediatorMessageRow,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            isUser && styles.userBubble,
            isMediator && styles.mediatorBubble,
          ]}
        >
          {isMediator && (
            <Text style={styles.senderName}>{item.sender_name}</Text>
          )}
          <Text
            style={[
              styles.messageText,
              isUser && styles.userMessageText,
            ]}
          >
            {item.content}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          Dein privater Raum. Nichts hiervon geht ungefiltert weiter.
        </Text>
      </View>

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
          />

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Deine Nachricht..."
              placeholderTextColor="#999"
              value={messageText}
              onChangeText={setMessageText}
              multiline
              editable={!sending}
            />
            <TouchableOpacity
              style={[styles.sendButton, sending && styles.sendButtonDisabled]}
              onPress={handleSendMessage}
              disabled={sending || !messageText.trim()}
            >
              <Text style={styles.sendButtonText}>
                {sending ? '...' : 'Senden'}
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAF8',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  banner: {
    backgroundColor: '#F0EDE8',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E5E0',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bannerText: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
    fontWeight: '500',
    lineHeight: 18,
  },
  messageList: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  messageRow: {
    flexDirection: 'row',
    marginVertical: 6,
  },
  userMessageRow: {
    justifyContent: 'flex-end',
  },
  mediatorMessageRow: {
    justifyContent: 'flex-start',
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  userBubble: {
    backgroundColor: '#6B8F71',
  },
  mediatorBubble: {
    backgroundColor: '#F0EDE8',
  },
  senderName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 16,
    color: '#2D2D2D',
    lineHeight: 20,
  },
  userMessageText: {
    color: '#fff',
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
  sendButtonDisabled: {
    opacity: 0.5,
  },
  sendButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
