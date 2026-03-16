# Der Dritte – Email Templates

## Overview

5 email types × 6 languages = **30 templates**

### Email Types

| Type             | Supabase Template    | Description                                |
| ---------------- | -------------------- | ------------------------------------------ |
| `confirm-signup` | Confirm signup       | Welcome email with email verification link |
| `reset-password` | Reset password       | Password reset link                        |
| `magic-link`     | Magic link           | Passwordless sign-in link                  |
| `change-email`   | Change email address | New email confirmation                     |
| `invite`         | Invite user          | App invitation from another user           |

### Languages

`de` · `en` · `es` · `fr` · `it` · `ru`

## Subjects per Language

### confirm-signup

- 🇩🇪 `de` — Willkommen bei Der Dritte
- 🇬🇧 `en` — Welcome to Der Dritte
- 🇪🇸 `es` — Bienvenido a Der Dritte
- 🇫🇷 `fr` — Bienvenue sur Der Dritte
- 🇮🇹 `it` — Benvenuto su Der Dritte
- 🇷🇺 `ru` — Добро пожаловать в Der Dritte

### reset-password

- 🇩🇪 `de` — Passwort zurücksetzen
- 🇬🇧 `en` — Reset your password
- 🇪🇸 `es` — Restablecer contraseña
- 🇫🇷 `fr` — Réinitialiser le mot de passe
- 🇮🇹 `it` — Reimposta la password
- 🇷🇺 `ru` — Сброс пароля

### magic-link

- 🇩🇪 `de` — Dein Anmelde-Link
- 🇬🇧 `en` — Your sign-in link
- 🇪🇸 `es` — Tu enlace de acceso
- 🇫🇷 `fr` — Ton lien de connexion
- 🇮🇹 `it` — Il tuo link di accesso
- 🇷🇺 `ru` — Твоя ссылка для входа

### change-email

- 🇩🇪 `de` — Neue E-Mail-Adresse bestätigen
- 🇬🇧 `en` — Confirm your new email
- 🇪🇸 `es` — Confirma tu nuevo correo
- 🇫🇷 `fr` — Confirme ton nouvel e-mail
- 🇮🇹 `it` — Conferma la nuova email
- 🇷🇺 `ru` — Подтверди новую почту

### invite

- 🇩🇪 `de` — Du wurdest zu Der Dritte eingeladen
- 🇬🇧 `en` — You've been invited to Der Dritte
- 🇪🇸 `es` — Te han invitado a Der Dritte
- 🇫🇷 `fr` — Tu as été invité(e) sur Der Dritte
- 🇮🇹 `it` — Sei stato invitato su Der Dritte
- 🇷🇺 `ru` — Тебя пригласили в Der Dritte

## Setup: Supabase

In the Supabase Dashboard → Authentication → Email Templates:

1. Select the template type (e.g., "Confirm signup")
2. Paste the **subject** from the table above (German for now, since Supabase doesn't support per-language subjects)
3. Paste the **HTML body** from the corresponding `de/*.html` file
4. The templates use `{{ .ConfirmationURL }}` – Supabase's built-in variable

**Note:** Supabase only supports one language per template. For multilingual subjects, migrate to Resend + custom auth hooks.

## Migration to Resend (DONE)

The `send-auth-email` Edge Function handles all auth emails via Resend:

1. Supabase Auth Hook intercepts auth emails → calls `send-auth-email`
2. Edge Function reads `user.user_metadata.language` to resolve locale
3. Selects correct subject + template content from `emailContent.ts`
4. Builds HTML from shared template (`emailTemplate.ts`)
5. Sends via Resend API from `noreply@derdritte.app`

### Setup steps (one-time)

See `SETUP-EMAIL.md` in project root for the full Cloudflare + Resend + Supabase wiring guide.

## Template Variables

All templates use `{{ .ConfirmationURL }}` as the action link. This works with:

- Supabase Auth (natively)
- Resend (pass as template variable)

## Preview

Open `preview.html` in a browser to preview all templates interactively.

## File Structure

```
emails/
├── README.md
├── preview.html
├── de/
│   ├── confirm-signup.html
│   ├── reset-password.html
│   ├── magic-link.html
│   ├── change-email.html
│   └── invite.html
├── en/
│   └── ...
├── es/
│   └── ...
├── fr/
│   └── ...
├── it/
│   └── ...
└── ru/
    └── ...
```
