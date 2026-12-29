# Next steps (known, not yet fixed)

## Webhook verification

**Problem:** the secret is a constant in the source, so anyone who reads it can
mark an order as paid. The amount paid is never checked.

**Fix:**
- Verify an HMAC signature of the raw request body, using the provider's scheme,
  with the secret from an environment variable. Refuse to start if it is unset.
- Compare with `crypto.timingSafeEqual`, and reject old timestamps.
- Check the paid amount and currency against `order.total` before marking it paid.

## Price lock: one pen or many? (needs a decision)

**Problem:** the rule says "their next single pen", but until a newer dispatch
the lock price applies to any quantity, both strengths, and any number of new
orders. Read literally, this breaks the rule.

**Fix, once confirmed:** lock price on one unit only, and treat a paid or
dispatched order that used it as using it up. Decide what unpaid and cancelled
orders do.

## Payment records

**Problem:** reuse of a `paymentId` is refused, but only by a check in memory.
Failed payments, second payments and payments for cancelled orders are not recorded.

**Fix:**
- Unique constraint on `orders.payment_id`, plus a table of processed event ids.
- Mark paid with one conditional update (`WHERE status = 'pending'`) in the same
  transaction as the referral credit, with a unique key on the referred customer.
- Record failed payments, and alert on a different payment for an already paid or cancelled order,
  because it may need a refund. These are currently acknowledged and ignored.

## Login (the biggest privacy gap)

The server trusts `x-user-id`, so anyone can act as another customer. This is the
mock supplied with the task. It needs a signed session or token before real use.

## Hardening
- Hold money as whole pence. Floating point rounds some VAT half-pennies down;
  no current product price triggers it.
- `server.ts` listens on all network interfaces. Bind to `127.0.0.1` for local use.
- Limit the request body size, and rate-limit ordering.

## Not wired up in this code
Nothing marks an order dispatched or calls `nextDispatchDate`, so the price lock
cannot be triggered through the API alone.

## To confirm with the business
- Whether a 2.5mg dispatch should lock the 5mg price (it does today).
- How VAT applies to delivery.
- The maximum quantity (100 is an assumption).
