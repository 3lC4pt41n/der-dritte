// ============================================================
// DER DRITTE – Social Sign-In (Google & Apple)
// ============================================================

import { Platform } from 'react-native';
import { getWebAuthCallbackUrl } from './authRedirects';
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

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

// Only configure native Google Sign-In on mobile platforms
if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const { GoogleSignin } = require('@react-native-google-signin/google-signin');
    if (!GOOGLE_WEB_CLIENT_ID) {
      console.warn('[SSO] Google Sign-In not configured: missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
    } else {
      GoogleSignin.configure({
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
}

export async function signInWithGoogle() {
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getWebAuthCallbackUrl(),
      },
    });
    if (error) throw error;
    return;
  }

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

  // Native flow via @react-native-google-signin
  // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
  const { GoogleSignin } = require('@react-native-google-signin/google-signin');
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

export async function linkIdentityWithGoogle() {
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.linkIdentity({
      provider: 'google',
      options: {
        redirectTo: getWebAuthCallbackUrl(),
      },
    });
    if (error) throw error;
    return;
  }

  if (!GOOGLE_WEB_CLIENT_ID) {
    const message = 'Google Sign-In is not configured. Please contact support.';
    console.error('[SSO] Google identity linking failed: missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
    Sentry.captureMessage(message, {
      level: 'error',
      tags: { module: 'auth', provider: 'google', operation: 'linkIdentity' },
    });
    throw new Error(message);
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
  const { GoogleSignin } = require('@react-native-google-signin/google-signin');
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();

  if (!response.data?.idToken) {
    throw new Error('Google identity linking failed: no ID token returned');
  }

  const { data, error } = await supabase.auth.linkIdentity({
    provider: 'google',
    token: response.data.idToken,
  });

  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Apple Sign-In
// ---------------------------------------------------------------------------

export function isAppleSignInAvailable(): boolean {
  // Apple Sign-In available on iOS (native) and web (via OAuth redirect)
  return Platform.OS === 'ios' || Platform.OS === 'web';
}

export function isGoogleSignInAvailable(): boolean {
  return Platform.OS === 'web' || Boolean(GOOGLE_WEB_CLIENT_ID);
}

export async function signInWithApple() {
  Sentry.addBreadcrumb({
    category: 'auth',
    message: 'Apple sign-in started',
    level: 'info',
    data: {
      provider: 'apple',
      platform: Platform.OS,
    },
  });

  // On web, use Supabase OAuth redirect flow
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'apple',
      options: {
        redirectTo: getWebAuthCallbackUrl(),
      },
    });
    if (error) throw error;
    return; // redirect happens automatically
  }

  // Native iOS flow via expo-apple-authentication
  // eslint-disable-next-line import/no-unresolved -- installed by user via npx expo install
  const AppleAuthentication = await import('expo-apple-authentication');
  // eslint-disable-next-line import/no-unresolved -- installed by user via npx expo install
  const Crypto = await import('expo-crypto');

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

export async function linkIdentityWithApple() {
  Sentry.addBreadcrumb({
    category: 'auth',
    message: 'Apple identity linking started',
    level: 'info',
    data: {
      provider: 'apple',
      platform: Platform.OS,
    },
  });

  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.linkIdentity({
      provider: 'apple',
      options: {
        redirectTo: getWebAuthCallbackUrl(),
      },
    });
    if (error) throw error;
    return;
  }

  // eslint-disable-next-line import/no-unresolved -- installed by user via npx expo install
  const AppleAuthentication = await import('expo-apple-authentication');
  // eslint-disable-next-line import/no-unresolved -- installed by user via npx expo install
  const Crypto = await import('expo-crypto');

  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);

  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    nonce: hashedNonce,
  });

  if (!credential.identityToken) {
    throw new Error('Apple identity linking failed: no identity token returned');
  }

  const { data, error } = await supabase.auth.linkIdentity({
    provider: 'apple',
    token: credential.identityToken,
    nonce: rawNonce,
  });

  if (error) throw error;
  return data;
}
