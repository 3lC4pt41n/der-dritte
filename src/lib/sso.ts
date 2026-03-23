// ============================================================
// DER DRITTE – Social Sign-In (Google & Apple)
// ============================================================

import { Platform } from 'react-native';
import { supabase } from './supabase';
import { Sentry } from './sentry';

// ---------------------------------------------------------------------------
// User-cancelled error detection
// ---------------------------------------------------------------------------

/** Returns true if the error represents a user-initiated cancellation (not a real failure). */
export function isUserCancelledError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;

  const err = error as { code?: string; message?: string };

  // expo-apple-authentication cancellation
  if (err.code === 'ERR_REQUEST_CANCELED' || err.code === 'ERR_CANCELED') return true;

  // @react-native-google-signin cancellation
  if (err.code === 'SIGN_IN_CANCELLED' || err.code === '12501') return true;

  // Generic message-based detection
  if (typeof err.message === 'string') {
    const msg = err.message.toLowerCase();
    if (msg.includes('user cancel') || msg.includes('user denied') || msg.includes('sign_in_cancelled')) return true;
  }

  return false;
}

// ---------------------------------------------------------------------------
// Google Sign-In
// ---------------------------------------------------------------------------

// eslint-disable-next-line import/no-unresolved -- installed by user via npx expo install
import { GoogleSignin } from '@react-native-google-signin/google-signin';

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

try {
  if (!GOOGLE_WEB_CLIENT_ID) {
    console.warn('[SSO] Google Sign-In not configured: missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
  } else {
    GoogleSignin.configure({
      // Web client ID from Google Cloud Console (OAuth 2.0 → Web application)
      // This is used by both Android and iOS for Supabase token exchange
      webClientId: GOOGLE_WEB_CLIENT_ID,
      iosClientId: GOOGLE_IOS_CLIENT_ID,
    });
  }
} catch (e) {
  console.warn('[SSO] GoogleSignin.configure failed:', e);
  Sentry.captureException(e, {
    tags: { module: 'auth', provider: 'google', operation: 'configure' },
    extra: {
      platform: Platform.OS,
      hasWebClientId: Boolean(GOOGLE_WEB_CLIENT_ID),
      hasIosClientId: Boolean(GOOGLE_IOS_CLIENT_ID),
    },
  });
}

export async function signInWithGoogle() {
  if (!GOOGLE_WEB_CLIENT_ID) {
    const message = 'Google Sign-In is not configured. Please contact support.';
    console.error('[SSO] Google Sign-In failed: missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
    Sentry.captureMessage(message, {
      level: 'error',
      tags: { module: 'auth', provider: 'google', operation: 'signIn' },
    });
    throw new Error(message);
  }

  Sentry.addBreadcrumb({
    category: 'auth',
    message: 'Google sign-in started',
    level: 'info',
    data: {
      provider: 'google',
      platform: Platform.OS,
      hasWebClientId: Boolean(GOOGLE_WEB_CLIENT_ID),
      hasIosClientId: Boolean(GOOGLE_IOS_CLIENT_ID),
    },
  });

  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();

  if (!response.data?.idToken) {
    throw new Error('Google Sign-In failed: no ID token returned');
  }

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: response.data.idToken,
  });

  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Apple Sign-In (iOS only)
// ---------------------------------------------------------------------------

export function isAppleSignInAvailable(): boolean {
  return Platform.OS === 'ios';
}

export async function signInWithApple() {
  // eslint-disable-next-line import/no-unresolved -- installed by user via npx expo install
  const AppleAuthentication = await import('expo-apple-authentication');
  // eslint-disable-next-line import/no-unresolved -- installed by user via npx expo install
  const Crypto = await import('expo-crypto');

  Sentry.addBreadcrumb({
    category: 'auth',
    message: 'Apple sign-in started',
    level: 'info',
    data: {
      provider: 'apple',
      platform: Platform.OS,
    },
  });

  // Generate a secure random nonce for Supabase to verify
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);

  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    nonce: hashedNonce,
  });

  if (!credential.identityToken) {
    throw new Error('Apple Sign-In failed: no identity token returned');
  }

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce: rawNonce,
  });

  if (error) throw error;
  return data;
}
