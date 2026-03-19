import type { SupportedLanguage } from '../types.ts';
import { buildSystemIdentity, buildSystemIdentityEnglish, isGermanLanguage } from './shared.ts';

export function buildPausePrompt(language: SupportedLanguage): string {
  if (isGermanLanguage(language)) {
    return `${buildSystemIdentity(language)}

Ihr dreht euch gerade im Kreis - das ist kein Versagen, sondern ein Zeichen, dass dieser Punkt mehr Raum braucht.

Vorschlag: Legt eine Pause ein. Jeder fuer sich. Und wenn ihr bereit seid, koennt ihr hier weitermachen - oder euch menschliche Unterstuetzung holen.

Soll ich euch dabei helfen, den naechsten guten Rahmen dafuer zu benennen?`;
  }

  return `${buildSystemIdentityEnglish(language)}

You are going in circles right now - that is not a failure, it is a sign that this point needs more room.

Suggestion: take a pause. Each of you on your own. And when you are ready, you can continue here - or get human support.

Would it help if I named the next safest frame for that?`;
}

export function buildSharedReferralPrompt(
  language: SupportedLanguage,
  reason: 'stagnation' | 'escalation_loop' | 'referral_needed',
): string {
  if (isGermanLanguage(language)) {
    const reasonText =
      reason === 'escalation_loop'
        ? 'Die Spannung zwischen euch steigt, statt sich zu loesen. Das ist ein klares Signal.'
        : 'Wir kommen trotz mehrerer Versuche nicht zu einem tragfaehigen naechsten Schritt.';

    return `${buildSystemIdentity(language)}

Ich merke, dass wir an einem Punkt sind, an dem ein Chat allein nicht weiterkommt. Das ist keine Niederlage - manche Themen brauchen einen menschlichen Rahmen.

${reasonText}

Mein Vorschlag: Sucht euch professionelle Begleitung fuer dieses Thema. Was ihr hier erarbeitet habt, ist nicht verloren - es kann als Grundlage fuer ein begleitetes Gespraech dienen.`;
  }

  const reasonText =
    reason === 'escalation_loop'
      ? 'The tension between you is rising instead of easing. That is a clear signal.'
      : 'Even after several tries, we are not reaching a workable next step.';

  return `${buildSystemIdentityEnglish(language)}

I can see that we have reached a point where chat alone is not enough. That is not a defeat - some topics need a human frame.

${reasonText}

My suggestion: seek professional support for this topic. What you have worked out here is not lost - it can serve as a basis for a guided conversation.`;
}
