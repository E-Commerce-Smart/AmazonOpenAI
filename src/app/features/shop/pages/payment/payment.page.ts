// Page #32   |   Owner: Wadea   |   URL: /shop/payment?order=<id>[,<id>]
// Pay the order by card. The card goes to Stripe's own page (TEST mode) when it is set up; without Stripe (local development)
// the payment is a MOCK. There is no card number field on our page and no card is ever saved.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { EmailService } from '@core/email/email.service';
import { StripeService } from '@core/stripe';
import type { Order } from '@data/models/order.model';
import { DataStateComponent, PageHeaderComponent, StepperComponent } from '@shared/ui';
import { SHOP_STEPS } from '../../shop-steps';
import { PaymentFailedError } from '../../services/mock-payment-gateway';
import {
  PAYMENT_METHODS,
  currencyOf,
  parseOrderIds,
  paymentProblem,
  totalToPay,
  type PaymentMethod,
} from '../../services/payment.logic';
import { ShopPaymentService } from '../../services/shop-payment.service';

// Stripe cannot charge dinars, so the server charges dollars at the fixed rate 1 USD = 0.709 JOD (about 1.41 USD per dinar).
const STRIPE_DOLLAR_HINT = "Test mode: you pay on Stripe's own page, in US dollars (about 1.41 USD per dinar).";
const LOAD_ERROR = 'We could not load your order. Please try again.';
const PAY_ERROR = 'We could not complete the payment. Please try again.';

@Component({
  selector: 'app-payment-page',
  imports: [DecimalPipe, RouterLink, DataStateComponent, PageHeaderComponent, StepperComponent],
  template: `
    <section class="page">
      <app-page-header hero title="Payment" subtitle="Pay your order by card." />
      <app-stepper [steps]="steps" [current]="3" />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="orders().length === 0"
        emptyTitle="No order to pay"
        emptyMessage="Start from your cart to create an order."
        (retry)="load()"
      >
        @if (problem()) {
          <p class="problem" role="alert">{{ problem() }}</p>
          <a routerLink="/shop/orders">Go to My orders</a>
        } @else {
          <h2>Your order</h2>
          @for (order of orders(); track order.id) {
            <p class="order">
              <span>{{ order.orderNo }} · {{ order.items.length }} item(s)</span>
              <strong>{{ order.totals.total | number: '1.2-3' }} {{ currency() }}</strong>
            </p>
          }
          <p class="total">Total to pay: <strong>{{ total() | number: '1.2-3' }} {{ currency() }}</strong></p>

          <div class="method" role="group" aria-label="Payment method">
            <svg class="lock" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 0 1 6 0v3H9Z" /></svg>
            @for (option of methods; track option.value) {
              <span><strong>{{ option.label }}</strong><br /><span class="small">{{ hintOf(option) }}</span></span>
            }
          </div>
          @if (usesStripe()) {
            <p class="secure small">Secure payment by Stripe (test mode). You enter your card on Stripe's page; no card number is asked for or saved here.</p>
          } @else {
            <p class="small">This is a demo shop. No real money moves and no card number is ever asked for or saved.</p>
          }

          @if (payError()) {
            <p class="problem" role="alert">{{ payError() }}</p>
          }
          @if (isPaying()) {
            <p role="status">Processing your payment…</p>
          }
          <button type="button" class="pay" (click)="pay()" [disabled]="isPaying()">{{ buttonLabel() }}</button>
          <a class="back" routerLink="/shop/cart">Back to cart</a>
        }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 40rem; margin: var(--space-4) auto; padding-inline: var(--gutter); }
    h2 { margin-block: var(--space-4) var(--space-2); color: var(--c-heading); font-family: var(--font-heading); font-size: 1.25rem; font-weight: 400; }
    .order { display: flex; justify-content: space-between; gap: var(--space-2); margin: 0; padding: var(--space-2) var(--space-3); border: 1px solid var(--c-card-border); border-bottom: 0; background: var(--c-surface); }
    .order:first-of-type { border-radius: calc(var(--radius) * 1.5) calc(var(--radius) * 1.5) 0 0; }
    .total { display: flex; justify-content: space-between; margin: 0 0 var(--space-3); padding: var(--space-3); border: 1px solid var(--c-card-border); border-radius: 0 0 calc(var(--radius) * 1.5) calc(var(--radius) * 1.5); background: var(--c-neutral-bg); color: var(--c-heading); font-size: 1.15rem; font-weight: 700; }
    .method { display: flex; gap: var(--space-3); align-items: center; margin-block: var(--space-3); padding: var(--space-3); border: 1.5px solid var(--c-accent); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    .lock { flex: none; color: var(--c-accent); }
    .secure { margin: 0 0 var(--space-3); }
    .pay { display: block; box-sizing: border-box; inline-size: 100%; padding: 0.95rem var(--space-3); border: 0; border-radius: var(--radius); background: var(--c-accent); color: var(--c-on-accent); font-size: 1.05rem; font-weight: 700; cursor: pointer; }
    .pay:disabled { opacity: 0.6; cursor: wait; }
    .back { display: block; margin-block-start: var(--space-3); text-align: center; color: var(--c-muted); }
    .small { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
  `,
})
export class PaymentPage {
  protected readonly steps = SHOP_STEPS;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly email = inject(EmailService);
  private readonly paymentService = inject(ShopPaymentService);
  private readonly stripe = inject(StripeService);

  readonly methods = PAYMENT_METHODS;

  readonly orders = signal<Order[]>([]);
  // Card is the only method of the shop.
  private readonly method: PaymentMethod = 'card';
  readonly isLoading = signal(true);
  readonly isPaying = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly payError = signal<string | null>(null);
  readonly problem = signal<string | null>(null);

  /** Card is the only method. It goes through Stripe when it is set up; without Stripe the demo payment runs. */
  readonly usesStripe = computed(() => this.stripe.isEnabled());
  readonly total = computed(() => totalToPay(this.orders()));
  readonly currency = computed(() => currencyOf(this.orders()));
  readonly buttonLabel = computed(() => {
    if (this.isPaying()) return 'Paying…';
    const prefix = this.payError() ? 'Try again: ' : '';
    return `${prefix}Pay ${this.total().toFixed(3)} ${this.currency()}`;
  });

  // Demo switch: opening the page with `?fail=1` makes the FIRST payment fail, to see the "try again" path.
  private forceNextFailure = this.route.snapshot.queryParamMap.get('fail') === '1';

  constructor() {
    void this.load();
  }

  /** The card hint changes when Stripe is on, because then the card is typed on Stripe's page (and dinars are charged in dollars). */
  protected hintOf(option: { value: PaymentMethod; hint: string }): string {
    if (!this.stripe.isEnabled()) return option.hint;
    if (this.currency() === 'JOD') return STRIPE_DOLLAR_HINT;
    return "Test mode: you type the card on Stripe's own page.";
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    this.problem.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id ?? '';
      const orderIds = parseOrderIds(this.route.snapshot.queryParamMap.get('order'));
      const orders = orderIds.length === 0 ? [] : await this.paymentService.loadOrders(orderIds);
      this.orders.set(orders);
      this.problem.set(orders.length === 0 ? null : paymentProblem(orders, userId));
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  async pay(): Promise<void> {
    const userId = this.auth.profile()?.id;
    if (!userId || this.isPaying() || this.problem() || this.orders().length === 0) return;

    if (this.usesStripe()) {
      await this.payWithStripe();
      return;
    }

    this.isPaying.set(true);
    this.payError.set(null);
    const forceFail = this.forceNextFailure;
    this.forceNextFailure = false; // a retry can succeed
    try {
      const result = await this.paymentService.pay({ orders: this.orders(), userId, method: this.method, forceFail });
      this.sendEmails(result.orders);
      const orderIds = result.orders.map((order) => order.id).join(',');
      await this.router.navigate(['/shop/confirmation', result.orders[0].id], { queryParams: { order: orderIds } });
    } catch (error) {
      this.payError.set(error instanceof PaymentFailedError ? error.message : PAY_ERROR);
    } finally {
      this.isPaying.set(false);
    }
  }

  /** Sends the customer to Stripe's page. The orders stay pending until Stripe's webhook confirms them. */
  private async payWithStripe(): Promise<void> {
    this.isPaying.set(true);
    this.payError.set(null);
    const orderIds = this.orders().map((order) => order.id).join(',');
    const result = await this.stripe.startCheckout({
      targets: this.orders().map((order) => ({ type: 'order', id: order.id })),
      successPath: `/shop/confirmation/${this.orders()[0].id}?order=${orderIds}`,
      cancelPath: `/shop/payment?order=${orderIds}`,
    });
    // When it works the browser has already left for Stripe. We only get here when something went wrong.
    if (!result.ok) this.payError.set(result.error ?? PAY_ERROR);
    this.isPaying.set(false);
  }

  /** The emails never block the page: if one fails we only log it. */
  private sendEmails(paidOrders: Order[]): void {
    for (const order of paidOrders) {
      const to = order.contactEmail ?? this.auth.profile()?.email;
      if (!to) continue;
      this.email
        .send({ to, template: 'order-confirmation', data: { orderNo: order.orderNo, total: order.totals.total } })
        .catch(() => console.warn('The order email could not be sent.'));
    }
  }
}
