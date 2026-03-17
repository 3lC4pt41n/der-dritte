# Safety Alerting Runbook

## Ziel

`safety_incidents` werden nicht nur gespeichert, sondern bei hohem Risiko zusaetzlich an einen Ops-Kanal (Webhook) gemeldet.

## Aktivierung

Setze diese GitHub Secrets fuer den Workflow `Deploy to Supabase`:

- `SAFETY_ALERT_WEBHOOK_URL` (Pflicht fuer aktive Alerts)
- `SAFETY_ALERT_WEBHOOK_BEARER_TOKEN` (optional, falls dein Endpoint Auth braucht)
- `SAFETY_ALERT_TIMEOUT_MS` (optional, Default: `2500`)

Wenn `SAFETY_ALERT_WEBHOOK_URL` nicht gesetzt ist, bleibt Logging aktiv, Delivery-Status ist `skipped`.

## Webhook Payload

Die Edge Function `mediate` sendet bei Safety-Treffern ein POST mit:

```json
{
  "event": "safety_incident.created",
  "incident_id": "uuid",
  "room_id": "uuid",
  "thread_id": "uuid",
  "user_id": "uuid",
  "scope": "private|shared",
  "language": "de|en|es|fr|it|ru",
  "escalation": "hotline_referral",
  "matched_pattern": "regex_source",
  "message_excerpt": "trimmed text",
  "reported_at": "ISO-8601"
}
```

## Operative Abfragen (SQL)

Offene/fehlgeschlagene Lieferungen:

```sql
select id, created_at, alert_status, alert_error, room_id, user_id
from public.safety_incidents
where alert_status in ('pending', 'failed')
order by created_at desc
limit 100;
```

Delivery-Health (letzte 24h):

```sql
select alert_status, count(*) as incidents
from public.safety_incidents
where created_at >= now() - interval '24 hours'
group by alert_status
order by incidents desc;
```

## Incident Handling

1. `failed`-Events innerhalb von 15 Minuten pruefen.
2. Falls Webhook-Down: Endpoint reparieren, danach manuelle Nachmeldung betroffener `incident_id`s.
3. Wenn Safety-Spike in kurzer Zeit: Room/User-IDs priorisiert an Moderation/Support weitergeben.
