# Change request

- **From:** `eyad`
- **To (owner of the file):** `alaa`
- **Files you need changed:** `functions/src/index.ts` (one line; Wadea's request `2026-12-10__wadea__to__alaa__stripe-export.md` is the same ask)
- **What and why:** my Stripe test-mode server files are ready (`functions/src/stripe-*.ts`). A function is only deployed when `index.ts` exports it. The file initialises the Admin SDK by itself if needed, so the position of the line does not matter.
- **Exact change wanted:** add this line at the end of `functions/src/index.ts`:
  ```ts
  export { createCheckoutSession, stripeWebhook } from './stripe-checkout';
  ```
  No new package, no change to `functions/package.json`. I only read `rate-limit.ts` (your `RateLimiter`), I do not change it. Secrets (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) are set by me with `firebase functions:secrets:set`; the deploy will also ask for the parameter `APP_BASE_URL`.
- **Blocking?** no for you; the Stripe functions are not deployed until this line is merged. My PR is merged in `dev` (PR #104), so the file `functions/src/stripe-checkout.ts` exists and you can add the line now. Names to export: `createCheckoutSession` and `stripeWebhook`.
- **Status:** open
