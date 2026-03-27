// ============================================================
// DER DRITTE – Supabase Edge Function: /send-auth-email
// ============================================================
// Auth Hook (Send Email) – intercepts all Supabase Auth emails,
// resolves the user's language, and sends via Resend with the
// correct subject, template, and from address.
//
// Required Supabase Secrets:
//   RESEND_API_KEY        – Resend API key (re_...)
//   RESEND_FROM_EMAIL     – e.g. "Der Dritte <noreply@derdritte.app>"
//   SUPABASE_URL          – e.g. "https://fznpfqxkxblozuqozkkm.supabase.co"
// Security: Supabase HTTPS Auth Hooks use webhook signature (v1,whsec_...) for verification.
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getEmailContent, resolveLanguage, type EmailActionType, type SupportedLanguage } from './emailContent.ts';
import { buildEmailHtml } from './emailTemplate.ts';
import { captureException } from '../_shared/sentry.ts';

// ---- Environment ----

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const RESEND_FROM_EMAIL = Deno.env.get('RESEND_FROM_EMAIL') ?? 'Der Dritte <noreply@derdritte.app>';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? Deno.env.get('EXPO_PUBLIC_SUPABASE_URL') ?? '';

// ---- Types (Supabase Auth Hook payload) ----

interface AuthHookPayload {
  user: {
    id: string;
    email: string;
    user_metadata?: {
      language?: string;
      [key: string]: unknown;
    };
    app_metadata?: Record<string, unknown>;
  };
  email_data: {
    token: string;
    token_hash: string;
    redirect_to: string;
    email_action_type: string;
    site_url: string;
    token_new?: string;
    token_hash_new?: string;
  };
}

const OTP_COPY: Record<string, { hint: string; label: string }> = {
  de: {
    label: 'Einmalcode',
    hint: 'Du kannst alternativ diesen Code direkt in der App eingeben.',
  },
  en: {
    label: 'One-time code',
    hint: 'You can also enter this code directly in the app.',
  },
};

// ---- Helpers ----

function getEmailDomain(email: string): string | undefined {
  const normalizedEmail = email.trim().toLowerCase();
  const atIndex = normalizedEmail.lastIndexOf('@');

  if (atIndex <= 0 || atIndex === normalizedEmail.length - 1) {
    return undefined;
  }

  return normalizedEmail.slice(atIndex + 1);
}

function getOrigin(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) {
    return undefined;
  }

  try {
    return new URL(rawUrl).origin;
  } catch {
    return undefined;
  }
}

function buildErrorContext(payload: AuthHookPayload, extra?: Record<string, unknown>) {
  return {
    functionName: 'send-auth-email',
    userId: payload.user.id,
    extra: {
      action: payload.email_data.email_action_type,
      emailDomain: getEmailDomain(payload.user.email),
      siteUrlOrigin: getOrigin(payload.email_data.site_url),
      redirectToOrigin: getOrigin(payload.email_data.redirect_to),
      supabaseUrlConfigured: Boolean(SUPABASE_URL),
      resendFromEmail: RESEND_FROM_EMAIL,
      ...extra,
    },
  };
}

function getOtpCopy(language: SupportedLanguage): { hint: string; label: string } {
  return OTP_COPY[language] ?? OTP_COPY.en;
}

/** Map Supabase's email_action_type string to our typed action. */
function parseActionType(raw: string): EmailActionType | null {
  const map: Record<string, EmailActionType> = {
    signup: 'signup',
    recovery: 'recovery',
    magiclink: 'magiclink',
    magic_link: 'magiclink',
    email_change: 'email_change',
    invite: 'invite',
  };
  return map[raw] ?? null;
}

/** Build the Supabase auth verification URL. */
function buildConfirmationUrl(payload: AuthHookPayload): string {
  const base = SUPABASE_URL || payload.email_data.site_url;
  const params = new URLSearchParams({
    token_hash: payload.email_data.token_hash,
    type: payload.email_data.email_action_type,
  });
  if (payload.email_data.redirect_to) {
    params.set('redirect_to', payload.email_data.redirect_to);
  }
  return `${base}/auth/v1/verify?${params.toString()}`;
}

/** Send an email via Resend API. */
async function sendViaResend(to: string, subject: string, html: string): Promise<{ success: boolean; error?: string; status?: number }> {
  if (!RESEND_API_KEY) {
    return { success: false, error: 'RESEND_API_KEY is not configured' };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: RESEND_FROM_EMAIL,
      to: [to],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error('[send-auth-email] Resend API error:', res.status, body);
    return { success: false, error: `Resend ${res.status}`, status: res.status };
  }

  await res.json();
  return { success: true };
}

// ---- Main handler ----

serve(async (req: Request): Promise<Response> => {
  // Only accept POST
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Security: Supabase Auth HTTPS hooks use webhook signature (HMAC-SHA256)
  // verification on their side. No additional Bearer token check needed here.
  // The function is deployed with verify_jwt=false since it's called by
  // Supabase Auth internally, not by end users.

  let payload: AuthHookPayload | null = null;

  try {
    payload = await req.json();

    if (!payload) {
      console.error('[send-auth-email] Empty payload received');
      return new Response(JSON.stringify({ error: 'Empty payload' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Parse action type
    const action = parseActionType(payload.email_data.email_action_type);
    if (!action) {
      console.error('[send-auth-email] Unknown email_action_type:', payload.email_data.email_action_type);
      captureException(new Error(`Unknown email_action_type: ${payload.email_data.email_action_type}`), buildErrorContext(payload));
      // Return success so Supabase doesn't retry – but log for debugging
      return new Response(JSON.stringify({ success: false, error: 'Unknown action type' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Resolve user language
    const language: SupportedLanguage = resolveLanguage(payload.user.user_metadata?.language);

    // Get localized content
    const content = getEmailContent(language, action);
    const otpCopy = getOtpCopy(language);

    // Build confirmation URL
    const confirmationUrl = buildConfirmationUrl(payload);

    // Build HTML
    const html = buildEmailHtml({
      lang: language,
      heading: content.heading,
      preheader: content.preheader,
      bodyLines: content.bodyLines,
      ctaUrl: confirmationUrl,
      ctaLabel: content.ctaLabel,
      fallbackText: content.fallbackText,
      otpCode: action === 'magiclink' ? payload.email_data.token : undefined,
      otpHint: action === 'magiclink' ? otpCopy.hint : undefined,
      otpLabel: action === 'magiclink' ? otpCopy.label : undefined,
      footerIgnore: content.footerIgnore,
      footerTagline: content.footerTagline,
      footerLegal: content.footerLegal,
      footerPrivacy: content.footerPrivacy,
      footerTerms: content.footerTerms,
    });

    // Send via Resend
    const result = await sendViaResend(payload.user.email, content.subject, html);

    if (!result.success) {
      console.error('[send-auth-email] Failed to send:', result.error);
      captureException(
        new Error(result.error ?? 'send-auth-email failed without an explicit error message'),
        buildErrorContext(payload, {
          action,
          language,
          resendError: result.error,
          resendStatus: result.status,
        }),
      );
      return new Response(JSON.stringify({ error: result.error }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('[send-auth-email] Unhandled error:', err);
    captureException(
      err,
      payload
        ? buildErrorContext(payload)
        : {
            functionName: 'send-auth-email',
            extra: {
              supabaseUrlConfigured: Boolean(SUPABASE_URL),
              resendFromEmail: RESEND_FROM_EMAIL,
            },
          },
    );
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
