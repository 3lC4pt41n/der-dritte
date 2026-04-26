# Work Order — RevenueCat-Webhook: REFUND-Event-Handling

**Datum**: 2026-04-26
**Autor**: Cowork (im Auftrag von Tim Mergenthaler)
**Ausführender**: Codex
**Status**: ✅ Done — umgesetzt durch Codex am 2026-04-26
**Phase**: pre-Phase-4 (Launch) — kein Beta-Blocker, klarer Launch-Blocker
**Priorität**: P1 (Launch-Blocker, weil Vector für Refund-Loop-Missbrauch)
**Implementierungs-Notiz**: Code-Inspektion zeigte, dass `add_tokens_internal` negative Beträge aktuell ablehnt (`p_amount <= 0`). Die Umsetzung bucht Consumable-Refunds daher per geklemmtem `user_tokens.purchased_balance`-Update zurück und schreibt danach den `token_transactions`-Audit-Log.
**⚠️ Konflikt-Hinweis**: Diese Work Order **und** `2026-04-26_webhook-sandbox-filter.md` editieren beide `supabase/functions/revenuecat-webhook/index.ts`. **Sequenziell** ausführen oder beide in einem Branch konsolidieren — sonst Merge-Konflikt-Risiko.

---

## 0. Kontext

`supabase/functions/revenuecat-webhook/index.ts` (415 LOC) verarbeitet 6 Event-Types via switch (Z. 374-408): `INITIAL_PURCHASE`, `NON_RENEWING_PURCHASE`, `RENEWAL`, `PRODUCT_CHANGE`, `CANCELLATION`, `EXPIRATION`, `BILLING_ISSUE`. **REFUND ist NICHT behandelt** — fällt in den `default`-Case und wird nur geloggt.

Konsequenz: User kauft `messages_intensiv` (500 Tokens), bekommt Tokens, beantragt Apple-Refund, Apple erstattet — dem User bleiben die 500 Tokens. Bei Beta-Skala vernachlässigbar; bei Launch ein offener Vector für **Refund-Loop-Missbrauch** (kaufen → Tokens nutzen → Refund → erneut kaufen → Refund-Loop).

`token_transaction_type` Enum (Migration `20260320130000_dual_wallet_message_credits.sql`) unterstützt bereits `'refund'`. RPC `add_tokens_internal` akzeptiert beliebige amounts inkl. negative. Infrastruktur ist da, fehlt nur der Handler.

---

## 1. Goal

`case 'REFUND':` ergänzen, der je nach Produkt-Typ (Consumable / Subscription) korrekt zurückbucht. Edge-Case `purchased_balance < refund_amount` sauber behandeln (kein negativer Wallet-Saldo).

---

## 2. Implementation

### 2.1 Switch-Case ergänzen

In `index.ts` Z. 374-408 nach `case 'BILLING_ISSUE':` und vor `default:` einfügen:

```typescript
case 'REFUND':
  if (isConsumable) await handleConsumableRefund(sb, userId, productId, event);
  if (isSub) await handleSubscriptionRefund(sb, userId, productId, event);
  break;
```

### 2.2 Neue Helper-Function: `handleConsumableRefund`

Analog zu `handleConsumablePurchase` (Z. 238-266):

```typescript
async function handleConsumableRefund(sb: AdminClient, userId: string, productId: string, event: RevenueCatEvent) {
  const amount = CONSUMABLE_PRODUCTS[productId];
  if (!amount) return;

  await ensureRow(sb, userId);

  // Read current balance to clamp refund (no negative wallet)
  const { data: row } = await sb.from('user_tokens').select('purchased_balance').eq('user_id', userId).single();
  const currentPurchased = row?.purchased_balance ?? 0;
  const clampedRefund = Math.min(amount, currentPurchased);

  if (clampedRefund <= 0) {
    console.warn(`[webhook] REFUND noop (purchased_balance=${currentPurchased}, refund=${amount}) → ${userId} (${productId})`);
    // Still log the transaction for audit trail
    await logTransaction(sb, userId, 'refund', 0, {
      product_id: productId,
      store: event.store,
      transaction_id: event.transaction_id,
      environment: event.environment,
      rc_event_type: event.type,
      requested_refund: amount,
      clamped_to: 0,
      reason: 'insufficient_balance',
    });
    return;
  }

  const metadata: TokenMetadata = {
    product_id: productId,
    store: event.store,
    transaction_id: event.transaction_id,
    environment: event.environment,
    rc_event_type: event.type,
    requested_refund: amount,
    clamped_to: clampedRefund,
  };

  const { error } = await sb.rpc('add_tokens_internal', {
    p_user_id: userId,
    p_amount: -clampedRefund,
    p_type: 'refund',
    p_metadata: metadata,
  });

  if (error) {
    console.error('[webhook] add_tokens_internal (refund) failed:', error);
    throw new Error(`Failed to refund ${clampedRefund} tokens for ${userId}`);
  }

  console.log(`[webhook] Refunded ${clampedRefund}/${amount} purchased tokens ← ${userId} (${productId})`);
}
```

**Begründung Clamp**: Wenn der User die Tokens schon verbraucht hat, gehen wir nicht in negative Salden. RC + Apple/Google haben das Geld zurückgegeben — operative Realität ist, der User hat die Tokens schon "konsumiert", können wir nicht zurückholen. Wir loggen die Diskrepanz für Audit-Trail.

### 2.3 Neue Helper-Function: `handleSubscriptionRefund`

```typescript
async function handleSubscriptionRefund(sb: AdminClient, userId: string, productId: string, event: RevenueCatEvent) {
  const sub = SUBSCRIPTION_PRODUCTS[productId];
  if (!sub) return;

  // For subscription refunds: revoke entitlement immediately and zero out subscription_balance.
  // Apple/Google have already withdrawn the money; user no longer has rights to the subscription.
  const updates: Database['public']['Tables']['user_tokens']['Update'] = sub.unlimited
    ? { has_unlimited_access: false, updated_at: new Date().toISOString() }
    : { subscription_balance: 0, updated_at: new Date().toISOString() };

  await sb.from('user_tokens').update(updates).eq('user_id', userId);

  await logTransaction(sb, userId, 'refund', sub.unlimited ? 0 : -sub.balance, {
    product_id: productId,
    store: event.store,
    transaction_id: event.transaction_id,
    environment: event.environment,
    rc_event_type: event.type,
    unlimited: sub.unlimited,
    revoked_balance: sub.balance,
  });

  console.log(`[webhook] Subscription REFUND → ${userId} (${productId}) — entitlement revoked`);
}
```

**Begründung**: Sub-Refund ist semantisch wie "EXPIRATION ohne Wartezeit" — Entitlement weg, Sub-Wallet auf 0. Purchased-Balance bleibt unangetastet (das sind separate Käufe).

### 2.4 Optional: `cancel_reason`-Berücksichtigung

RevenueCat-Events haben oft `cancel_reason` (e.g. `CUSTOMER_SUPPORT`, `BILLING_ERROR`, `DEVELOPER_INITIATED`, `UNKNOWN`). Codex kann optional in den Metadata-Block aufnehmen für späteres Reporting:

```typescript
metadata: { ..., cancel_reason: event.cancel_reason }
```

Nicht-Pflicht, aber nice-to-have für Refund-Pattern-Analyse.

---

## 3. Testing

Neue Tests in `supabase/functions/revenuecat-webhook/__tests__/refund.test.ts` (Verzeichnis ggf. neu anlegen):

1. **Consumable-Refund mit ausreichendem Balance**: User hat 500 purchased, REFUND für `messages_intensiv` (500) → balance = 0, transaction logged mit `clamped_to: 500`.
2. **Consumable-Refund mit teil-verbrauchtem Balance**: User hat noch 200 von 500, REFUND → balance = 0, transaction logged mit `clamped_to: 200, requested_refund: 500`.
3. **Consumable-Refund mit leerem Balance**: User hat 0, REFUND → balance bleibt 0, transaction logged mit `clamped_to: 0, reason: 'insufficient_balance'`.
4. **Subscription-Refund (capped)**: User hat `sub_basis` aktiv, REFUND → `subscription_balance = 0`.
5. **Subscription-Refund (unlimited)**: User hat `sub_premium`, REFUND → `has_unlimited_access = false`.
6. **REFUND mit unbekanntem Produkt**: skipped mit `reason: 'unknown_product'`.

Mock-Pattern wie in bestehenden Webhook-Tests (falls vorhanden) — sonst Codex etabliert das Pattern.

---

## 4. Acceptance Criteria

- [ ] `case 'REFUND':` im switch-Block
- [ ] `handleConsumableRefund` mit Clamp-Logik und Audit-Trail-Log
- [ ] `handleSubscriptionRefund` mit Entitlement-Revoke
- [ ] Alle 6 Test-Cases grün
- [ ] PR-Beschreibung dokumentiert die Clamp-Begründung (kein negativer Wallet-Saldo)
- [ ] CLAUDE.md "Bekannte Schulden": Eintrag `REFUND-Event nicht behandelt` entfernen

---

## 5. Out of Scope

- Reversal von bereits konsumierten Tokens (nicht möglich, semantisch falsch)
- Notification-an-User über Refund (RevenueCat oder Store schicken eigene Mails)
- Reporting-Dashboard für Refund-Rate (PostHog-Custom-Insight, separater Folge-Schritt)
- Refund-Fraud-Detection (zu früh, kommt erst bei skalierter Userbase)

---

## 6. Definition of Done

PR auf `main`, Tests grün, deployed via supabase-deploy.yml. Tim verifiziert manuell mit Sandbox-Refund (RevenueCat-Dashboard → Test-Refund triggern).
