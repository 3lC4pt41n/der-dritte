// ============================================================
// DER DRITTE – Social Sign-In (Google & Apple)
// ============================================================

import { Platform } from 'react-native';
import { supabase } from './supabase';

// ---------------------------------------------------------------------------
// Google Sign-In
// ---------------------------------------------------------------------------

// eslint-disable-next-line import/no-unresolved -- installed by user via npx expo install
import { GoogleSignin } from '@react-native-google-signin/google-signin';

try {
  GoogleSignin.configure({
    // Web client ID from Google Cloud Console (OAuth 2.0 → Web application)
    // This is used by both Android and iOS for Supabase token exchange
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  });
} catch (e) {
  console.warn('[SSO] GoogleSignin.configure failed:', e);
}

export async function signInWithGoogle() {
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
