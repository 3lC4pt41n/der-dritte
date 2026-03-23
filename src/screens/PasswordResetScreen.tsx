import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { getErrorMessage } from '../lib/errors';
import type { RootStackParamList } from '../types';

type PasswordResetNavigationProp = NativeStackNavigationProp<RootStackParamList, 'PasswordReset'>;

const PasswordResetScreen = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<PasswordResetNavigationProp>();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleResetPassword = async () => {
    setError('');

    if (newPassword.length < 6) {
      setError(t('passwordReset.tooShort'));
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(t('passwordReset.mismatch'));
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;

      Alert.alert(t('passwordReset.successTitle'), t('passwordReset.successMessage'), [
        {
          text: t('common.ok'),
          onPress: () => {
            if (navigation.canGoBack()) {
              navigation.goBack();
            }
          },
        },
      ]);
    } catch (err: unknown) {
      setError(getErrorMessage(err, t('auth.error')));
    } finally {
      setLoading(false);
    }
  };

  const isValid = newPassword.length >= 6 && confirmPassword.length > 0;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('passwordReset.title')}</Text>
          <Text style={styles.subtitle}>{t('passwordReset.subtitle')}</Text>
        </View>

        <View style={styles.form}>
          <TextInput
            testID="reset-new-password-input"
            style={styles.input}
            placeholder={t('passwordReset.newPassword')}
            placeholderTextColor="#B8B5B0"
            value={newPassword}
            onChangeText={setNewPassword}
            editable={!loading}
            secureTextEntry
            autoFocus
            accessibilityLabel={t('passwordReset.newPassword')}
          />

          <TextInput
            testID="reset-confirm-password-input"
            style={styles.input}
            placeholder={t('passwordReset.confirmPassword')}
            placeholderTextColor="#B8B5B0"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            editable={!loading}
            secureTextEntry
            accessibilityLabel={t('passwordReset.confirmPassword')}
          />

          {error && (
            <Text testID="reset-error-text" style={styles.error}>
              {error}
            </Text>
          )}

          <TouchableOpacity
            testID="reset-submit-button"
            style={[styles.button, !isValid && styles.buttonDisabled]}
            onPress={handleResetPassword}
            disabled={!isValid || loading}
            accessibilityRole="button"
            accessibilityLabel={t('passwordReset.save')}
          >
            {loading ? <ActivityIndicator color="#FAFAF8" /> : <Text style={styles.buttonText}>{t('passwordReset.save')}</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF8' },
  content: { flex: 1, padding: 24, justifyContent: 'center' },
  header: { marginBottom: 48, alignItems: 'center' },
  title: { fontSize: 24, fontWeight: '600', color: '#2D2D2D', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#8B8B8B', textAlign: 'center', lineHeight: 20 },
  form: { marginBottom: 32 },
  input: {
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#2D2D2D',
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  error: { color: '#C85A54', fontSize: 13, marginBottom: 16, lineHeight: 18 },
  button: { backgroundColor: '#6B8F71', borderRadius: 8, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#FAFAF8', fontSize: 16, fontWeight: '600' },
});

export default PasswordResetScreen;
