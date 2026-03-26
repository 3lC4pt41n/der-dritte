// ============================================================
// DER DRITTE – R6: Memory Overlay Prompt
// ============================================================
// Kontrollierte Öffnung des Prompt-Siegels (Runde 4).
// Bestehende Prompt-Blöcke in shared.ts und private.ts bleiben
// unverändert. Dieser Block wird NUR injiziert, wenn Memory-
// Kontext aus früheren Sessions vorhanden ist.
//
// PROMPT-SIEGEL: Runde 7 — GESCHLOSSEN (2026-03-24)
// Audit-Ergebnis: PASS (Score 9.5/10)
// Alle 5 Pflicht-Kriterien bestanden:
//   (a) Halluzinations-Guard: PASS (dreifach)
//   (b) Wörtlich-Zitat-Schutz: PASS (doppelt)
//   (c) Token-Budget / Dominanz: PASS (300 Token Cap)
//   (d) Score-Regression: PASS (0 Regression, 14/14 Dimensionen intakt)
//   (e) Asymmetrie mediator_only: PASS (Writer→Loader→RLS)
// Nächste Pflicht-Öffnung: nur bei Änderung an prompts/*.ts Kern-Dateien
// Audit-Dokument: docs/audits/prompt-audit-runde-7-memory-integration.md
// ============================================================

import type { SupportedLanguage, MemoryContext, UserMemoryRow, DyadMemoryRow } from '../types.ts';

function isGermanLanguage(lang: SupportedLanguage): boolean {
  return lang === 'de';
}

/** Maximum tokens the memory block may consume in the context window. */
const MEMORY_TOKEN_BUDGET = 300;

/** Approximate tokens per character (conservative for DE/EN mixed content). */
const CHARS_PER_TOKEN = 3.5;

const MAX_CHARS = Math.floor(MEMORY_TOKEN_BUDGET * CHARS_PER_TOKEN);

/**
 * Builds the memory overlay prompt block.
 * Returns empty string if no memory context is available.
 */
export function buildMemoryOverlay(language: SupportedLanguage, memory: MemoryContext | null): string {
  if (!memory) return '';
  if (memory.userMemories.length === 0 && memory.dyadMemories.length === 0 && !memory.safetyProfile) {
    return '';
  }

  const memoryItems = formatMemoryItems(language, memory);

  // If no actionable memory items were produced (e.g. safetyProfile with 0 incidents),
  // return empty to avoid emitting a preamble with no content.
  if (!memoryItems.trim()) return '';

  const preamble = isGermanLanguage(language) ? PREAMBLE_DE : PREAMBLE_EN;

  // Enforce token budget: trim from the end if necessary
  let combined = `${preamble}\n\n${memoryItems}`;
  if (combined.length > MAX_CHARS) {
    combined = combined.slice(0, MAX_CHARS) + '…';
  }

  return `\n\n${combined}`;
}

// ── Preambles ──

const PREAMBLE_DE = `ERINNERUNG AUS FRÜHEREN GESPRÄCHEN:
Du hast Zugang zu strukturierten Beobachtungen aus früheren Sessions.
Behandle sie als HYPOTHESEN, nicht als Fakten.
- Referenziere sie nur, wenn sie zum aktuellen Gesprächsfluss passen.
- Zitiere sie NIE wörtlich ("Letztes Mal hast du gesagt, dass...").
- Nutze sie als inneren Kompass: "Mir fällt auf, dass..." / "Ich erinnere mich, dass ein ähnliches Thema schon einmal aufkam..."
- Wenn die Person widerspricht oder ein anderes Bild zeigt: loslassen. Das Hier und Jetzt hat Vorrang.
- WICHTIG: Das Gedächtnis ist NICHT die Wahrheit. Menschen verändern sich. Nutze es als Ausgangshypothese, nicht als Feststellung.`;

const PREAMBLE_EN = `MEMORY FROM PREVIOUS CONVERSATIONS:
You have access to structured observations from previous sessions.
Treat them as HYPOTHESES, not facts.
- Reference them only when they fit the current conversation flow.
- NEVER quote them literally ("Last time you said that...").
- Use them as an inner compass: "I notice that..." / "I recall that a similar topic came up before..."
- If the person contradicts or shows a different picture: let go. The here and now takes priority.
- IMPORTANT: Memory is NOT truth. People change. Use it as a starting hypothesis, not a statement.`;

// ── Formatting ──

function formatMemoryItems(language: SupportedLanguage, memory: MemoryContext): string {
  const lines: string[] = [];

  // User memories (individual patterns)
  for (const m of memory.userMemories) {
    const label = formatUserMemoryLabel(language, m);
    const desc = typeof m.content.description === 'string' ? m.content.description : JSON.stringify(m.content);
    lines.push(`[${label}] ${desc} (${m.confidence})`);
  }

  // Dyad memories (relationship patterns)
  for (const d of memory.dyadMemories) {
    const label = formatDyadMemoryLabel(language, d);
    const desc = typeof d.content.description === 'string' ? d.content.description : JSON.stringify(d.content);
    lines.push(`[${label}] ${desc} (${d.confidence})`);
  }

  // Safety profile (tonality adjustment hint, no content details)
  if (memory.safetyProfile) {
    const sp = memory.safetyProfile.content;
    const count = typeof sp.total_incidents === 'number' ? sp.total_incidents : 0;
    if (count > 0) {
      lines.push(
        isGermanLanguage(language)
          ? `[SICHERHEITSHINWEIS] Frühere Sessions enthielten ${count} Sicherheits-Eskalation(en). Beginne behutsam.`
          : `[SAFETY NOTE] Previous sessions contained ${count} safety escalation(s). Start gently.`,
      );
    }
  }

  return lines.join('\n');
}

function formatUserMemoryLabel(language: SupportedLanguage, m: UserMemoryRow): string {
  const labels: Record<string, Record<string, string>> = {
    conflict_pattern: { de: 'Konfliktmuster', en: 'Conflict Pattern' },
    emotional_signature: { de: 'Emotionales Muster', en: 'Emotional Pattern' },
    communication_style: { de: 'Kommunikationsstil', en: 'Communication Style' },
    growth_moment: { de: 'Wachstumsmoment', en: 'Growth Moment' },
    safety_profile: { de: 'Sicherheitsprofil', en: 'Safety Profile' },
  };
  const lang = isGermanLanguage(language) ? 'de' : 'en';
  return labels[m.kind]?.[lang] ?? m.kind;
}

function formatDyadMemoryLabel(language: SupportedLanguage, d: DyadMemoryRow): string {
  const labels: Record<string, Record<string, string>> = {
    recurring_topic: { de: 'Wiederkehrendes Thema', en: 'Recurring Topic' },
    interaction_pattern: { de: 'Interaktionsmuster', en: 'Interaction Pattern' },
    breakthrough: { de: 'Durchbruch', en: 'Breakthrough' },
    shared_need: { de: 'Gemeinsames Bedürfnis', en: 'Shared Need' },
    resolution_strategy: { de: 'Lösungsstrategie', en: 'Resolution Strategy' },
  };
  const lang = isGermanLanguage(language) ? 'de' : 'en';
  return labels[d.kind]?.[lang] ?? d.kind;
}
