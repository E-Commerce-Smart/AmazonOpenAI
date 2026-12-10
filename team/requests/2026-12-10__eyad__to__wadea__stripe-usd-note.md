# Change request (information, optional)

- **From:** `eyad`
- **To (owner of the file):** `wadea`
- **Files you need changed:** `src/app/features/shop/pages/payment/payment.page.ts` (a one-line hint, optional)
- **What and why:** Our Stripe test account answered `Invalid currency: jod`, so it cannot charge dinars. The server now charges a dinar price **in US dollars at the fixed rate 1 USD = 0.709 JOD** (42.5 JOD = 59.94 USD). The shop, the orders and the `payments` rows still use dinars; only Stripe's own payment page shows dollars.
- **Exact change wanted (optional):** the card hint on the payment page could say "You pay on Stripe's page, in US dollars (about 1.41 USD per dinar)." Nothing else changes for you: `StripeService.startCheckout` is used exactly as before.
- **Blocking?** No.
- **Status:** open
