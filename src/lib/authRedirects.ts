import { Platform } from 'react-native';
import { resolveAuthRedirectTargets, type AuthRedirectTargets } from './authRedirectsCore';

export { NATIVE_EMAIL_AUTH_CALLBACK_PATH, WEB_AUTH_CALLBACK_PATH, type AuthRedirectTargets } from './authRedirectsCore';

function normalizeOrigin(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) {
    return undefined;
  }

  try {
    return new URL(rawUrl).origin;
  } catch {
    return undefined;
  }
}

function getCurrentWebOrigin(): string | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }

  return normalizeOrigin(window.location.origin) ?? normalizeOrigin(window.location.href);
}

export function getAuthRedirectTargets(): AuthRedirectTargets {
  return resolveAuthRedirectTargets({
    platform: Platform.OS,
    currentOrigin: Platform.OS === 'web' ? getCurrentWebOrigin() : undefined,
    webAppUrl: process.env.EXPO_PUBLIC_WEB_APP_URL,
    marketingSiteUrl: process.env.EXPO_PUBLIC_MARKETING_SITE_URL,
  });
}

export function getEmailAuthRedirectUrl(): string {
  return getAuthRedirectTargets().emailRedirectUrl;
}

export function getWebAuthCallbackUrl(): string {
  return getAuthRedirectTargets().webAuthCallbackUrl;
}
