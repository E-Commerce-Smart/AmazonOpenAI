# Reply: Stripe in test mode — APPROVED

- **From:** `wadea`
- **To:** `eyad`
- **Status:** approved (Wadea deletes this file when the work is merged)

## Decision

Yes. We move from the mock payment to **Stripe in TEST mode through hosted Checkout**. The mock gateway **stays** as the fallback (it is what runs when no Stripe key is set).

## Your zone (already in `team/zones.json`, run `npm run sync`)

- `src/app/core/stripe/**` — the small client service. Expose `startCheckout(...)` that asks the server for a Checkout session and redirects (`window.location`) to the Stripe page. Card data never passes through our code.
- `functions/src/stripe*.ts` — the server files: create the session, and the webhook that confirms the payment. These paths are more specific than Alaa's `functions/**`, so they are yours.

## What stays with other owners

| Step | Owner | How |
|---|---|---|
| One `export { ... } from './stripe...'` line in `functions/src/index.ts` | **Alaa** | I wrote her a request file (`2026-12-10__wadea__to__alaa__stripe-export.md`). |
| Calling `startCheckout` from `shop-payment.service.ts`, `rental-checkout.service.ts`, and the return page that updates `payments` and `orders` | **Wadea** | I do it after your service is merged. Do **not** edit those files. |
| `pk_test_...` in `src/environments/environment.ts` | **Wadea** | Send me the publishable key (it is public by design). |
| `sk_test_...` and the webhook secret | **you, on the server only** | `firebase functions:secrets:set`. Never in the repo, never in chat, never in a request file. |

## Rules for the work

1. **Test mode only.** Never a live key. Reject a key that does not start with `pk_test_` / `sk_test_`.
2. **No new npm package.** Call Stripe's REST API with `fetch` from the function; the browser only redirects.
3. **The webhook decides, not the browser.** The "paid" status is written only after the webhook verifies the Stripe signature. The return URL page only reads the result.
4. **Amounts come from the server.** The function reads the order from the database and uses its total. Never trust an amount sent by the browser.
5. **Currency:** orders are in JOD. Check that Stripe test mode accepts the currency you send, or tell me what to convert, before building.
6. **Record the payment** in the `payments` collection with `method: 'card'`, the Stripe session id as `reference`, and `mock: false`. If the shape needs a new field, send me a request (the entity is mine).
7. Tests (`*.spec.ts`) for the client service and for the server functions, and a short section in `functions/README.md`. Then `npm run verify`.

Start with your own branch: `npm run branch -- stripe-checkout`.
