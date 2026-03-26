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
import { getEmailAuthRedirectUrl } from '../lib/authRedirects';
import { getAuthUiText, getLocalizedAuthErrorMessage, isLikelyValidEmail } from '../lib/authUx';
import { colors, minTouchSize } from '../theme';
import { resolveSupportedLanguage, supabase } from '../lib/supabase';
import { signInWithGoogle, signInWithApple, isAppleSignInAvailable, isGoogleSignInAvailable, isUserCancelledError } from '../lib/sso';
import { track } from '../lib/analytics';
import { Sentry } from '../lib/sentry';
import type { RootStackParamList } from '../types';

type AuthMode = 'login' | 'signup';
type AuthFlow = 'email_login' | 'email_signup' | 'google' | 'apple' | 'password_reset';

type AuthScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Auth'>;

function getEmailDomain(email: string): string | undefined {
  const normalizedEmail = email.trim().toLowerCase();
  const atIndex = normalizedEmail.lastIndexOf('@');

  if (atIndex <= 0 || atIndex === normalizedEmail.length - 1) {
    return undefined;
  }

  return normalizedEmail.slice(atIndex + 1);
}

function captureAuthError(
  error: unknown,
  context: {
    flow: AuthFlow;
    mode: AuthMode;
    email: string;
    hasDisplayName?: boolean;
  },
): void {
  Sentry.captureException(error, {
    tags: {
      module: 'auth',
      flow: context.flow,
      screen: 'AuthScreen',
      mode: context.mode,
    },
    extra: {
      platform: Platform.OS,
      hasEmail: context.email.trim().length > 0,
      emailDomain: getEmailDomain(context.email),
      hasDisplayName: Boolean(context.hasDisplayName),
    },
  });
}

const AuthScreen = () => {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<AuthScreenNavigationProp>();
  const [mode, setMode] = useState<AuthMode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [ssoLoading, setSsoLoading] = useState<'google' | 'apple' | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const showGoogleSignIn = isGoogleSignInAvailable();
  const showAppleSignIn = isAppleSignInAvailable();
  const showSsoSection = showGoogleSignIn || showAppleSignIn;

  const handleAuth = async () => {
    setError('');
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedDisplayName = displayName.trim();

      if (!isLikelyValidEmail(normalizedEmail)) {
        setError(getAuthUiText(i18n.language, 'emailInvalid'));
        return;
      }

      if (password.length < 6) {
        setError(t('passwordReset.tooShort'));
        return;
      }

      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (signInError) throw signInError;
        track('login_success');
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: {
              display_name: normalizedDisplayName,
              language: resolveSupportedLanguage(i18n.language),
            },
            emailRedirectTo: getEmailAuthRedirectUrl(),
          },
        });
        if (signUpError) throw signUpError;
        track('signup_success');
        if (!data.session) {
          setMode('login');
          setPassword('');
          Alert.alert(t('auth.signupSentTitle'), t('auth.signupSentMessage'));
        }
      }
    } catch (err: unknown) {
      captureAuthError(err, {
        flow: mode === 'login' ? 'email_login' : 'email_signup',
        mode,
        email,
        hasDisplayName: displayName.trim().length > 0,
      });
      setError(getLocalizedAuthErrorMessage(err, i18n.language, t('auth.error')));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSsoLoading('google');
    try {
      await signInWithGoogle();
      track(mode === 'signup' ? 'signup_success' : 'login_success', { provider: 'google' });
    } catch (err: unknown) {
      if (!isUserCancelledError(err)) {
        captureAuthError(err, {
          flow: 'google',
          mode,
          email,
          hasDisplayName: displayName.trim().length > 0,
        });
        setError(getLocalizedAuthErrorMessage(err, i18n.language, t('auth.error')));
      }
    } finally {
      setSsoLoading(null);
    }
  };

  const handleAppleSignIn = async () => {
    setError('');
    setSsoLoading('apple');
    try {
      await signInWithApple();
      track(mode === 'signup' ? 'signup_success' : 'login_success', { provider: 'apple' });
    } catch (err: unknown) {
      if (!isUserCancelledError(err)) {
        captureAuthError(err, {
          flow: 'apple',
          mode,
          email,
          hasDisplayName: displayName.trim().length > 0,
        });
        setError(getLocalizedAuthErrorMessage(err, i18n.language, t('auth.error')));
      }
    } finally {
      setSsoLoading(null);
    }
  };

  const handlePasswordReset = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError(t('auth.resetEnterEmail'));
      return;
    }
    if (!isLikelyValidEmail(normalizedEmail)) {
      setError(getAuthUiText(i18n.language, 'emailInvalid'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: getEmailAuthRedirectUrl(),
      });
      if (resetError) throw resetError;
      Alert.alert(t('auth.resetSentTitle'), t('auth.resetSentMessage'));
    } catch (err: unknown) {
      captureAuthError(err, {
        flow: 'password_reset',
        mode,
        email,
      });
      setError(getLocalizedAuthErrorMessage(err, i18n.language, t('auth.error')));
    } finally {
      setLoading(false);
    }
  };

  const isValid =
    email.trim().length > 0 && isLikelyValidEmail(email) && password.length >= 6 && (mode === 'login' || displayName.trim().length > 0);
  const isAnyLoading = loading || ssoLoading !== null;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('auth.title')}</Text>
          <Text style={styles.subtitle}>{t('auth.subtitle')}</Text>
        </View>

        {/* ---- Social Sign-In Buttons ---- */}
        {showSsoSection && (
          <View style={styles.ssoSection}>
            {showGoogleSignIn && (
              <TouchableOpacity
                testID="auth-google-button"
                style={styles.ssoButton}
                onPress={handleGoogleSignIn}
                disabled={isAnyLoading}
                accessibilityRole="button"
                accessibilityLabel={t('auth.continueWithGoogle')}
              >
                {ssoLoading === 'google' ? (
                  <ActivityIndicator color={colors.textPrimary} size="small" />
                ) : (
                  <>
                    <Text style={styles.ssoIcon}>G</Text>
                    <Text style={styles.ssoButtonText}>{t('auth.continueWithGoogle')}</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            {showAppleSignIn && (
              <TouchableOpacity
                testID="auth-apple-button"
                style={[styles.ssoButton, styles.ssoButtonApple]}
                onPress={handleAppleSignIn}
                disabled={isAnyLoading}
                accessibilityRole="button"
                accessibilityLabel={t('auth.continueWithApple')}
              >
                {ssoLoading === 'apple' ? (
                  <ActivityIndicator color={colors.bg} size="small" />
                ) : (
                  <>
                    <Text style={[styles.ssoIcon, styles.ssoIconApple]}>{'\uF8FF'}</Text>
                    <Text style={[styles.ssoButtonText, styles.ssoButtonTextApple]}>{t('auth.continueWithApple')}</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* ---- Divider ---- */}
        {showSsoSection && (
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>{t('auth.orWithEmail')}</Text>
            <View style={styles.dividerLine} />
          </View>
        )}

        {/* ---- Email/Password Form ---- */}
        <View style={styles.form}>
          <TextInput
            testID="auth-email-input"
            style={styles.input}
            placeholder={t('auth.email')}
            placeholderTextColor={colors.textPlaceholder}
            value={email}
            onChangeText={setEmail}
            editable={!isAnyLoading}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            accessibilityLabel={t('auth.email')}
          />

          {mode === 'signup' && (
            <TextInput
              testID="auth-name-input"
              style={styles.input}
              placeholder={t('auth.name')}
              placeholderTextColor={colors.textPlaceholder}
              value={displayName}
              onChangeText={setDisplayName}
              editable={!isAnyLoading}
              autoComplete="name"
              textContentType="name"
              accessibilityLabel={t('auth.name')}
            />
          )}

          <View style={styles.passwordField}>
            <TextInput
              testID="auth-password-input"
              style={[styles.input, styles.passwordInput]}
              placeholder={t('auth.password')}
              placeholderTextColor={colors.textPlaceholder}
              value={password}
              onChangeText={setPassword}
              editable={!isAnyLoading}
              secureTextEntry={!passwordVisible}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              textContentType={mode === 'login' ? 'password' : 'newPassword'}
              accessibilityLabel={t('auth.password')}
            />
            <TouchableOpacity
              testID="auth-toggle-password-visibility-button"
              style={styles.passwordToggle}
              onPress={() => setPasswordVisible((current) => !current)}
              disabled={isAnyLoading}
              accessibilityRole="button"
              accessibilityLabel={getAuthUiText(i18n.language, passwordVisible ? 'hidePassword' : 'showPassword')}
            >
              <Text style={styles.passwordToggleText}>
                {getAuthUiText(i18n.language, passwordVisible ? 'hidePassword' : 'showPassword')}
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'login' && (
            <TouchableOpacity
              testID="auth-reset-password-button"
              onPress={handlePasswordReset}
              disabled={isAnyLoading}
              style={styles.resetLink}
              accessibilityRole="button"
              accessibilityLabel={t('auth.forgotPassword')}
            >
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
            disabled={!isValid || isAnyLoading}
            accessibilityRole="button"
            accessibilityLabel={mode === 'login' ? t('auth.login') : t('auth.signup')}
          >
            {loading ? (
              <ActivityIndicator color={colors.bg} />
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
              setPasswordVisible(false);
            }}
            disabled={isAnyLoading}
            accessibilityRole="button"
            accessibilityLabel={mode === 'login' ? t('auth.signupLink') : t('auth.loginLink')}
          >
            <Text style={styles.toggleLink}>{mode === 'login' ? t('auth.signupLink') : t('auth.loginLink')}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          testID="auth-legal-button"
          style={styles.legalLink}
          onPress={() => navigation.navigate('Legal')}
          accessibilityRole="button"
          accessibilityLabel={t('legal.title')}
        >
          <Text style={styles.legalText}>
            {t('legal.privacy')} · {t('legal.terms')} · {t('legal.impressum')}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1, padding: 24, justifyContent: 'center' },
  header: { marginBottom: 32, alignItems: 'center' },
  title: { fontSize: 36, fontWeight: '600', color: colors.textPrimary, marginBottom: 8, letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20 },

  // Social Sign-In
  ssoSection: { marginBottom: 16, gap: 12 },
  ssoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 13,
    backgroundColor: colors.surface,
    gap: 10,
    minHeight: minTouchSize,
  },
  ssoButtonApple: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.textPrimary,
  },
  ssoIcon: {
    fontSize: 18,
    fontWeight: '700',
    color: '#4285F4',
  },
  ssoIconApple: {
    color: colors.bg,
    fontSize: 20,
  },
  ssoButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  ssoButtonTextApple: {
    color: colors.bg,
  },

  // Divider
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    paddingHorizontal: 12,
    fontSize: 13,
    color: colors.textTertiary,
  },

  // Form
  form: { marginBottom: 32 },
  passwordField: {
    position: 'relative',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.textPrimary,
    marginBottom: 16,
    backgroundColor: colors.surface,
  },
  passwordInput: {
    paddingRight: 88,
  },
  passwordToggle: {
    position: 'absolute',
    right: 12,
    top: 12,
    minHeight: minTouchSize,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  passwordToggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.brand,
  },
  error: { color: colors.error, fontSize: 13, marginBottom: 16, lineHeight: 18 },
  button: { backgroundColor: colors.brand, borderRadius: 8, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: colors.bg, fontSize: 16, fontWeight: '600' },
  toggle: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  toggleText: { fontSize: 14, color: colors.textSecondary },
  toggleLink: { fontSize: 14, color: colors.brand, fontWeight: '600' },
  resetLink: {
    alignSelf: 'flex-end',
    marginBottom: 8,
    marginTop: -8,
    minHeight: minTouchSize,
    justifyContent: 'center',
    paddingVertical: 8,
  },
  resetText: { fontSize: 13, color: colors.brand },
  legalLink: { marginTop: 24, alignItems: 'center', minHeight: minTouchSize, justifyContent: 'center' },
  legalText: { fontSize: 12, color: colors.textTertiary, textAlign: 'center' },
});

export default AuthScreen;
