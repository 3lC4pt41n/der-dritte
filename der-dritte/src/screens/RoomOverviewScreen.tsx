import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList, RoomWithParticipants, ParticipantRole } from '../types';
import { getRoom, getMyRole } from '../lib/db/rooms';
import { supabase } from '../lib/supabase';

type RoomOverviewScreenRouteProp = RouteProp<RootStackParamList, 'RoomOverview'>;
type RoomOverviewScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'RoomOverview'
>;

interface Props {
  route: RoomOverviewScreenRouteProp;
  navigation: RoomOverviewScreenNavigationProp;
}

export default function RoomOverviewScreen({ route, navigation }: Props) {
  const { room_id } = route.params;
  const [room, setRoom] = useState<RoomWithParticipants | null>(null);
  const [myRole, setMyRole] = useState<ParticipantRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRoomData();
  }, [room_id]);

  // Realtime: Room status changes
  useEffect(() => {
    const channel = supabase
      .channel(`room-overview:${room_id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${room_id}`,
        },
        () => {
          loadRoomData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room_id]);

  const loadRoomData = async () => {
    try {
      setLoading(true);
      const [roomData, role] = await Promise.all([
        getRoom(room_id),
        getMyRole(room_id),
      ]);
      setRoom(roomData);
      setMyRole(role);
    } catch (error) {
      Alert.alert('Fehler', 'Raum konnte nicht geladen werden.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // Finde den richtigen privaten Thread basierend auf der Rolle
  const getPrivateThreadId = (): string | null => {
    if (!room || !myRole) return null;
    const scope = myRole === 'participant_a' ? 'private_a' : 'private_b';
    const thread = room.threads.find((t) => t.scope === scope);
    return thread?.id || null;
  };

  const getSharedThreadId = (): string | null => {
    if (!room) return null;
    const thread = room.threads.find((t) => t.scope === 'shared');
    return thread?.id || null;
  };

  // Finde den Namen der anderen Person
  const getOtherParticipantName = (): string | null => {
    if (!room || !myRole) return null;
    const otherRole = myRole === 'participant_a' ? 'participant_b' : 'participant_a';
    const other = room.participants.find((p) => p.role === otherRole);
    return other?.profile?.display_name || null;
  };

  const handleNavigateToPrivateRoom = () => {
    const threadId = getPrivateThreadId();
    if (!threadId) {
      Alert.alert('Fehler', 'Privater Thread nicht gefunden.');
      return;
    }
    navigation.navigate('PrivateRoom', { room_id, thread_id: threadId });
  };

  const handleNavigateToSharedRoom = () => {
    const threadId = getSharedThreadId();
    if (!threadId) {
      Alert.alert('Fehler', 'Gemeinsamer Thread nicht gefunden.');
      return;
    }
    navigation.navigate('SharedRoom', { room_id, thread_id: threadId });
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#6B8F71" />
      </View>
    );
  }

  if (!room) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Raum nicht gefunden</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {room.status === 'waiting' ? (
        <View style={styles.waitingContainer}>
          <Text style={styles.title}>
            {room.title || 'Dein Raum'}
          </Text>

          <View style={styles.waitingBox}>
            <Text style={styles.waitingText}>
              Warte auf die andere Person...
            </Text>
            <Text style={styles.inviteCodeLabel}>Einladungscode:</Text>
            <Text style={styles.inviteCode}>{room.invite_code}</Text>
            <Text style={styles.inviteHint}>
              Teile diesen Code mit der anderen Person
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.activeContainer}>
          <Text style={styles.title}>
            {room.title || 'Dein Raum'}
          </Text>

          {getOtherParticipantName() && (
            <View style={styles.participantInfo}>
              <Text style={styles.participantLabel}>
                Mit: {getOtherParticipantName()}
              </Text>
            </View>
          )}

          <View style={styles.cardsContainer}>
            <TouchableOpacity
              style={styles.card}
              onPress={handleNavigateToPrivateRoom}
              activeOpacity={0.8}
            >
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>Dein privater Raum</Text>
                <Text style={styles.cardDescription}>
                  Nur zwischen dir und Der Dritte.{'\n'}
                  Nichts hiervon geht ungefiltert weiter.
                </Text>
              </View>
              <Text style={styles.cardArrow}>→</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.card}
              onPress={handleNavigateToSharedRoom}
              activeOpacity={0.8}
            >
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>Gemeinsamer Raum</Text>
                <Text style={styles.cardDescription}>
                  Moderiert von Der Dritte.{'\n'}
                  Hier kommt ihr zusammen.
                </Text>
              </View>
              <Text style={styles.cardArrow}>→</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAF8',
  },
  content: {
    flexGrow: 1,
    padding: 20,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAF8',
  },
  errorText: {
    fontSize: 16,
    color: '#2D2D2D',
  },
  title: {
    fontSize: 28,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 24,
  },
  waitingContainer: {
    gap: 32,
  },
  waitingBox: {
    backgroundColor: '#F0EDE8',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    gap: 16,
  },
  waitingText: {
    fontSize: 16,
    color: '#2D2D2D',
    fontWeight: '500',
  },
  inviteCodeLabel: {
    fontSize: 13,
    color: '#999',
    fontWeight: '500',
  },
  inviteCode: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#2D2D2D',
    letterSpacing: 2,
  },
  inviteHint: {
    fontSize: 13,
    color: '#999',
    textAlign: 'center',
  },
  activeContainer: {
    gap: 24,
  },
  participantInfo: {
    backgroundColor: '#F0EDE8',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
  },
  participantLabel: {
    fontSize: 14,
    color: '#2D2D2D',
    fontWeight: '500',
  },
  cardsContainer: {
    gap: 16,
    marginTop: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2D2D2D',
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 13,
    color: '#999',
    lineHeight: 18,
  },
  cardArrow: {
    fontSize: 24,
    color: '#6B8F71',
    marginLeft: 12,
  },
});
