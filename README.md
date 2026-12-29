# fylde-mini

A small clinic ordering API (Hono, TypeScript, in-memory data), with fixes and an
implementation of `nextDispatchDate`.

## Install and test

Tested with Node 24.

```sh
npm ci --ignore-scripts
npm test
npm run check-types
```

## What was fixed

- Customers could view other customers' orders.
- A repeated "paid" webhook moved dispatched or cancelled orders back to paid,
  and paid referral credit again.
- Referral credit was paid on every order, not only the first.
- One payment id could pay for several orders.
- The delivery fee was joined onto the total as text.
- VAT was added on top of VAT-inclusive prices.
- The price lock used the oldest pen dispatch, and lasted almost 26 days.
- Order quantities were not validated, and repeated lines could bypass the limit.
- Order responses are now marked `Cache-Control: no-store`.

`nextDispatchDate` is implemented using Europe/London time, and rejects badly
formatted closure dates.

## Biggest open risks

1. **Webhook secret.** It is a constant in the source, so anyone who reads it can
   mark an order as paid.
2. **Payment amount is not checked.** An order is marked paid whatever was paid.
3. **Login is a mock.** The server trusts `x-user-id`, so anyone can act as
   another customer and see their orders.
4. **Price lock quantity.** Several orders, or a larger quantity, all get the lock
   price. This needs a decision.

Fixes for these, and smaller items, are in [NOTES.md](NOTES.md).

## AI tools used

**Tool and model:** Claude Code with Claude Sonnet 5.6.

**What Claude did:** reviewed the code, wrote the fixes and tests, implemented
`nextDispatchDate`, and drafted `NOTES.md` and this README.

**Audit:** two read-only subagents audited the fixed code, one for business rules
and correctness and one for security and data handling. Claude re-ran their main
reproductions and fixed some of the findings.

**What I did myself:** I set the priorities and fix order, asked for the two-agent
audit, and decided to leave the lock price as an open question.
