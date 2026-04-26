// ============================================================
// DER DRITTE – Analytics Identity Hashing
// ============================================================
// Hashes email addresses before they are sent as analytics traits.
// PostHog gets a deterministic identifier, not plaintext PII.
// ============================================================

const ANALYTICS_EMAIL_HASH_SALT = 'der-dritte-posthog-v1';

function arrayBufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(input: string): Promise<string> {
  if (globalThis.crypto?.subtle && typeof TextEncoder !== 'undefined') {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return arrayBufferToHex(digest);
  }

  const Crypto = await import('expo-crypto');
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, input);
}

/**
 * Hash an email address for use as a PostHog user trait.
 *
 * Uses SHA-256 with a fixed app-scope salt. Deterministic: the same email
 * always produces the same hash, so PostHog persona identity is preserved.
 *
 * Customer-support lookups require running the same hash function on the
 * searched email and looking up PostHog personas by `email_hash`.
 */
export async function hashEmailForAnalytics(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return '';

  return sha256Hex(`${ANALYTICS_EMAIL_HASH_SALT}:${normalized}`);
}
