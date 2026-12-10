# Change request — ready-to-paste code for the payment page (Stripe card form)

- **From:** `eyad`
- **To (owner of the file):** `wadea`
- **Files you need changed:** `src/app/features/shop/pages/payment/payment.page.ts` (and `payment.logic.ts` for the hint text). Same topic as `2026-12-10__eyad__to__wadea__stripe-wiring.md`; this file only adds the exact code.
- **What and why:** today the "Credit / debit card" option runs the mock and no card form appears. With this change, when Stripe is on, pressing **Pay** sends the customer to Stripe's own page, where the Visa form (card number, date, CVC) is shown; the payment then appears in the Stripe dashboard (test mode) and in our `payments` collection (written by the webhook). The card is typed on stripe.com, never on our page.
- **Exact change wanted** (in `PaymentPage`):
  ```ts
  import { StripeService } from '@core/stripe';
  // ...
  private readonly stripe = inject(StripeService);

  /** Cards go through Stripe when it is set up. Wallet and cash on delivery stay as they are. */
  readonly usesStripe = computed(() => this.method() === 'card' && this.stripe.isEnabled());

  async pay(): Promise<void> {
    const userId = this.auth.profile()?.id;
    if (!userId || this.isPaying() || this.problem() || this.orders().length === 0) return;

    if (this.usesStripe()) {
      await this.payWithStripe();
      return;
    }
    // ... the existing mock code, unchanged
  }

  private async payWithStripe(): Promise<void> {
    this.isPaying.set(true);
    this.payError.set(null);
    const orderIds = this.orders().map((order) => order.id).join(',');
    const result = await this.stripe.startCheckout({
      targets: this.orders().map((order) => ({ type: 'order', id: order.id })),
      successPath: `/shop/confirmation/${this.orders()[0].id}?order=${orderIds}`,
      cancelPath: `/shop/payment?order=${orderIds}`,
    });
    // On success the browser has already left for Stripe. We only get here when something went wrong.
    if (!result.ok) this.payError.set(result.error ?? PAY_ERROR);
    this.isPaying.set(false);
  }
  ```
  Template: when `usesStripe()` show *"You will enter your card on Stripe's secure page (test mode)."* instead of the demo sentence and the card option hint "Test payment: no card details are asked for."
- **Return page (`/shop/confirmation/:id`, yours):** Stripe adds `&session_id=cs_test_...` (read it with `readSessionId(location.search)` from `@core/stripe`). The order becomes "confirmed" only when the webhook arrives (usually 1–3 seconds). While it is still "pending", show "Waiting for the payment confirmation…" and reload the order every 2 seconds, at most about 10 times; then show "We are still confirming your payment, check My orders in a minute". Once it is "confirmed", reduce the stock and send the payment notification **exactly once**, using your optional `stockReducedAt` field (only when it is empty). The webhook does neither of the two, on purpose. If the customer pressed "back" on the Stripe page they land on `/shop/payment?order=...` with the orders still pending: nothing to clean up.
- **What the webhook guarantees** (all tested, `functions/src/stripe-webhook.spec.ts`): the same Stripe event twice, or two at once, makes ONE `payments` row (its `id` and `reference` are the Stripe session id) and ONE status-history entry; a late replay never changes an order that moved on (e.g. "shipped"); an order that was already paid by another payment (e.g. the mock) or is cancelled is never touched.
- **Needed before it works at all:** `stripeCheckoutApiUrl` in `environment.ts` (until then `isEnabled()` is false and the page behaves as today), Alaa's export line in `functions/src/index.ts`, the function deploy, and the two Stripe secrets. Test card: `4242 4242 4242 4242`.
- **Blocking?** no.
- **Status:** open
