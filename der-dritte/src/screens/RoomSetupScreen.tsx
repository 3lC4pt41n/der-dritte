import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { createRoom } from '../lib/db/rooms';

type RoomSetupScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'RoomSetup'
>;

interface Props {
  navigation: RoomSetupScreenNavigationProp;
}

export const RoomSetupScreen: React.FC<Props> = ({ navigation }) => {
  const [roomTitle, setRoomTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [createdRoom, setCreatedRoom] = useState<{
    room_id: string;
    invite_code: string;
  } | null>(null);

  const handleCreateRoom = async () => {
    setLoading(true);
    try {
      const result = await createRoom(roomTitle || undefined);
      setCreatedRoom({
        room_id: result.room_id,
        invite_code: result.invite_code,
      });
    } catch (error) {
      Alert.alert('Fehler', 'Raum konnte nicht erstellt werden.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleNavigateToRoom = () => {
    if (createdRoom) {
      navigation.navigate('RoomOverview', { room_id: createdRoom.room_id });
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {!createdRoom ? (
          <View style={styles.form}>
            <Text style={styles.title}>Neuen Raum erstellen</Text>
            <Text style={styles.subtitle}>
              Erstelle einen privaten Raum fur deine Meditation
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Raumtitel (optional)"
              placeholderTextColor="#999"
              value={roomTitle}
              onChangeText={setRoomTitle}
              editable={!loading}
            />

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleCreateRoom}
              disabled={loading}
            >
              <Text style={styles.buttonText}>
                {loading ? 'Erstelle...' : 'Raum erstellen'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.success}>
            <Text style={styles.successTitle}>Raum erstellt!</Text>

            <View style={styles.codeContainer}>
              <Text style={styles.codeLabel}>Einladungscode:</Text>
              <Text style={styles.code}>{createdRoom.invite_code}</Text>
              <Text style={styles.codeHint}>
                Teile diesen Code, um andere Person einzuladen
              </Text>
            </View>

            <TouchableOpacity
              style={styles.button}
              onPress={handleNavigateToRoom}
            >
              <Text style={styles.buttonText}>Zum Raum</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAF8',
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
  },
  form: {
    gap: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    lineHeight: 22,
  },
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
  button: {
    backgroundColor: '#6B8F71',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  success: {
    alignItems: 'center',
    gap: 32,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#6B8F71',
  },
  codeContainer: {
    backgroundColor: '#F0EDE8',
    borderRadius: 12,
    padding: 24,
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  codeLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  code: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#2D2D2D',
    letterSpacing: 2,
    fontFamily: 'Menlo',
  },
  codeHint: {
    fontSize: 13,
    color: '#999',
    marginTop: 8,
    textAlign: 'center',
  },
});
