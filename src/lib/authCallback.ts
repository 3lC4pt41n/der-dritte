import { supabase } from './supabase';
import { getPostAuthRedirectPath, parseAuthCallbackUrl as parseAuthCallbackUrlCore } from './authCallbackCore';
import type { AuthActionType, ParsedAuthCallbackUrl } from './authCallbackCore';

export type AuthCallbackSource = 'code' | 'token' | null;
export type { AuthActionType, ParsedAuthCallbackUrl } from './authCallbackCore';

export interface ConsumeAuthCallbackResult {
  actionType: AuthActionType;
  consumed: boolean;
  source: AuthCallbackSource;
}

function replaceWebLocation(actionType: AuthActionType): void {
  if (typeof window === 'undefined') {
    return;
  }

  const nextUrl = `${window.location.origin}${getPostAuthRedirectPath(actionType)}`;
  window.history.replaceState({}, document.title, nextUrl);
}

export function parseAuthCallbackUrl(url: string | null | undefined): ParsedAuthCallbackUrl {
  return parseAuthCallbackUrlCore(url);
}

export async function consumeAuthCallbackUrl(url: string | null | undefined): Promise<ConsumeAuthCallbackResult> {
  const parsed = parseAuthCallbackUrl(url);

  if (!parsed.hasAuthPayload) {
    return {
      actionType: parsed.actionType,
      consumed: false,
      source: null,
    };
  }

  if (parsed.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(parsed.code);
    if (error) {
      throw error;
    }

    replaceWebLocation(parsed.actionType);
    return {
      actionType: parsed.actionType,
      consumed: true,
      source: 'code',
    };
  }

  if (parsed.accessToken && parsed.refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: parsed.accessToken,
      refresh_token: parsed.refreshToken,
    });
    if (error) {
      throw error;
    }

    replaceWebLocation(parsed.actionType);
    return {
      actionType: parsed.actionType,
      consumed: true,
      source: 'token',
    };
  }

  return {
    actionType: parsed.actionType,
    consumed: false,
    source: null,
  };
}
