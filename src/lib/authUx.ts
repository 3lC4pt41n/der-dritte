type AuthUiLanguage = 'de' | 'en';
type AuthUiKey =
  | 'accountExists'
  | 'emailInvalid'
  | 'emailNotConfirmed'
  | 'globalLogoutConfirmAction'
  | 'globalLogoutConfirmMessage'
  | 'globalLogoutConfirmTitle'
  | 'hidePassword'
  | 'identityLinkedSuccessMessage'
  | 'identityLinkedSuccessTitle'
  | 'invalidCredentials'
  | 'linkApple'
  | 'linkGoogle'
  | 'linkedMethodsDescription'
  | 'linkedMethodsTitle'
  | 'linkingUnavailable'
  | 'localLogoutDescription'
  | 'localLogoutTitle'
  | 'networkError'
  | 'notConnected'
  | 'primaryEmailLabel'
  | 'providerConflict'
  | 'reauthCodePlaceholder'
  | 'reauthCodeRequired'
  | 'reauthCodeSentNotice'
  | 'reauthDescriptionDeleteAccount'
  | 'reauthDescriptionGlobalLogout'
  | 'reauthMissingEmail'
  | 'reauthResendCode'
  | 'reauthTitle'
  | 'reauthVerify'
  | 'rateLimited'
  | 'sessionProviderApple'
  | 'sessionProviderEmail'
  | 'sessionProviderGoogle'
  | 'sessionExpiredMessage'
  | 'sessionExpiredTitle'
  | 'showPassword'
  | 'statusConnected'
  | 'statusNotConnected'
  | 'globalLogoutDescription'
  | 'globalLogoutTitle';

const COPY: Record<AuthUiLanguage, Record<AuthUiKey, string>> = {
  de: {
    invalidCredentials: 'Bitte prüfe deine E-Mail-Adresse und dein Passwort.',
    emailNotConfirmed: 'Bitte bestätige zuerst deine E-Mail-Adresse über den Link in deinem Postfach.',
    rateLimited: 'Zu viele Versuche in kurzer Zeit. Bitte warte einen Moment und versuche es erneut.',
    networkError: 'Die Verbindung ist gerade fehlgeschlagen. Bitte prüfe dein Netz und versuche es erneut.',
    accountExists: 'Für diese E-Mail existiert bereits ein Konto. Bitte melde dich an oder setze dein Passwort zurück.',
    providerConflict:
      'Diese E-Mail ist bereits mit einer anderen Anmeldemethode verknüpft. Melde dich mit dieser Methode an und verknüpfe weitere Zugänge in den Einstellungen.',
    sessionExpiredTitle: 'Sitzung abgelaufen',
    sessionExpiredMessage: 'Bitte melde dich erneut an. Deine vorherige Sitzung konnte nicht fortgesetzt werden.',
    showPassword: 'Anzeigen',
    hidePassword: 'Verbergen',
    emailInvalid: 'Bitte gib eine gültige E-Mail-Adresse ein.',
    linkedMethodsTitle: 'Anmeldemethoden',
    linkedMethodsDescription: 'Verbinde weitere Wege, dich sicher bei diesem Konto anzumelden.',
    primaryEmailLabel: 'Primäre E-Mail',
    sessionProviderEmail: 'E-Mail & Passwort',
    sessionProviderGoogle: 'Google',
    sessionProviderApple: 'Apple',
    statusConnected: 'Verbunden',
    statusNotConnected: 'Nicht verbunden',
    notConnected: 'Noch nicht verbunden',
    linkGoogle: 'Google verbinden',
    linkApple: 'Apple verbinden',
    identityLinkedSuccessTitle: 'Anmeldemethode verbunden',
    identityLinkedSuccessMessage: 'Die neue Anmeldemethode ist jetzt mit deinem Konto verknüpft.',
    linkingUnavailable: 'Das Verknüpfen ist gerade nicht verfügbar. Bitte versuche es später erneut.',
    localLogoutTitle: 'Auf diesem Gerät abmelden',
    localLogoutDescription: 'Beendet nur die aktuelle Sitzung auf diesem Gerät.',
    globalLogoutTitle: 'Auf allen Geräten abmelden',
    globalLogoutDescription: 'Beendet alle aktiven Sitzungen deines Kontos.',
    globalLogoutConfirmTitle: 'Überall abmelden?',
    globalLogoutConfirmMessage: 'Du wirst auf allen Geräten und in allen Browsern erneut angemeldet werden müssen.',
    globalLogoutConfirmAction: 'Überall abmelden',
    reauthTitle: 'Identität bestätigen',
    reauthDescriptionDeleteAccount: 'Bestätige diese Konto-Löschung mit dem Einmalcode, den wir gerade an deine E-Mail-Adresse gesendet haben.',
    reauthDescriptionGlobalLogout: 'Bestätige diese Abmeldung auf allen Geräten mit dem Einmalcode, den wir gerade an deine E-Mail-Adresse gesendet haben.',
    reauthCodePlaceholder: 'Einmalcode eingeben',
    reauthCodeRequired: 'Bitte gib den Einmalcode aus deiner E-Mail ein.',
    reauthCodeSentNotice: 'Ein frischer Bestätigungscode wurde an deine E-Mail-Adresse gesendet.',
    reauthMissingEmail: 'Für dieses Konto ist keine bestätigte E-Mail-Adresse verfügbar. Bitte kontaktiere den Support.',
    reauthResendCode: 'Code neu senden',
    reauthVerify: 'Bestätigen',
  },
  en: {
    invalidCredentials: 'Please check your email address and password.',
    emailNotConfirmed: 'Please confirm your email address first using the link in your inbox.',
    rateLimited: 'Too many attempts in a short time. Please wait a moment and try again.',
    networkError: 'The connection failed. Please check your network and try again.',
    accountExists: 'An account already exists for this email. Please log in or reset your password.',
    providerConflict:
      'This email is already linked to a different sign-in method. Sign in with that method first, then connect additional methods in settings.',
    sessionExpiredTitle: 'Session expired',
    sessionExpiredMessage: 'Please sign in again. Your previous session could not be resumed.',
    showPassword: 'Show',
    hidePassword: 'Hide',
    emailInvalid: 'Please enter a valid email address.',
    linkedMethodsTitle: 'Sign-in methods',
    linkedMethodsDescription: 'Connect additional secure ways to sign in to this account.',
    primaryEmailLabel: 'Primary email',
    sessionProviderEmail: 'Email & password',
    sessionProviderGoogle: 'Google',
    sessionProviderApple: 'Apple',
    statusConnected: 'Connected',
    statusNotConnected: 'Not connected',
    notConnected: 'Not connected yet',
    linkGoogle: 'Connect Google',
    linkApple: 'Connect Apple',
    identityLinkedSuccessTitle: 'Sign-in method connected',
    identityLinkedSuccessMessage: 'The new sign-in method is now linked to your account.',
    linkingUnavailable: 'Linking is not available right now. Please try again later.',
    localLogoutTitle: 'Log out on this device',
    localLogoutDescription: 'Ends only the current session on this device.',
    globalLogoutTitle: 'Log out everywhere',
    globalLogoutDescription: 'Ends every active session for your account.',
    globalLogoutConfirmTitle: 'Log out everywhere?',
    globalLogoutConfirmMessage: 'You will need to sign in again on all devices and browsers.',
    globalLogoutConfirmAction: 'Log out everywhere',
    reauthTitle: 'Confirm your identity',
    reauthDescriptionDeleteAccount: 'Confirm this account deletion with the one-time code we just sent to your email address.',
    reauthDescriptionGlobalLogout: 'Confirm this log out on all devices with the one-time code we just sent to your email address.',
    reauthCodePlaceholder: 'Enter one-time code',
    reauthCodeRequired: 'Please enter the one-time code from your email.',
    reauthCodeSentNotice: 'A fresh confirmation code was sent to your email address.',
    reauthMissingEmail: 'No confirmed email address is available for this account. Please contact support.',
    reauthResendCode: 'Resend code',
    reauthVerify: 'Confirm',
  },
};

const INVALID_CREDENTIAL_PATTERNS = ['invalid login credentials', 'invalid_credentials'];
const EMAIL_NOT_CONFIRMED_PATTERNS = ['email not confirmed', 'email_not_confirmed'];
const RATE_LIMIT_PATTERNS = ['rate limit', 'too many requests', 'security purposes', 'email rate limit exceeded'];
const ACCOUNT_EXISTS_PATTERNS = ['user already registered', 'already registered', 'already exists', 'email address is already registered'];
const PROVIDER_CONFLICT_PATTERNS = ['identity already exists', 'different sign-in method', 'account exists with different credential'];
const LINKING_UNAVAILABLE_PATTERNS = ['manual_linking_disabled'];
const NETWORK_PATTERNS = ['network request failed', 'failed to fetch', 'networkerror', 'load failed'];

function getUiLanguage(language?: string | null): AuthUiLanguage {
  const candidate = language?.toLowerCase().split('-')[0];
  return candidate === 'de' ? 'de' : 'en';
}

function includesAnyPattern(message: string, patterns: string[]): boolean {
  return patterns.some((pattern) => message.includes(pattern));
}

function getNormalizedErrorMessage(error: unknown): string {
  return typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message?: unknown }).message === 'string'
    ? (error as { message: string }).message.toLowerCase()
    : '';
}

export function getAuthUiText(language: string | null | undefined, key: AuthUiKey): string {
  return COPY[getUiLanguage(language)][key];
}

export function getAuthProviderLabel(language: string | null | undefined, provider: 'apple' | 'email' | 'google'): string {
  const key =
    provider === 'google' ? 'sessionProviderGoogle' : provider === 'apple' ? 'sessionProviderApple' : 'sessionProviderEmail';

  return getAuthUiText(language, key);
}

export function isLikelyValidEmail(email: string): boolean {
  const normalized = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function getLocalizedAuthErrorMessage(
  error: unknown,
  language: string | null | undefined,
  fallback: string,
): string {
  const uiLanguage = getUiLanguage(language);
  const message = getNormalizedErrorMessage(error);

  if (error instanceof TypeError || includesAnyPattern(message, NETWORK_PATTERNS)) {
    return COPY[uiLanguage].networkError;
  }

  if (includesAnyPattern(message, INVALID_CREDENTIAL_PATTERNS)) {
    return COPY[uiLanguage].invalidCredentials;
  }

  if (includesAnyPattern(message, EMAIL_NOT_CONFIRMED_PATTERNS)) {
    return COPY[uiLanguage].emailNotConfirmed;
  }

  if (includesAnyPattern(message, RATE_LIMIT_PATTERNS)) {
    return COPY[uiLanguage].rateLimited;
  }

  if (includesAnyPattern(message, PROVIDER_CONFLICT_PATTERNS)) {
    return COPY[uiLanguage].providerConflict;
  }

  if (includesAnyPattern(message, ACCOUNT_EXISTS_PATTERNS)) {
    return COPY[uiLanguage].accountExists;
  }

  return fallback;
}

export function isLinkingUnavailableError(error: unknown): boolean {
  return includesAnyPattern(getNormalizedErrorMessage(error), LINKING_UNAVAILABLE_PATTERNS);
}
