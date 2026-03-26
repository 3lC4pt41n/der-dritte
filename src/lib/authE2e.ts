const E2E_AUTH_HARNESS_ENABLED = typeof __DEV__ !== 'undefined' && __DEV__ && process.env.EXPO_PUBLIC_E2E_AUTH_HARNESS === 'true';
const DEFAULT_REAUTH_BYPASS_CODE = '000000';

export function isAuthE2eHarnessEnabled(): boolean {
  return E2E_AUTH_HARNESS_ENABLED;
}

export function getAuthE2eReauthCode(): string {
  return process.env.EXPO_PUBLIC_E2E_REAUTH_CODE?.trim() || DEFAULT_REAUTH_BYPASS_CODE;
}

export function isAuthE2eDestructiveDryRunEnabled(): boolean {
  return isAuthE2eHarnessEnabled();
}
