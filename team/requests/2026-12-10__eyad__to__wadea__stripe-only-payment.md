# Change request

- **From:** `eyad`
- **To (owner of the file):** `wadea`
- **Files you need changed:**
  - `src/app/features/shop/services/payment.logic.ts` (the `PAYMENT_METHODS` list and the `PaymentMethod` type)
  - `src/app/features/shop/pages/payment/payment.page.ts` (the method choice and the button label)
  - `src/app/features/shop/pages/payment/payment.page.spec.ts` and `src/app/features/shop/services/payment.logic.spec.ts` (the tests that name `wallet` and `cash-on-delivery`)
  - `src/app/features/shop/services/order-confirmation.logic.ts` (the cash-on-delivery text, only if the method is removed from the type)
  - the rental payment code that writes `method: 'wallet'` (`src/app/features/rentals/services/rental-checkout.service.ts`)
- **What and why:** The team wants the card (Visa) paid through Stripe to be the ONLY payment method of the site. Today the payment page also offers "Wallet" and "Cash on delivery". Stripe is already wired (your PR `pay by card with Stripe`), so only the other two options have to go.
- **Exact change wanted:**
  1. In `payment.logic.ts` keep only the card option:
     ```ts
     export const PAYMENT_METHODS: PaymentMethodOption[] = [
       { value: 'card', label: 'Visa / credit card', hint: "You type the card on Stripe's own page (test mode)." },
     ];
     ```
     and make the page start with `method = 'card'` (it already does). Remove `wallet` and `cash-on-delivery` from the list. Keep them in the `Payment` model type, so old payments still show.
  2. In `payment.page.ts` the method choice can be a single, already selected card, or be hidden. The button always says `Pay <total> <currency>` (no "Place order").
  3. Decide what happens when Stripe is not set up (`stripe.isEnabled()` is false): keep the mock card as the fallback for local development, as it is today. In production only Stripe is used.
  4. Update the two spec files so they no longer expect `['card', 'wallet', 'cash-on-delivery']`.
  5. Rentals: if the rental checkout also pays with the mock `'wallet'`, send it through `StripeService.startCheckout` the same way (see `src/app/core/stripe/README.md`).
- **Blocking?** No. Eyad is not touching these files. Meanwhile Eyad keeps `src/app/core/stripe/**` and `functions/src/stripe*.ts` ready (nothing else is needed from that side).
- **Status:** open
