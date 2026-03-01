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
  ScrollView,
} from 'react-native';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../types';
import { sendMessage, getMessages, subscribeToMessages } from '../lib/db/messages';
import { supabase } from '../lib/supabase';

type SharedRoomScreenRouteProp = RouteProp<RootStackParamList, 'SharedRoom'>;

interface Props {
  route: SharedRoomScreenRouteProp;
}

interface Message {
  id: string;
  thread_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: 'user' | 'mediator' | 'other_participant';
  content: string;
  created_at: string;
}

interface MediatorSuggestion {
  id: string;
  text: string;
}

export const SharedRoomScreen: React.FC<Props> = ({ route }) => {
  const { room_id, thread_id } = route.params;
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [suggestions, setSuggestions] = useState<MediatorSuggestion[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const flatListRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    getCurrentUser();
    loadMessages();
  }, [thread_id]);

  useEffect(() => {
    const unsubscribe = subscribeToMessages(thread_id, (newMessages) => {
      setMessages(newMessages);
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
    setSuggestions([]);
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
            scope: 'shared',
          }),
        }
      );

      if (!response.ok) {
        throw new Error('API request failed');
      }

      const data = await response.json();
      if (data.suggestions && Array.isArray(data.suggestions)) {
        setSuggestions(
          data.suggestions.map((text: string, idx: number) => ({
            id: `${idx}`,
            text,
          }))
        );
      }
    } catch (error) {
      Alert.alert('Fehler', 'Nachricht konnte nicht gesendet werden.');
      console.error(error);
      setMessageText(userMessage); // Restore text on error
    } finally {
      setSending(false);
    }
  };

  const handleUseSuggestion = (suggestionText: string) => {
    setMessageText(suggestionText);
    setSuggestions([]);
  };

  const renderMessage: ListRenderItem<Message> = ({ item }) => {
    const isMediator = item.sender_role === 'mediator';
    const isUserOwn = item.sender_id === currentUserId;

    if (isMediator) {
      return (
        <View style={styles.mediatorMessageRow}>
          <View style={styles.mediatorBubble}>
            <Text style={styles.mediatorSenderName}>{item.sender_name}</Text>
            <Text style={styles.mediatorMessageText}>{item.content}</Text>
          </View>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.messageRow,
          isUserOwn ? styles.userMessageRow : styles.otherMessageRow,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            isUserOwn ? styles.userBubble : styles.otherBubble,
          ]}
        >
          {!isUserOwn && (
            <Text style={styles.senderName}>{item.sender_name}</Text>
          )}
          <Text
            style={[
              styles.messageText,
              isUserOwn && styles.userMessageText,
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
          Gemeinsamer Raum. Der Dritte moderiert.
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
            scrollEventThrottle={16}
          />

          {suggestions.length > 0 && (
            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionsLabel}>
                Vorschläge zum Umformulieren:
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.suggestionsList}
              >
                {suggestions.map((suggestion) => (
                  <TouchableOpacity
                    key={suggestion.id}
                    style={styles.suggestionChip}
                    onPress={() => handleUseSuggestion(suggestion.text)}
                  >
                    <Text style={styles.suggestionText}>
                      {suggestion.text}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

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
  otherMessageRow: {
    justifyContent: 'flex-start',
  },
  mediatorMessageRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginVertical: 6,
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
  otherBubble: {
    backgroundColor: '#E8E5E0',
  },
  mediatorBubble: {
    backgroundColor: '#F0EDE8',
    maxWidth: '85%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  senderName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  mediatorSenderName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#999',
    marginBottom: 4,
    fontStyle: 'italic',
  },
  messageText: {
    fontSize: 16,
    color: '#2D2D2D',
    lineHeight: 20,
  },
  userMessageText: {
    color: '#fff',
  },
  mediatorMessageText: {
    fontSize: 16,
    color: '#2D2D2D',
    lineHeight: 20,
    fontStyle: 'italic',
  },
  suggestionsContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F5F3F1',
    borderTopWidth: 1,
    borderTopColor: '#E8E5E0',
  },
  suggestionsLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  suggestionsList: {
    gap: 8,
    paddingHorizontal: 4,
  },
  suggestionChip: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  suggestionText: {
    fontSize: 13,
    color: '#2D2D2D',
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
