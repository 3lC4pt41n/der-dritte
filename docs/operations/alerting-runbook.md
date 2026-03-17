# Alerting Runbook — Der Dritte

## Sentry (Crash Reporting)

### Setup

- **Project:** `derdritte` bei sentry.io
- **DSN:** Wird über `EXPO_PUBLIC_SENTRY_DSN` (Client) und `SENTRY_DSN` (Edge Functions) konfiguriert
- **Environments:** `production`, `staging`, `development`

### Alert Rules (empfohlen)

| Alert                | Bedingung                                 | Aktion                     |
| -------------------- | ----------------------------------------- | -------------------------- |
| Neue Fehlergruppe    | Jeder neue Issue (Frequency: 1 in 1h)     | E-Mail an Tim              |
| Spike                | >10 Events in 10 Minuten                  | Slack/E-Mail               |
| Unhandled Exception  | `handled: false`                          | Sofortige E-Mail           |
| Edge Function Fehler | Tag `functionName: mediate` + Rate >5/min | Slack/E-Mail               |
| LLM Timeout          | Message enthält `LLM request timed out`   | E-Mail (wenn >3 in 10 min) |

### Triage

1. **P0 (sofort):** Unhandled Exceptions, Auth-Fehler, Datenverlust
2. **P1 (heute):** LLM-Timeouts, Rate-Limiting-Fehler, Edge Function Crashes
3. **P2 (diese Woche):** UI-Rendering-Fehler, Netzwerk-Fehler

---

## PostHog (Analytics)

### Setup

- **API Key:** `EXPO_PUBLIC_POSTHOG_API_KEY`
- **Host:** EU-Instanz (`https://eu.i.posthog.com`)

### Getrackte Events

| Event                  | Wo              | Properties         |
| ---------------------- | --------------- | ------------------ |
| `onboarding_completed` | App.tsx         | —                  |
| `room_created`         | RoomSetupScreen | `room_id`          |
| `message_sent`         | useChatRoom     | `scope`, `room_id` |
| `mediation_received`   | useChatRoom     | `scope`, `room_id` |
| `paywall_viewed`       | PaywallScreen   | —                  |
| `purchase_completed`   | PaywallScreen   | `package_id`       |

### Dashboard (empfohlen)

1. **DAU:** Distinct users mit mindestens 1 Event pro Tag
2. **Kern-Funnel:** `onboarding_completed` → `room_created` → `message_sent` → `mediation_received`
3. **Paywall-Conversion:** `paywall_viewed` → `purchase_completed`
4. **Nachrichten/Tag:** Count `message_sent` by day, split by `scope`

---

## Safety Alert Webhook

### Setup

- **Webhook URL:** `SAFETY_ALERT_WEBHOOK_URL` (Supabase Secret)
- **Bearer Token:** `SAFETY_ALERT_WEBHOOK_BEARER_TOKEN` (Supabase Secret)
- **Timeout:** `SAFETY_ALERT_TIMEOUT_MS` (Default: 2500ms)

### Empfohlener Empfänger

Slack Incoming Webhook → Dedizierter `#safety-alerts` Channel

### Payload-Format

```json
{
  "event": "safety_incident.created",
  "incident_id": "uuid",
  "room_id": "uuid",
  "thread_id": "uuid",
  "user_id": "uuid",
  "scope": "private | shared",
  "language": "de | en | es | fr | it | ru",
  "escalation": "hotline_referral",
  "matched_pattern": "regex_source",
  "message_excerpt": "trimmed text",
  "reported_at": "ISO 8601"
}
```

### Eskalation

1. **Jeder Alert:** Wird gesichtet innerhalb von 4h (Geschäftszeiten)
2. **Wiederholte Alerts vom selben User:** Innerhalb von 1h eskalieren
3. **Gewalt-Alerts:** Sofortige Prüfung

---

## Checkliste: Alerts einrichten

- [ ] Sentry-Projekt erstellen und DSN setzen
- [ ] Sentry Alert Rules konfigurieren (siehe Tabelle oben)
- [ ] PostHog-Projekt erstellen und API Key setzen
- [ ] PostHog-Dashboard erstellen (DAU, Funnel, Paywall)
- [ ] Slack Webhook erstellen und als Supabase Secret setzen
- [ ] Test-Safety-Incident auslösen und Delivery verifizieren

---

_Erstellt: 13. März 2026_
