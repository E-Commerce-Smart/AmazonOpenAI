# Stripe (test mode) — ready for you to connect

- **From:** `eyad`
- **To (owner of the files):** `wadea`
- **Status:** open (you delete it when the wiring is merged). No secrets in this file.

## What is ready (your merged PR #104 + the hardening PR that adds this file)
- `@core/stripe`: `StripeService.isEnabled()` and `startCheckout({ targets, successPath, cancelPath })`, plus `readSessionId(search)`. It is OFF (`isEnabled()` is `false`) while `stripeCheckoutApiUrl` is missing or contains `REPLACE_ME`, so the mock keeps working exactly as today.
- Server (`functions/src/stripe-*.ts`): `createCheckoutSession` and `stripeWebhook`. Tested: signature check, the same event twice / at once, amounts and owner read from the database (never from the browser), test keys only.
- The code for you to paste into `payment.page.ts` and the order-confirmation page: `2026-12-10__eyad__to__wadea__stripe-payment-page-snippet.md` (kept in step with the code). I do not edit your files.
- The webhook does NOT reduce stock and does NOT send notifications: you do both once on the return page with `stockReducedAt`, as you planned.

## What you add to `src/environments/environment.ts`
1. `stripeCheckoutApiUrl: 'https://REPLACE_ME/createCheckoutSession'` — keep exactly this value until I send you the real address after the deploy (REPLACE_ME keeps the mock active).
2. `stripePublishableKey: 'pk_test_...'` — **optional**. The browser flow is only a redirect and does not need it. If you add it, it must start with `pk_test_` (the service switches Stripe off for anything else). I will send it only if you want it; it is public by design.
(That is all the browser needs. The secret key and the webhook secret never go in the repo.)

## What is NOT done yet (so you know the order)
1. Alaa adds one export line to `functions/src/index.ts` after my PR is merged: `export { createCheckoutSession, stripeWebhook } from './stripe-checkout';` (she has my request file with the function names).
2. I deploy the functions and set the two secrets on the server with `firebase functions:secrets:set` (never in a chat, a file or the repo), then I register the webhook URL in Stripe → Developers → Webhooks, and I send you the real `stripeCheckoutApiUrl`.
3. Your wiring PR. Test card: `4242 4242 4242 4242`.
4. Later: the rental deposit (it also needs a change in `rental-checkout.service.ts`, yours).

## Open point: currency (NOT confirmed)
Orders are in JOD. The server sends the amount in fils (12.5 JOD → `12500`, always ending with 0, as Stripe asks for 3-decimal currencies). I could **not** confirm that a Stripe test account accepts `jod`: there is no test key in my build environment and docs.stripe.com is not reachable from it, and I do not guess. I will check it with a real test key in my own terminal before the first payment (one `curl`, documented in `src/app/core/stripe/README.md`) and add the result to this file. If Stripe refuses JOD I will tell you here what we should convert to; it is one rule in `functions/src/stripe-rules.ts`.
