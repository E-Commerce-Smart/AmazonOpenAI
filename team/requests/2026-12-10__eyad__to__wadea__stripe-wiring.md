# Change request

- **From:** `eyad`
- **To (owner of the file):** `wadea`
- **Files you need changed:** `src/environments/environment.ts`, `src/app/features/shop/services/shop-payment.service.ts`, `src/app/features/rentals/services/rental-checkout.service.ts`, the return page, and `functions/README.md` (Alaa's file, see point 5)
- **What and why:** the Stripe client service (`@core/stripe`) and the server functions are ready in branch `eyad/stripe-checkout`. Full guide: `src/app/core/stripe/README.md`.
- **Exact change wanted:**
  1. `environment.ts`: add `stripeCheckoutApiUrl: 'https://REPLACE_ME/createCheckoutSession'` (real address after the deploy; I will send it). It is the on/off switch: `StripeService.isEnabled()` is `false` while it contains `REPLACE_ME`, so the mock keeps working. The publishable key is **not needed** (hosted Checkout is only a redirect); `stripePublishableKey` is optional and is only checked to start with `pk_test_`.
  2. Payment pages: `if (stripe.isEnabled()) { const r = await stripe.startCheckout({ targets: [{ type: 'order', id }], successPath: '/shop/confirmation', cancelPath: '/shop/payment' }); if (!r.ok) show(r.error); } else { /* mock as today */ }`. Rentals: `{ type: 'rental', id }` (it pays the **deposit**, like the mock does; create the rental first, then pay).
  3. Do not also create a mock `payments` row for the same orders when Stripe is used: the webhook writes the real one (`method: 'card'`, `mock: false`, `reference` = Stripe session id, `id` = same session id) and sets `status: 'confirmed'` + `paymentId` on the orders (rentals only get `paymentId`).
  4. Return page: read `session_id` with `readSessionId(location.search)`, then only **read** the order. It is "confirmed" once the webhook arrived (a few seconds): poll the order a few times. The webhook does **not** reduce stock and does **not** send notifications: please do both there (or tell me to add them).
  5. `functions/README.md` is Alaa's; I put the Stripe docs in `src/app/core/stripe/README.md`. Ask Alaa for a one-line link if you want it there.
- **Open point — currency:** orders are in JOD. The code sends the amount in fils (12.5 JOD → `12500`, always ending with 0, as Stripe asks for 3-decimal currencies). I could not confirm from here that a Stripe test account accepts `jod` (docs.stripe.com is blocked in my environment). We find out with the first test payment: if Stripe refuses it, tell me which currency to charge (the conversion would be a new rule in `functions/src/stripe-rules.ts`).
- **Also needed before a real test:** a Stripe account in test mode and its keys. I set them as server secrets only. The webhook URL (after the deploy) must be added in Stripe → Developers → Webhooks.
- **Blocking?** no — I stay inside `core/stripe` and `functions/src/stripe*.ts`.
- **Status:** superseded by `2026-12-10__eyad__to__wadea__stripe-ready.md` and `2026-12-10__eyad__to__wadea__stripe-payment-page-snippet.md` (the newer files are the ones to follow; Wadea may delete this one)
