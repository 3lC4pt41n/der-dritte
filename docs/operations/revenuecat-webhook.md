# RevenueCat Webhook Operations

## Required Secrets

| Secret                      | Environment          | Required | Notes                                                                                                        |
| --------------------------- | -------------------- | -------- | ------------------------------------------------------------------------------------------------------------ |
| `REVENUECAT_WEBHOOK_SECRET` | Production + staging | Yes      | Shared bearer secret. If missing, webhook auth is skipped, so verify this before any public launch.          |
| `ALLOW_SANDBOX_WEBHOOK`     | Staging/test only    | Optional | Set exactly to `true` only when sandbox RevenueCat events should mint test tokens. Do not set in production. |
| `SUPABASE_URL`              | Supabase-managed     | Yes      | Provided by Supabase Edge Functions.                                                                         |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase-managed     | Yes      | Required for wallet updates and token transaction logs.                                                      |

## Production Checklist

- [ ] `REVENUECAT_WEBHOOK_SECRET` is set in Supabase production secrets.
- [ ] RevenueCat webhook sends `Authorization: Bearer <secret>`.
- [ ] `ALLOW_SANDBOX_WEBHOOK` is not set in Supabase production secrets.
- [ ] A RevenueCat production purchase mints tokens once.
- [ ] A RevenueCat sandbox/TestFlight purchase returns `{ "skipped": true, "reason": "sandbox" }` and does not mint tokens.

## Staging Checklist

- [ ] `REVENUECAT_WEBHOOK_SECRET` is set.
- [ ] Set `ALLOW_SANDBOX_WEBHOOK=true` only when testing wallet minting with sandbox purchases.
- [ ] Remove or unset `ALLOW_SANDBOX_WEBHOOK` again before using staging data for realistic wallet metrics.

## Event Handling Notes

- Consumable purchases mint into `purchased_balance`.
- Subscription purchases and renewals refill `subscription_balance` or enable unlimited access.
- `REFUND` events revoke subscription access immediately and clamp consumable refunds to the remaining `purchased_balance`.
- Sandbox events are skipped after auth, user validation, and product resolution, but before any wallet mutation.
