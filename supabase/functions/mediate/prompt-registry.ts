// ============================================================
// DER DRITTE – Prompt Registry Reader
// ============================================================
//
// Reads prompt blocks from the prompt_registry table at runtime.
// Falls back to the code-embedded constants if the DB read fails
// or no active row is found — ensuring zero-downtime even if
// the registry is misconfigured.

import type { EdgeSupabaseClient, SupportedLanguage } from './types.ts';

export type PromptBlockKey =
  | 'asymmetry_rule'
  | 'frame_endpoints'
  | 'essence_introduction'
  | 'phase_transparency'
  | 'tempo_sensing'
  | 'systemic_seeing';

interface PromptRegistryRow {
  block_key: string;
  language: string;
  version: string;
  content: string;
}

// In-memory cache: lives for the duration of a single Edge Function invocation.
// Edge Functions are short-lived (one request = one cold/warm start), so this
// cache is effectively per-request. For multi-request warm starts it prevents
// redundant DB reads within the same invocation context.
const cache = new Map<string, string>();

function cacheKey(blockKey: PromptBlockKey, language: string): string {
  return `${blockKey}:${language}`;
}

/**
 * Fetches a single prompt block from the registry.
 * Returns the content string, or null if not found / error.
 */
async function fetchBlock(adminClient: EdgeSupabaseClient, blockKey: PromptBlockKey, language: string): Promise<string | null> {
  const key = cacheKey(blockKey, language);
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  try {
    const { data, error } = await adminClient
      .from('prompt_registry')
      .select('content')
      .eq('block_key', blockKey)
      .eq('language', language)
      .eq('is_active', true)
      .single();

    if (error || !data?.content) {
      return null;
    }

    cache.set(key, data.content);
    return data.content;
  } catch (err) {
    console.warn(`[prompt-registry] Failed to fetch ${blockKey}/${language}:`, err);
    return null;
  }
}

/**
 * Loads a prompt block from DB with a code-constant fallback.
 *
 * Usage:
 *   const rule = await getPromptBlock(adminClient, 'asymmetry_rule', 'de', CODE_CONSTANT_DE);
 *
 * This guarantees:
 *   1. If the DB has an active row → use it (runtime-editable).
 *   2. If the DB read fails or no row → use the code constant (zero-downtime).
 */
export async function getPromptBlock(
  adminClient: EdgeSupabaseClient,
  blockKey: PromptBlockKey,
  language: SupportedLanguage | 'en',
  fallback: string,
): Promise<string> {
  // Normalize: non-DE languages fall back to 'en' in the registry
  const registryLang = language === 'de' ? 'de' : 'en';

  const content = await fetchBlock(adminClient, blockKey, registryLang);
  if (content) {
    return content;
  }

  return fallback;
}

/**
 * Preloads all prompt blocks for a given language in a single query.
 * Call this once at the start of a mediation turn to avoid N+1 queries.
 */
export async function preloadPromptBlocks(adminClient: EdgeSupabaseClient, language: SupportedLanguage | 'en'): Promise<void> {
  const registryLang = language === 'de' ? 'de' : 'en';

  try {
    const { data, error } = await adminClient
      .from('prompt_registry')
      .select('block_key, language, content')
      .eq('language', registryLang)
      .eq('is_active', true);

    if (error || !data) {
      console.warn('[prompt-registry] Preload failed, will use code fallbacks:', error?.message);
      return;
    }

    for (const row of data as PromptRegistryRow[]) {
      cache.set(cacheKey(row.block_key as PromptBlockKey, row.language), row.content);
    }
  } catch (err) {
    console.warn('[prompt-registry] Preload error:', err);
  }
}

/**
 * Retrieves all cached prompt blocks as a map (after preloading).
 * Returns only the blocks that are currently in the cache.
 * This is typically called after preloadPromptBlocks() to get the actual overrides.
 */
export function getCachedPromptBlocks(language: SupportedLanguage | 'en'): Record<string, string> {
  const registryLang = language === 'de' ? 'de' : 'en';
  const blocks: Record<string, string> = {};

  const blockKeys: PromptBlockKey[] = [
    'asymmetry_rule',
    'frame_endpoints',
    'essence_introduction',
    'phase_transparency',
    'tempo_sensing',
    'systemic_seeing',
  ];

  for (const blockKey of blockKeys) {
    const cachedContent = cache.get(cacheKey(blockKey, registryLang));
    if (cachedContent) {
      blocks[blockKey] = cachedContent;
    }
  }

  return blocks;
}

/**
 * Clears the in-memory cache. Useful for testing.
 */
export function clearPromptRegistryCache(): void {
  cache.clear();
}
