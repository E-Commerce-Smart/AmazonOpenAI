# Change request

- **From:** `wadea`
- **To (owner of the file):** `alaa`
- **Files you need changed:** `functions/src/index.ts` (the only file of the Stripe work that is yours)
- **What and why:** Eyad builds the Stripe test-mode server files in `functions/src/stripe*.ts` (his zone now). A Cloud Function is only deployed when `index.ts` exports it, so please add one export line once Eyad's files are merged.
- **Exact change wanted:** after Eyad tells you his file names, add for example `export { createCheckoutSession, stripeWebhook } from './stripe-checkout';`
- **Also check:** `functions/package.json` needs no new package (Eyad uses `fetch`). The Stripe keys are server secrets set with `firebase functions:secrets:set`, like your SMTP secrets.
- **Blocking?** no — wait until Eyad's PR is merged.
- **Status:** open (Alaa deletes this file when done)
