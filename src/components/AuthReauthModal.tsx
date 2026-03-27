import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { track } from '../lib/analytics';
import { getAuthE2eReauthCode, isAuthE2eHarnessEnabled } from '../lib/authE2e';
import { Sentry } from '../lib/sentry';
import { supabase } from '../lib/supabase';
import { getAuthUiText, getLocalizedAuthErrorMessage } from '../lib/authUx';

export type SensitiveReauthAction = 'delete_account' | 'global_logout';

const REAUTH_RESEND_COOLDOWN_MS = 60_000;

interface AuthReauthModalProps {
  action: SensitiveReauthAction | null;
  email: string | null;
  onClose: () => void;
  onVerified: () => Promise<void> | void;
  visible: boolean;
}

const AuthReauthModal: React.FC<AuthReauthModalProps> = ({ action, email, onClose, onVerified, visible }) => {
  const { t, i18n } = useTranslation();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [sent, setSent] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resendAvailableAt, setResendAvailableAt] = useState(0);
  const [nowTs, setNowTs] = useState(() => Date.now());

  const description =
    action === 'delete_account'
      ? getAuthUiText(i18n.language, 'reauthDescriptionDeleteAccount')
      : getAuthUiText(i18n.language, 'reauthDescriptionGlobalLogout');

  const secondsUntilResend = Math.max(0, Math.ceil((resendAvailableAt - nowTs) / 1000));
  const resendOnCooldown = secondsUntilResend > 0;

  const requestCode = useCallback(async () => {
    if (!email) {
      setError(getAuthUiText(i18n.language, 'reauthMissingEmail'));
      return;
    }

    setError('');
    setRequesting(true);

    try {
      if (isAuthE2eHarnessEnabled()) {
        setSent(true);
        setResendAvailableAt(Date.now() + REAUTH_RESEND_COOLDOWN_MS);
        setNowTs(Date.now());
        track('auth_reauth_requested', { action, mode: 'e2e_harness' });
        return;
      }

      const { error: reauthError } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: false,
        },
      });
      if (reauthError) throw reauthError;

      setSent(true);
      setResendAvailableAt(Date.now() + REAUTH_RESEND_COOLDOWN_MS);
      setNowTs(Date.now());
      track('auth_reauth_requested', { action });
    } catch (err) {
      console.error('Reauthentication request failed:', err);
      Sentry.captureException(err, {
        tags: { module: 'auth', operation: 'reauthenticate', action: action ?? 'unknown' },
      });
      setError(getLocalizedAuthErrorMessage(err, i18n.language, t('auth.error')));
    } finally {
      setRequesting(false);
    }
  }, [action, email, i18n.language, t]);

  useEffect(() => {
    if (!visible || !resendOnCooldown) {
      return;
    }

    const interval = setInterval(() => {
      setNowTs(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, [resendOnCooldown, visible]);

  useEffect(() => {
    if (!visible) {
      setCode('');
      setError('');
      setRequesting(false);
      setSent(false);
      setVerifying(false);
      return;
    }

    setCode('');
    setError('');
    setSent(false);
    setNowTs(Date.now());

    if (email) {
      if (Date.now() < resendAvailableAt) {
        setSent(true);
        return;
      }
      void requestCode();
    } else {
      setError(getAuthUiText(i18n.language, 'reauthMissingEmail'));
    }
  }, [email, i18n.language, requestCode, resendAvailableAt, visible]);

  const handleVerify = async () => {
    const normalizedCode = code.trim().replace(/\s+/g, '');

    if (!email) {
      setError(getAuthUiText(i18n.language, 'reauthMissingEmail'));
      return;
    }

    if (!normalizedCode) {
      setError(getAuthUiText(i18n.language, 'reauthCodeRequired'));
      return;
    }

    setError('');
    setVerifying(true);

    try {
      if (isAuthE2eHarnessEnabled()) {
        if (normalizedCode !== getAuthE2eReauthCode()) {
          throw new Error('Invalid login credentials');
        }

        track('auth_reauth_verified', { action, mode: 'e2e_harness' });
        await onVerified();
        return;
      }

      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: normalizedCode,
        type: 'email',
      });
      if (verifyError) throw verifyError;

      track('auth_reauth_verified', { action });
      await onVerified();
    } catch (err) {
      console.error('Reauthentication verification failed:', err);
      Sentry.captureException(err, {
        tags: { module: 'auth', operation: 'verifyReauthOtp', action: action ?? 'unknown' },
      });
      setError(getLocalizedAuthErrorMessage(err, i18n.language, t('auth.error')));
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>{getAuthUiText(i18n.language, 'reauthTitle')}</Text>
          <Text style={styles.description}>{description}</Text>
          {email ? <Text style={styles.email}>{email}</Text> : null}
          {sent ? <Text style={styles.notice}>{getAuthUiText(i18n.language, 'reauthCodeSentNotice')}</Text> : null}

          <TextInput
            testID="auth-reauth-code-input"
            style={styles.input}
            placeholder={getAuthUiText(i18n.language, 'reauthCodePlaceholder')}
            placeholderTextColor="#B8B5B0"
            value={code}
            onChangeText={setCode}
            editable={!requesting && !verifying}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            accessibilityLabel={getAuthUiText(i18n.language, 'reauthCodePlaceholder')}
          />

          {error ? (
            <Text testID="auth-reauth-error-text" style={styles.error}>
              {error}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={requesting || verifying} activeOpacity={0.7}>
              <Text style={styles.cancelText}>{t('common.cancel')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              testID="auth-reauth-resend-button"
              style={styles.secondaryButton}
              onPress={() => {
                void requestCode();
              }}
              disabled={requesting || verifying || resendOnCooldown}
              activeOpacity={0.7}
            >
              {requesting ? (
                <ActivityIndicator color="#6B8F71" size="small" />
              ) : (
                <Text style={styles.secondaryButtonText}>
                  {resendOnCooldown
                    ? `${getAuthUiText(i18n.language, 'reauthResendCode')} (${secondsUntilResend}s)`
                    : getAuthUiText(i18n.language, 'reauthResendCode')}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              testID="auth-reauth-verify-button"
              style={[styles.primaryButton, !code.trim() ? styles.primaryButtonDisabled : null]}
              onPress={handleVerify}
              disabled={!code.trim() || requesting || verifying}
              activeOpacity={0.7}
            >
              {verifying ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>{getAuthUiText(i18n.language, 'reauthVerify')}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
    gap: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2D2D2D',
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6B6B6B',
  },
  email: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2D2D2D',
  },
  notice: {
    fontSize: 13,
    lineHeight: 18,
    color: '#6B8F71',
  },
  input: {
    borderWidth: 1,
    borderColor: '#E8E5E0',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#2D2D2D',
    backgroundColor: '#FFFFFF',
  },
  error: {
    color: '#C85A54',
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelButton: {
    minHeight: 46,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8B8B8B',
  },
  secondaryButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D9E2DA',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B8F71',
  },
  primaryButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 8,
    backgroundColor: '#6B8F71',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default AuthReauthModal;
