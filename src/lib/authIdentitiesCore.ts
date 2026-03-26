import type { UserIdentity } from '@supabase/supabase-js';

export type LinkedAuthProvider = 'apple' | 'email' | 'google';
export type LinkedAuthProviderState = Record<LinkedAuthProvider, boolean>;

const EMPTY_PROVIDER_STATE: LinkedAuthProviderState = {
  email: false,
  google: false,
  apple: false,
};

function normalizeProvider(provider: string | null | undefined): LinkedAuthProvider | null {
  const normalized = provider?.trim().toLowerCase();

  if (normalized === 'email' || normalized === 'google' || normalized === 'apple') {
    return normalized;
  }

  return null;
}

export function resolveLinkedAuthProviders(input: {
  email?: string | null;
  identities?: Pick<UserIdentity, 'provider'>[] | null;
}): {
  primaryEmail: string | null;
  providers: LinkedAuthProviderState;
} {
  const providers: LinkedAuthProviderState = { ...EMPTY_PROVIDER_STATE };
  const primaryEmail = input.email?.trim() || null;

  if (primaryEmail) {
    providers.email = true;
  }

  for (const identity of input.identities ?? []) {
    const provider = normalizeProvider(identity.provider);
    if (provider) {
      providers[provider] = true;
    }
  }

  return {
    primaryEmail,
    providers,
  };
}
