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
4. Test card: `4242 4242 4242 4242`, any future date, any CVC. The Stripe page shows the price in US dollars (see Currency).

## Test on your own computer (no Firebase Functions, no Blaze plan, no webhook)
For trying the card flow with the fake card only. A small server on your computer does the job of the two cloud functions: it opens the Stripe page and, instead of a webhook, **asks Stripe every 3 seconds** until the page is paid, then writes the payment once (same safety rules as the webhook: amount and currency checked against the database, one payment per Stripe session, TEST mode only).

1. Put your Stripe TEST key in the git-ignored `.env` file of the project (never in chat, never in the repo): `STRIPE_SECRET_KEY=sk_test_...`
2. Build and start the server (leave this terminal open):
```bash
npm --prefix functions run build
node --env-file=.env functions/lib/stripe-local-server.js
```
3. Start the website in another terminal (`npm start`) and open it on `http://localhost:4200`.
4. Log in, put something in the cart, choose card, pay on the Stripe page with `4242 4242 4242 4242` (any future date, any CVC).
5. Stay logged in and keep the server running until the confirmation page shows the order as confirmed (a few seconds after paying).

Good to know:
- The website finds the server by itself (`http://127.0.0.1:4242/health`), **only** when it is opened from `localhost` / `127.0.0.1` and `stripeCheckoutApiUrl` is not set. A deployed site never does this.
- The server listens only on `127.0.0.1`, accepts only `sk_test_` keys and only calls from `localhost`.
- It writes to the database with **your login token** (the same rights the website has), so it needs you logged in. It watches a payment for up to 20 minutes.
- It reads the Firebase web settings from `src/environments/environment.ts` (they are public). `FIREBASE_API_KEY`, `FIREBASE_DATABASE_URL` and `APP_BASE_URL` (default `http://localhost:4200`) can override them in `.env`.
- It is for developing. For the real deployed site use the cloud functions above.

## Safety rules (all tested)
- TEST keys only (`sk_test_`); a live key makes the function refuse to work.
- Only the logged-in owner can pay his own unpaid orders/rentals; "not found" and "not yours" answer the same.
- The amount comes from the database; the webhook checks again that Stripe took exactly that amount and currency.
- "Paid" is written only after the webhook signature is verified (HMAC-SHA256, 5 minutes tolerance). The same event twice (or two at once) makes one payment (its id is the Stripe session id) and one history entry; a replay never changes an order that moved on, and an order already paid by another payment (e.g. the mock) or cancelled is never touched.
- The browser only follows an address on `https://checkout.stripe.com`. Return paths must stay inside our site.
- No new npm package: the server calls Stripe's REST API with `fetch`.

## Currency (confirmed: the test account cannot charge JOD)
Stripe answered `Invalid currency: jod` for our test account (it can only charge currencies it has a bank account for). The dinar is tied to the US dollar, so a dinar price is **charged in US dollars at the fixed rate 1 USD = 0.709 JOD**: 42.5 JOD becomes 59.94 USD (`5994` cents). The shop and our database keep showing and storing dinars; only the Stripe page shows dollars. The `payments` row still records the amount in JOD. Orders in USD, EUR, SAR or AED are charged as they are.

- The rule is one function, `toStripeCharge` in `functions/src/stripe-rules.ts` (the rate is `JOD_PER_USD`). The webhook uses the same function, so the amount Stripe took is checked in dollars.
- To change the rate or the currency, change only that file and its tests.
- A real shop would use a live exchange rate or add a JOD bank account in the Stripe dashboard; the fixed rate is fine for test mode.

## Files
`stripe.logic.ts` (rules) · `stripe.service.ts` (the service) · server: `functions/src/stripe-*.ts`
(`rules`, `signature`, `api`, `targets`, `session`, `webhook`, `checkout` = the two functions) with their `*.spec.ts`.
