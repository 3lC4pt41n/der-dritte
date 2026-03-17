import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { type RouteProp } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { type RootStackParamList } from '../types';
import { joinRoom, JoinRoomError, normalizeInviteCode, getThread } from '../lib/db/rooms';
import { track } from '../lib/analytics';
import { supabase } from '../lib/supabase';

type JoinRoomScreenRouteProp = RouteProp<RootStackParamList, 'JoinRoom'>;
type JoinRoomScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'JoinRoom'>;

interface Props {
  route: JoinRoomScreenRouteProp;
  navigation: JoinRoomScreenNavigationProp;
}

const JoinRoomScreen: React.FC<Props> = ({ route, navigation }) => {
  const { t } = useTranslation();
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);

  const formatInviteCodeForInput = (value: string): string => normalizeInviteCode(value).toUpperCase();

  const getJoinErrorMessage = (error: unknown): string => {
    if (error instanceof JoinRoomError) {
      switch (error.code) {
        case 'already_joined':
          return t('joinRoom.alreadyJoined');
        case 'own_room':
          return t('joinRoom.ownRoom');
        case 'already_active':
          return t('joinRoom.alreadyActive');
        case 'not_found':
          return t('joinRoom.notFound');
        default:
          return t('joinRoom.genericError');
      }
    }
    return t('joinRoom.genericError');
  };

  useEffect(() => {
    if (route.params?.invite_code) {
      setInviteCode(formatInviteCodeForInput(route.params.invite_code));
    }
  }, [route.params?.invite_code]);

  const handleJoinRoom = async () => {
    const normalizedCode = normalizeInviteCode(inviteCode);
    if (!normalizedCode) {
      Alert.alert(t('common.error'), t('joinRoom.emptyCode'));
      return;
    }
    setLoading(true);
    try {
      const result = await joinRoom(normalizedCode);
      track('room_joined', { room_id: result.id });

      // Navigate directly to Person B's private room if thread is available
      const privateBThread = await getThread(result.id, 'private_b');
      if (privateBThread) {
        // Seed private greeting for Person B (fire-and-forget)
        supabase
          .rpc('seed_private_greeting', {
            p_thread_id: privateBThread.id,
            p_greeting_text: t('chat.privateGreetingB'),
          })
          .then(({ error }) => {
            if (error) console.error('Greeting seed (B) failed:', error);
          });
        navigation.navigate('PrivateRoom', { room_id: result.id, thread_id: privateBThread.id });
      } else {
        // Fallback: thread not yet created (shouldn't happen, but be safe)
        navigation.navigate('RoomOverview', { room_id: result.id });
      }
    } catch (error) {
      Alert.alert(t('common.error'), getJoinErrorMessage(error));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.form}>
          <Text style={styles.title}>{t('joinRoom.title')}</Text>
          <Text style={styles.subtitle}>{t('joinRoom.subtitle')}</Text>
          <TextInput
            testID="joinroom-code-input"
            style={styles.input}
            placeholder={t('joinRoom.codePlaceholder')}
            placeholderTextColor="#999"
            value={inviteCode}
            onChangeText={(value) => setInviteCode(formatInviteCodeForInput(value))}
            editable={!loading}
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel={t('joinRoom.codePlaceholder')}
          />
          <TouchableOpacity
            testID="joinroom-join-button"
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleJoinRoom}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel={t('joinRoom.joinButton')}
          >
            <Text style={styles.buttonText}>{loading ? t('joinRoom.joining') : t('joinRoom.joinButton')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default JoinRoomScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF8' },
  scrollContent: { flexGrow: 1, padding: 20, justifyContent: 'center' },
  form: { gap: 24 },
  title: { fontSize: 28, fontWeight: '600', color: '#2D2D2D', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#666', lineHeight: 22 },
  input: {
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#2D2D2D',
    backgroundColor: '#fff',
  },
  button: { backgroundColor: '#6B8F71', borderRadius: 8, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
