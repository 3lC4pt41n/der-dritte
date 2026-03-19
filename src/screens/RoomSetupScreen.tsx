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
  Clipboard,
  Share,
} from 'react-native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { type RelationshipType, type RootStackParamList } from '../types';
import { createRoom, getThread } from '../lib/db/rooms';
import { track } from '../lib/analytics';

type RoomSetupScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'RoomSetup'>;

interface Props {
  navigation: RoomSetupScreenNavigationProp;
}

const RoomSetupScreen: React.FC<Props> = ({ navigation }) => {
  const { t } = useTranslation();
  const [roomTitle, setRoomTitle] = useState('');
  const [relationshipType, setRelationshipType] = useState<RelationshipType>('partner');
  const [loading, setLoading] = useState(false);
  const [createdRoom, setCreatedRoom] = useState<{ id: string; invite_code: string } | null>(null);

  const relationshipOptions: Array<{ value: RelationshipType; label: string }> = [
    { value: 'work', label: t('roomSetup.relationshipWork', { defaultValue: 'Arbeit' }) },
    { value: 'friends', label: t('roomSetup.relationshipFriends', { defaultValue: 'Freundschaft' }) },
    { value: 'partner', label: t('roomSetup.relationshipPartner', { defaultValue: 'Partnerschaft' }) },
    { value: 'family', label: t('roomSetup.relationshipFamily', { defaultValue: 'Familie' }) },
  ];

  const handleCreateRoom = async () => {
    setLoading(true);
    try {
      const result = await createRoom(roomTitle || undefined, relationshipType);
      setCreatedRoom({ id: result.id, invite_code: result.invite_code });
      track('room_created', { room_id: result.id, relationship_type: relationshipType });
    } catch (error) {
      Alert.alert(t('common.error'), t('roomSetup.createError'));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleNavigateToRoom = async () => {
    if (!createdRoom) return;
    // Navigate directly to Person A's private room if thread is available
    const privateAThread = await getThread(createdRoom.id, 'private_a');
    if (privateAThread) {
      navigation.navigate('PrivateRoom', { room_id: createdRoom.id, thread_id: privateAThread.id });
    } else {
      navigation.navigate('RoomOverview', { room_id: createdRoom.id });
    }
  };

  const handleCopyInviteCode = () => {
    if (!createdRoom) return;
    Clipboard.setString(createdRoom.invite_code);
    Alert.alert(t('roomSetup.copied'));
  };

  const handleShareInviteCode = async () => {
    if (!createdRoom) return;
    try {
      await Share.share({
        message: t('roomSetup.shareMessage', { code: createdRoom.invite_code }),
      });
    } catch (error) {
      console.error('Share invite code failed:', error);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {!createdRoom ? (
          <View style={styles.form}>
            <Text style={styles.title}>{t('roomSetup.title')}</Text>
            <Text style={styles.subtitle}>{t('roomSetup.subtitle')}</Text>
            <View style={styles.relationshipSection}>
              <Text style={styles.relationshipLabel}>{t('roomSetup.relationshipPrompt', { defaultValue: 'Worum geht es?' })}</Text>
              <View style={styles.relationshipGrid}>
                {relationshipOptions.map((option) => {
                  const selected = relationshipType === option.value;
                  return (
                    <TouchableOpacity
                      key={option.value}
                      style={[styles.relationshipChip, selected && styles.relationshipChipSelected]}
                      onPress={() => setRelationshipType(option.value)}
                      accessibilityRole="button"
                      accessibilityLabel={option.label}
                    >
                      <Text style={[styles.relationshipChipText, selected && styles.relationshipChipTextSelected]}>{option.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            <TextInput
              testID="roomsetup-title-input"
              style={styles.input}
              placeholder={t('roomSetup.titlePlaceholder')}
              placeholderTextColor="#999"
              value={roomTitle}
              onChangeText={setRoomTitle}
              editable={!loading}
              accessibilityLabel={t('roomSetup.titlePlaceholder')}
            />
            <TouchableOpacity
              testID="roomsetup-create-button"
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleCreateRoom}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel={t('roomSetup.createButton')}
            >
              <Text style={styles.buttonText}>{loading ? t('roomSetup.creating') : t('roomSetup.createButton')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.success}>
            <Text style={styles.successTitle}>{t('roomSetup.created')}</Text>
            <View style={styles.codeContainer}>
              <Text style={styles.codeLabel}>{t('roomSetup.inviteCode')}</Text>
              <Text testID="roomsetup-invite-code" style={styles.code}>
                {createdRoom.invite_code}
              </Text>
              <Text style={styles.codeHint}>{t('roomSetup.shareHint')}</Text>
            </View>
            <View style={styles.codeActions}>
              <TouchableOpacity
                testID="roomsetup-copy-code-button"
                style={[styles.actionButton, styles.secondaryButton]}
                onPress={handleCopyInviteCode}
                accessibilityRole="button"
                accessibilityLabel={t('roomSetup.copyCode')}
              >
                <Text style={styles.secondaryButtonText}>{t('roomSetup.copyCode')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="roomsetup-share-code-button"
                style={[styles.actionButton, styles.secondaryButton]}
                onPress={handleShareInviteCode}
                accessibilityRole="button"
                accessibilityLabel={t('roomSetup.shareCode')}
              >
                <Text style={styles.secondaryButtonText}>{t('roomSetup.shareCode')}</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              testID="roomsetup-go-to-room-button"
              style={styles.button}
              onPress={handleNavigateToRoom}
              accessibilityRole="button"
              accessibilityLabel={t('roomSetup.goToRoom')}
            >
              <Text style={styles.buttonText}>{t('roomSetup.goToRoom')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default RoomSetupScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF8' },
  scrollContent: { flexGrow: 1, padding: 20, justifyContent: 'center' },
  form: { gap: 24 },
  title: { fontSize: 28, fontWeight: '600', color: '#2D2D2D', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#666', lineHeight: 22 },
  relationshipSection: { gap: 12 },
  relationshipLabel: { fontSize: 15, fontWeight: '600', color: '#2D2D2D' },
  relationshipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  relationshipChip: {
    width: '48%',
    borderWidth: 1,
    borderColor: '#D8D2C8',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
  },
  relationshipChipSelected: {
    borderColor: '#6B8F71',
    backgroundColor: '#EEF5EE',
  },
  relationshipChipText: { color: '#2D2D2D', fontSize: 15, fontWeight: '500', textAlign: 'center' },
  relationshipChipTextSelected: { color: '#3D6C45', fontWeight: '700' },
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
  success: { alignItems: 'center', gap: 32 },
  successTitle: { fontSize: 24, fontWeight: '600', color: '#6B8F71' },
  codeContainer: { backgroundColor: '#F0EDE8', borderRadius: 12, padding: 24, width: '100%', alignItems: 'center', gap: 12 },
  codeLabel: { fontSize: 14, color: '#666', fontWeight: '500' },
  code: { fontSize: 32, fontWeight: 'bold', color: '#2D2D2D', letterSpacing: 2, fontFamily: 'Menlo' },
  codeHint: { fontSize: 13, color: '#999', marginTop: 8, textAlign: 'center' },
  codeActions: { flexDirection: 'row', gap: 10, width: '100%' },
  actionButton: { flex: 1, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  secondaryButton: { borderWidth: 1, borderColor: '#6B8F71', backgroundColor: '#FFFFFF' },
  secondaryButtonText: { color: '#2D2D2D', fontSize: 14, fontWeight: '600' },
});
