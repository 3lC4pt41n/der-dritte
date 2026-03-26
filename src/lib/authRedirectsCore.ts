const DEFAULT_WEB_APP_ORIGIN = 'https://app.derdritte.app';
const DEFAULT_MARKETING_SITE_ORIGIN = 'https://derdritte.app';

export const WEB_AUTH_CALLBACK_PATH = '/auth-callback';
export const NATIVE_EMAIL_AUTH_CALLBACK_PATH = '/auth/callback';

type AuthPlatform = 'web' | 'ios' | 'android' | string;

export interface AuthRedirectTargets {
  emailRedirectUrl: string;
  marketingSiteOrigin: string;
  nativeEmailAuthCallbackUrl: string;
  webAppOrigin: string;
  webAuthCallbackUrl: string;
}

interface ResolveAuthRedirectTargetsOptions {
  currentOrigin?: string;
  marketingSiteUrl?: string;
  platform: AuthPlatform;
  webAppUrl?: string;
}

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

export function resolveAuthRedirectTargets(options: ResolveAuthRedirectTargetsOptions): AuthRedirectTargets {
  const webAppOrigin = normalizeOrigin(options.currentOrigin) ?? normalizeOrigin(options.webAppUrl) ?? DEFAULT_WEB_APP_ORIGIN;
  const marketingSiteOrigin = normalizeOrigin(options.marketingSiteUrl) ?? DEFAULT_MARKETING_SITE_ORIGIN;
  const webAuthCallbackUrl = `${webAppOrigin}${WEB_AUTH_CALLBACK_PATH}`;
  const nativeEmailAuthCallbackUrl = `${marketingSiteOrigin}${NATIVE_EMAIL_AUTH_CALLBACK_PATH}`;

  return {
    webAppOrigin,
    marketingSiteOrigin,
    webAuthCallbackUrl,
    nativeEmailAuthCallbackUrl,
    emailRedirectUrl: options.platform === 'web' ? webAuthCallbackUrl : nativeEmailAuthCallbackUrl,
  };
}
