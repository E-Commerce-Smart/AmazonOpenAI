# core/stripe — card payment with Stripe (TEST mode only)

Owner: Eyad. Approved by Wadea (`team/requests/2026-12-10__wadea__to__eyad__stripe-test-mode.md`).
The **mock payment stays** as the fallback: it runs whenever Stripe is not set up.

## The idea in 5 lines
1. The page calls `StripeService.startCheckout({ targets, successPath, cancelPath })`.
2. The service asks OUR server function `createCheckoutSession` for a Stripe-hosted Checkout page and the browser goes there.
3. The customer types the card on **stripe.com**. A card number never touches our code.
4. Stripe calls OUR server function `stripeWebhook`. Only after it checks Stripe's signature, the server writes the `payments` row (`method: 'card'`, `mock: false`, `reference` = the Stripe session id) and marks the orders **confirmed** (rentals: gets its `paymentId`).
5. The customer comes back to `successPath?session_id=cs_test_...`. That page only **reads** the result (the order is "confirmed" only once the webhook has arrived, so show "waiting for the bank..." for a few seconds, then reload the order).

## Use it (for Wadea's payment pages)
```ts
private readonly stripe = inject(StripeService);

if (this.stripe.isEnabled()) {
  const result = await this.stripe.startCheckout({
    targets: orders.map((order) => ({ type: 'order', id: order.id })),   // or { type: 'rental', id } (pays the deposit)
    successPath: '/shop/confirmation',
    cancelPath: '/shop/payment',
  });
  if (!result.ok) this.errorMessage.set(result.error);   // on success the browser has already left for Stripe
} else {
  // the mock payment, as today
}
```
- All targets of one call must have the same currency. At most 10.
- The amount is NEVER sent: the server reads it from the database (order = `totals.total`, rental = `depositAmount`).
- `readSessionId(location.search)` gives the `session_id` on the return page.
- The mock payment must not also create a payment for the same orders when Stripe is used.
- Stock reduction and notifications are NOT done by the webhook (Wadea does them once, on the return page, with `stockReducedAt`).

## Turn it on (one time)
**Environment (`src/environments/environment.ts`, Wadea):** add
`stripeCheckoutApiUrl: 'https://<region>-<project>.cloudfunctions.net/createCheckoutSession'`
(optional: `stripePublishableKey: 'pk_test_...'`; it is only checked to be a TEST key, the redirect flow does not need it).
Until `stripeCheckoutApiUrl` is a real address, `isEnabled()` is `false` and nothing changes.

**Server (Eyad runs it; the CLI asks for each value, never put a key in a chat, a file or the repo):**
```bash
firebase functions:secrets:set STRIPE_SECRET_KEY        # sk_test_...  (a live key is refused by the code)
firebase functions:secrets:set STRIPE_WEBHOOK_SECRET    # whsec_...  (shown after step 3)
```
1. Alaa adds to `functions/src/index.ts`: `export { createCheckoutSession, stripeWebhook } from './stripe-checkout';`
2. Deploy: `npm --prefix functions run deploy` (it asks for the parameter `APP_BASE_URL`, e.g. `https://<project>.web.app`, or `http://localhost:4200` for local tests).
3. In the Stripe dashboard (test mode) → Developers → Webhooks → add the URL of `stripeWebhook`, events `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
4. Test card: `4242 4242 4242 4242`, any future date, any CVC.

## Safety rules (all tested)
- TEST keys only (`sk_test_`); a live key makes the function refuse to work.
- Only the logged-in owner can pay his own unpaid orders/rentals; "not found" and "not yours" answer the same.
- The amount comes from the database; the webhook checks again that Stripe took exactly that amount and currency.
- "Paid" is written only after the webhook signature is verified (HMAC-SHA256, 5 minutes tolerance). The same event twice (or two at once) makes one payment (its id is the Stripe session id) and one history entry; a replay never changes an order that moved on, and an order already paid by another payment (e.g. the mock) or cancelled is never touched.
- The browser only follows an address on `https://checkout.stripe.com`. Return paths must stay inside our site.
- No new npm package: the server calls Stripe's REST API with `fetch`.

## Currency (open point — NOT yet confirmed)
Orders are in JOD (a 3-decimal currency: Stripe wants the amount in fils, ending with 0, e.g. 12.5 JOD = `12500`). The code does this conversion (`toStripeAmount`). **It has not been confirmed against a real Stripe test account** that `jod` is accepted (nobody has a test key in the build environment, and the Stripe docs are not reachable from it).

Check it in one minute, in YOUR OWN terminal, with your own test key (never paste the key anywhere else):
```bash
export STRIPE_SECRET_KEY=sk_test_...      # your test key, typed only in your own shell
curl -s https://api.stripe.com/v1/checkout/sessions -u "$STRIPE_SECRET_KEY:" \
  -d mode=payment -d success_url=https://example.com/ok \
  -d "line_items[0][quantity]=1" -d "line_items[0][price_data][currency]=jod" \
  -d "line_items[0][price_data][unit_amount]=12500" -d "line_items[0][price_data][product_data][name]=test"
```
A JSON with `"url": "https://checkout.stripe.com/..."` = JOD works. An `error` mentioning the currency = it does not: then Wadea decides which currency to charge (the conversion is one rule in `functions/src/stripe-rules.ts`). If Stripe refuses JOD, the function answers "The payment page could not be opened." and the server log shows Stripe's status code.

## Files
`stripe.logic.ts` (rules) · `stripe.service.ts` (the service) · server: `functions/src/stripe-*.ts`
(`rules`, `signature`, `api`, `targets`, `session`, `webhook`, `checkout` = the two functions) with their `*.spec.ts`.
