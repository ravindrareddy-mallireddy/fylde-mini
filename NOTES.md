# Next steps (known, not yet fixed)

## Webhook verification

**Problem:** the secret is a constant in the source, so anyone who reads it can
mark an order as paid. The amount paid is never checked.

**Fix:**
- Verify an HMAC signature of the raw request body, using the provider's scheme,
  with the secret from an environment variable. Refuse to start if it is unset.
- Compare with `crypto.timingSafeEqual`, and reject old timestamps.
- Check the paid amount and currency against `order.total` before marking it paid.

## Payment ids

**Problem:** one `paymentId` can mark several orders paid.

**Fix:**
- Unique constraint on `orders.payment_id`, plus a table of processed event ids.
- Mark paid with one conditional update (`WHERE status = 'pending'`) in the same
  transaction as the referral credit, with a unique key on the referred customer.
- Record and alert on a different payment for an already paid or cancelled order,
  because it may need a refund. These are currently acknowledged and ignored.

## Also worth raising
- Login is a mock: the server trusts `x-user-id`. It needs a signed session or token.
- Hold money as whole pence, not floating-point pounds.
- Confirm with the business: whether the lock price covers one pen or any
  quantity, how VAT applies to delivery, and the maximum quantity.
