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
import { resolveSupportedLanguage, supabase } from '../lib/supabase';
import { getErrorMessage } from '../lib/errors';
import { track } from '../lib/analytics';
import type { RootStackParamList } from '../types';

type AuthMode = 'login' | 'signup';

type AuthScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Auth'>;

const AuthScreen = () => {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAuth = async () => {
    setError('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        track('login_success');
      } else {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              display_name: displayName,
              language: resolveSupportedLanguage(i18n.language),
            },
          },
        });
        if (signUpError) throw signUpError;
        track('signup_success');
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err, t('auth.error')));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setError(t('auth.resetEnterEmail'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: 'derdritte://reset-password',
      });
      if (resetError) throw resetError;
      Alert.alert(t('auth.resetSentTitle'), t('auth.resetSentMessage'));
    } catch (err: unknown) {
      setError(getErrorMessage(err, t('auth.error')));
    } finally {
      setLoading(false);
    }
  };

  const isValid = email.length > 0 && password.length > 0 && (mode === 'login' || displayName.length > 0);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('auth.title')}</Text>
          <Text style={styles.subtitle}>{t('auth.subtitle')}</Text>
        </View>

        <View style={styles.form}>
          <TextInput
            testID="auth-email-input"
            style={styles.input}
            placeholder={t('auth.email')}
            placeholderTextColor="#B8B5B0"
            value={email}
            onChangeText={setEmail}
            editable={!loading}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          {mode === 'signup' && (
            <TextInput
              testID="auth-name-input"
              style={styles.input}
              placeholder={t('auth.name')}
              placeholderTextColor="#B8B5B0"
              value={displayName}
              onChangeText={setDisplayName}
              editable={!loading}
            />
          )}

          <TextInput
            testID="auth-password-input"
            style={styles.input}
            placeholder={t('auth.password')}
            placeholderTextColor="#B8B5B0"
            value={password}
            onChangeText={setPassword}
            editable={!loading}
            secureTextEntry
          />

          {mode === 'login' && (
            <TouchableOpacity testID="auth-reset-password-button" onPress={handlePasswordReset} disabled={loading} style={styles.resetLink}>
              <Text style={styles.resetText}>{t('auth.forgotPassword')}</Text>
            </TouchableOpacity>
          )}

          {error && (
            <Text testID="auth-error-text" style={styles.error}>
              {error}
            </Text>
          )}

          <TouchableOpacity
            testID="auth-submit-button"
            style={[styles.button, !isValid && styles.buttonDisabled]}
            onPress={handleAuth}
            disabled={!isValid || loading}
          >
            {loading ? (
              <ActivityIndicator color="#FAFAF8" />
            ) : (
              <Text style={styles.buttonText}>{mode === 'login' ? t('auth.login') : t('auth.signup')}</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.toggle}>
          <Text style={styles.toggleText}>{mode === 'login' ? t('auth.noAccount') : t('auth.hasAccount')}</Text>
          <TouchableOpacity
            testID="auth-toggle-mode-button"
            onPress={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setError('');
              setEmail('');
              setPassword('');
              setDisplayName('');
            }}
            disabled={loading}
          >
            <Text style={styles.toggleLink}>{mode === 'login' ? t('auth.signupLink') : t('auth.loginLink')}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity testID="auth-legal-button" style={styles.legalLink} onPress={() => navigation.navigate('Legal')}>
          <Text style={styles.legalText}>
            {t('legal.privacy')} · {t('legal.terms')} · {t('legal.impressum')}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAF8' },
  content: { flex: 1, padding: 24, justifyContent: 'center' },
  header: { marginBottom: 48, alignItems: 'center' },
  title: { fontSize: 36, fontWeight: '600', color: '#2D2D2D', marginBottom: 8, letterSpacing: 0.5 },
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
  toggle: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  toggleText: { fontSize: 14, color: '#8B8B8B' },
  toggleLink: { fontSize: 14, color: '#6B8F71', fontWeight: '600' },
  resetLink: { alignSelf: 'flex-end', marginBottom: 8, marginTop: -8 },
  resetText: { fontSize: 13, color: '#6B8F71' },
  legalLink: { marginTop: 24, alignItems: 'center' },
  legalText: { fontSize: 12, color: '#B8B5B0', textAlign: 'center' },
});

export default AuthScreen;
