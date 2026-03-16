# Email-Setup: Cloudflare + Resend + Supabase

Alle Auth-Mails (Signup-Bestätigung, Passwort-Reset, Magic Link, E-Mail-Änderung, Einladung) werden über **Resend** von `noreply@derdritte.app` verschickt – mit korrektem Betreff in der Sprache des Users.

---

## 1. Cloudflare DNS für derdritte.app

> Dashboard: https://dash.cloudflare.com → derdritte.app → DNS

### 1.1 Resend Domain-Verifizierung (SPF + DKIM)

Nachdem du die Domain in Resend hinzugefügt hast (Schritt 2), gibt dir Resend DNS-Records zum Eintragen. Typisch:

| Typ   | Name                            | Inhalt                                | TTL  |
| ----- | ------------------------------- | ------------------------------------- | ---- |
| TXT   | `@`                             | `v=spf1 include:_spf.resend.com ~all` | Auto |
| CNAME | `resend._domainkey`             | _(Wert von Resend)_                   | Auto |
| CNAME | `r2._domainkey` _(falls nötig)_ | _(Wert von Resend)_                   | Auto |

### 1.2 DMARC (optional, empfohlen)

| Typ | Name     | Inhalt                                             | TTL  |
| --- | -------- | -------------------------------------------------- | ---- |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@derdritte.app` | Auto |

> Später auf `p=quarantine` oder `p=reject` hochstufen.

### 1.3 MX-Records (nur nötig, falls ihr auch Mails empfangen wollt)

Für reines Senden nicht erforderlich. Falls doch:

| Typ | Name | Inhalt                                  | Priorität | TTL  |
| --- | ---- | --------------------------------------- | --------- | ---- |
| MX  | `@`  | `feedback-smtp.eu-west-1.amazonses.com` | 10        | Auto |

---

## 2. Resend einrichten

> Dashboard: https://resend.com/domains

### 2.1 Domain hinzufügen

1. **Domains** → **Add Domain** → `derdritte.app`
2. Resend zeigt DNS-Records → in Cloudflare eintragen (siehe 1.1)
3. **Verify** klicken – kann bis zu 72h dauern (meist 5 Min bei Cloudflare)

### 2.2 API Key erstellen

1. **API Keys** → **Create API Key**
2. Name: `der-dritte-supabase`
3. Permission: **Sending access** (nur senden, kein Full Access)
4. Domain restriction: `derdritte.app`
5. **Key kopieren** (wird nur einmal angezeigt!) → für Schritt 3

---

## 3. Supabase Secrets setzen

```bash
# Resend API Key
supabase secrets set RESEND_API_KEY=re_DEIN_API_KEY

# Absender-Adresse
supabase secrets set RESEND_FROM_EMAIL="Der Dritte <noreply@derdritte.app>"

# Shared Secret für Auth Hook (zufälligen String generieren)
# z.B.: openssl rand -hex 32
supabase secrets set AUTH_HOOK_SECRET=DEIN_ZUFALLS_SECRET
```

---

## 4. Edge Function deployen

```bash
supabase functions deploy send-auth-email --no-verify-jwt
```

> Die Funktion braucht kein JWT – sie wird von Supabase Auth intern aufgerufen.

---

## 5. Supabase Auth Hook aktivieren

> Dashboard: https://supabase.com/dashboard/project/fznpfqxkxblozuqozkkm/auth/hooks

1. **Auth Hooks** → **Add Hook**
2. **Hook type:** `Send Email`
3. **Method:** `HTTPS`
4. **URL:** `https://fznpfqxkxblozuqozkkm.supabase.co/functions/v1/send-auth-email`
5. **HTTP Headers:**
   - `Authorization`: `Bearer DEIN_AUTH_HOOK_SECRET` (derselbe Wert aus Schritt 3)
   - `Content-Type`: `application/json`
6. **Enable** → Speichern

---

## 6. Testen

### Schnelltest über Resend

Sende eine Test-Mail über das Resend-Dashboard → **Emails** → **Send Test Email**.

### Auth-Flow testen

1. Neuen User in der App registrieren (mit einer Test-E-Mail-Adresse)
2. Prüfe:
   - Mail kommt von `noreply@derdritte.app`
   - Betreff ist in der richtigen Sprache
   - Bestätigungslink funktioniert
3. Passwort-Reset testen
4. In Supabase Logs prüfen: **Edge Functions** → `send-auth-email` → Logs

### Debugging

```bash
# Logs der Edge Function live ansehen
supabase functions logs send-auth-email --tail

# Resend Dashboard → Emails für Zustellstatus
# https://resend.com/emails
```

---

## Architektur

```
User signiert sich an
        ↓
Supabase Auth (signup/recovery/magiclink/...)
        ↓
Auth Hook: POST /functions/v1/send-auth-email
        ↓
Edge Function:
  1. Liest user.user_metadata.language
  2. Wählt Betreff + Template-Inhalt (6 Sprachen × 5 E-Mail-Typen)
  3. Baut HTML aus Basis-Template
  4. Sendet via Resend API
        ↓
Resend → noreply@derdritte.app → User-Inbox
```

## Dateien

| Datei                                                 | Beschreibung                          |
| ----------------------------------------------------- | ------------------------------------- |
| `supabase/functions/send-auth-email/index.ts`         | Haupthandler                          |
| `supabase/functions/send-auth-email/emailContent.ts`  | Subjects + Texte pro Sprache          |
| `supabase/functions/send-auth-email/emailTemplate.ts` | HTML-Template-Builder                 |
| `emails/`                                             | Original-Templates (Referenz/Preview) |
