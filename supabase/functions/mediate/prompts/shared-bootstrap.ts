// ============================================================
// DER DRITTE – Shared Room Bootstrap Greeting
// ============================================================
// Static opening statement when both participants enter the
// shared room. No LLM call needed — fast and deterministic.
// ============================================================

import type { SupportedLanguage } from '../types.ts';
import { isGermanLanguage } from './shared.ts';

/**
 * Builds the opening mediator greeting for the shared room.
 * This is the first message both participants see when the
 * shared conversation begins — before either person writes.
 *
 * The message:
 * 1. Welcomes both participants
 * 2. Sets expectations (moderator role, no raw text forwarding)
 * 3. References the room topic if available
 * 4. Invites both to share their perspective
 * 5. Explains async turn-taking if applicable
 */
export function buildSharedBootstrapGreeting(
  language: SupportedLanguage,
  roomTitle?: string,
  isAsync = false,
): string {
  if (isGermanLanguage(language)) {
    const topicLine = roomTitle ? `\n\nEuer Thema: „${roomTitle}".` : '';
    const asyncNote = isAsync
      ? '\n\nDieser Raum läuft versetzt — ihr müsst nicht gleichzeitig hier sein. Schreibt in eurem eigenen Tempo. Sobald beide geantwortet haben, fasse ich zusammen.'
      : '';

    return `Willkommen im gemeinsamen Raum. Ich bin Der Dritte und begleite euer Gespräch als Mediator.${topicLine}

Hier gelten ein paar einfache Regeln: Ich lese eure Nachrichten mit. Unkritische Aussagen seht ihr direkt voneinander — bei kritischen Formulierungen fasse ich zusammen, damit das Gespräch konstruktiv bleibt. Es geht nicht darum, Recht zu haben, sondern einander zu verstehen.${asyncNote}

Beschreibt beide in eigenen Worten, wie ihr die Situation gerade erlebt und was euch wichtig ist. Ich höre zu und bringe eure Perspektiven zusammen.`;
  }

  // English fallback (also used for other languages as base)
  const topicLine = roomTitle ? `\n\nYour topic: "${roomTitle}".` : '';
  const asyncNote = isAsync
    ? "\n\nThis room works asynchronously — you don't need to be here at the same time. Write at your own pace. Once both of you have responded, I'll bring your perspectives together."
    : '';

  return `Welcome to the shared room. I'm Der Dritte and I'll be guiding your conversation as mediator.${topicLine}

A few simple ground rules: I read along with your messages. Non-critical statements are shown directly to each other — for critical phrasing, I'll summarize so the conversation stays constructive. This isn't about being right, but about understanding each other.${asyncNote}

Please both describe in your own words how you're experiencing the situation and what matters most to you. I'm listening and will bring your perspectives together.`;
}
