export type AuthActionType = 'email_change' | 'invite' | 'magiclink' | 'recovery' | 'signup' | null;

export interface ParsedAuthCallbackUrl {
  accessToken: string | null;
  actionType: AuthActionType;
  code: string | null;
  hasAuthPayload: boolean;
  refreshToken: string | null;
}

function normalizeAuthActionType(rawType: string | null): AuthActionType {
  switch (rawType) {
    case 'signup':
    case 'recovery':
    case 'magiclink':
    case 'invite':
    case 'email_change':
      return rawType;
    default:
      return null;
  }
}

function getHashParams(hash: string): URLSearchParams {
  return new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
}

export function getPostAuthRedirectPath(actionType: AuthActionType): string {
  return actionType === 'recovery' ? '/reset-password' : '/';
}

export function parseAuthCallbackUrl(url: string | null | undefined): ParsedAuthCallbackUrl {
  if (!url) {
    return {
      code: null,
      accessToken: null,
      refreshToken: null,
      actionType: null,
      hasAuthPayload: false,
    };
  }

  try {
    const parsedUrl = new URL(url);
    const searchParams = parsedUrl.searchParams;
    const hashParams = getHashParams(parsedUrl.hash);
    const code = searchParams.get('code');
    const accessToken = hashParams.get('access_token') ?? searchParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token') ?? searchParams.get('refresh_token');
    const actionType = normalizeAuthActionType(hashParams.get('type') ?? searchParams.get('type'));

    return {
      code,
      accessToken,
      refreshToken,
      actionType,
      hasAuthPayload: Boolean(code || (accessToken && refreshToken)),
    };
  } catch {
    return {
      code: null,
      accessToken: null,
      refreshToken: null,
      actionType: null,
      hasAuthPayload: false,
    };
  }
}
