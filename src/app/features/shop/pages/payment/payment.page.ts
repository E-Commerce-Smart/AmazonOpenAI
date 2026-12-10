// Page #32   |   Owner: Wadea   |   URL: /shop/payment?order=<id>[,<id>]
// Choose a method and pay. Cards go to Stripe's own page (TEST mode) when it is set up; otherwise, and for the other methods, the
// payment is a MOCK. There is no card number field on our page and no card is ever saved.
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

const LOAD_ERROR = 'We could not load your order. Please try again.';
const PAY_ERROR = 'We could not complete the payment. Please try again.';

@Component({
  selector: 'app-payment-page',
  imports: [DecimalPipe, RouterLink, DataStateComponent, PageHeaderComponent, StepperComponent],
  template: `
    <section class="page">
      <app-page-header title="Payment" subtitle="Choose how you want to pay." />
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

          <fieldset [disabled]="isPaying()">
            <legend>Payment method</legend>
            @for (option of methods; track option.value) {
              <label class="method">
                <input type="radio" name="method" [value]="option.value" [checked]="method() === option.value" (change)="method.set(option.value)" />
                <span><strong>{{ option.label }}</strong><br /><span class="small">{{ hintOf(option) }}</span></span>
              </label>
            }
          </fieldset>
          @if (usesStripe()) {
            <p class="small">You will enter your card on Stripe's secure page (test mode). No card number is asked for or saved here.</p>
          } @else {
            <p class="small">This is a demo shop. No real money moves and no card number is ever asked for or saved.</p>
          }

          @if (payError()) {
            <p class="problem" role="alert">{{ payError() }}</p>
          }
          @if (isPaying()) {
            <p role="status">Processing your payment…</p>
          }
          <button type="button" (click)="pay()" [disabled]="isPaying()">{{ buttonLabel() }}</button>
          <a routerLink="/shop/cart">Back to cart</a>
        }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 40rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    h2 { margin-block: var(--space-4) var(--space-2); color: var(--c-heading); font-size: 1.15rem; }
    .order { display: flex; justify-content: space-between; gap: var(--space-2); margin: 0; padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-bottom: 0; background: var(--c-surface); }
    .order:first-of-type { border-radius: var(--radius-lg) var(--radius-lg) 0 0; }
    .total { display: flex; justify-content: space-between; margin: 0 0 var(--space-3); padding: var(--space-3); border: 1px solid var(--c-border); border-radius: 0 0 var(--radius-lg) var(--radius-lg); background: var(--c-gold-soft); font-size: 1.15rem; }
    fieldset { border: 0; margin-block: var(--space-3); padding: 0; display: grid; gap: var(--space-2); }
    legend { padding: 0; margin-block-end: var(--space-2); font-family: var(--font-heading); font-weight: 700; color: var(--c-heading); }
    /* each payment method is a card; the chosen one gets the mauve border */
    .method { display: flex; gap: var(--space-3); align-items: flex-start; padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); cursor: pointer; transition: border-color var(--speed) var(--ease), box-shadow var(--speed) var(--ease); }
    .method:hover { border-color: var(--c-accent-tint); }
    .method:has(input:checked) { border-color: var(--c-accent); box-shadow: 0 0 0 3px var(--c-accent-soft); }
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
  readonly method = signal<PaymentMethod>('card');
  readonly isLoading = signal(true);
  readonly isPaying = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly payError = signal<string | null>(null);
  readonly problem = signal<string | null>(null);

  /** Cards go through Stripe when it is set up. Wallet and cash on delivery stay as they are. */
  readonly usesStripe = computed(() => this.method() === 'card' && this.stripe.isEnabled());
  readonly total = computed(() => totalToPay(this.orders()));
  readonly currency = computed(() => currencyOf(this.orders()));
  readonly buttonLabel = computed(() => {
    if (this.isPaying()) return 'Paying…';
    const prefix = this.payError() ? 'Try again: ' : '';
    return this.method() === 'cash-on-delivery' ? `${prefix}Place order` : `${prefix}Pay ${this.total().toFixed(3)} ${this.currency()}`;
  });

  // Demo switch: opening the page with `?fail=1` makes the FIRST payment fail, to see the "try again" path.
  private forceNextFailure = this.route.snapshot.queryParamMap.get('fail') === '1';

  constructor() {
    void this.load();
  }

  /** The card hint changes when Stripe is on, because then the card is typed on Stripe's page. */
  protected hintOf(option: { value: PaymentMethod; hint: string }): string {
    return option.value === 'card' && this.stripe.isEnabled() ? "Test mode: you type the card on Stripe's own page." : option.hint;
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
      const result = await this.paymentService.pay({ orders: this.orders(), userId, method: this.method(), forceFail });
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
