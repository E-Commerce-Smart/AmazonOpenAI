// Page #33   |   Owner: Wadea   |   URL: /shop/confirmation/:id[?order=id1,id2]
// Success page after the payment: order number, items, total, delivery and what happens next. Owner only.
import { DecimalPipe } from '@angular/common';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { readSessionId } from '@core/stripe';
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { DataStateComponent, StatusBadgeComponent, StepperComponent } from '@shared/ui';
import { SHOP_STEPS } from '../../shop-steps';
import {
  STRIPE_MAX_POLLS,
  STRIPE_POLL_INTERVAL_MS,
  isWaitingForStripe,
  nextSteps,
  orderIdsOf,
  ownOrders,
  paymentNote,
} from '../../services/order-confirmation.logic';
import { ShopPaymentService } from '../../services/shop-payment.service';

const LOAD_ERROR = 'We could not load your order. Please try again.';

@Component({
  selector: 'app-order-confirmation-page',
  imports: [DecimalPipe, RouterLink, DataStateComponent, StatusBadgeComponent, StepperComponent],
  template: `
    <section class="page">
      <app-stepper [steps]="progressSteps" [current]="5" />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="orders().length === 0"
        emptyTitle="Order not found"
        emptyMessage="We could not find this order in your account."
        (retry)="load()"
      >
        <!-- the success header: a mauve circle with a gold check, the title and the order number(s) as a gold pill -->
        <header class="hero" [class.is-pending]="isWaitingForPayment()">
          @if (isWaitingForPayment()) {
            <span class="spinner" aria-hidden="true"></span>
          } @else {
            <svg class="check" viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7" /></svg>
          }
          <h1>{{ isWaitingForPayment() ? 'Thank you for your order!' : 'Thank you, your order is confirmed' }}</h1>
          <p class="sub">We sent the details to the seller.</p>
          <p class="numbers">
            @for (order of orders(); track order.id) { <span class="pill">{{ order.orderNo }}</span> }
          </p>
        </header>

        @if (isWaitingForPayment()) {
          <p class="pending-card" role="status"><span class="spinner small-spinner" aria-hidden="true"></span> Waiting for the payment confirmation…</p>
        } @else if (hasPaymentTimedOut()) {
          <p class="pending-card" role="status">The payment confirmation is taking longer than usual. Check My orders in a minute: if it was paid, the order turns to confirmed.</p>
        }
        @if (paymentMessage()) { <p class="note">{{ paymentMessage() }}</p> }

        @for (order of orders(); track order.id) {
          <article class="order">
            <h2>{{ order.orderNo }} <app-status-badge [status]="order.status" /></h2>
            <ul class="items">
              @for (item of order.items; track item.productId) {
                <li>
                  @if (item.imageUrl) { <img [src]="item.imageUrl" alt="" width="48" height="48" /> }
                  <span>{{ item.quantity }} × {{ item.name }}</span>
                  <strong>{{ item.lineTotal | number: '1.2-3' }} {{ order.totals.currency }}</strong>
                </li>
              }
            </ul>
            <dl class="totals">
              <dt>Subtotal</dt><dd>{{ order.totals.subtotal | number: '1.2-3' }} {{ order.totals.currency }}</dd>
              <dt>Delivery</dt><dd>{{ order.totals.deliveryFee | number: '1.2-3' }} {{ order.totals.currency }}</dd>
              <dt class="grand">Total</dt><dd class="grand">{{ order.totals.total | number: '1.2-3' }} {{ order.totals.currency }}</dd>
            </dl>
            @if (order.delivery.method === 'pickup') {
              <p>Pick-up from the seller for {{ order.delivery.address.recipientName }}.</p>
            } @else {
              <p>Deliver to {{ order.delivery.address.recipientName }}, {{ order.delivery.address.line1 }}, {{ order.delivery.address.city }} ({{ order.delivery.address.phone }})</p>
            }
          </article>
        }

        <h2>What happens next</h2>
        <ol class="next">
          @for (step of steps(); track step; let index = $index) {
            <li><strong>{{ stepTitle(index) }}</strong><span>{{ step }}</span></li>
          }
        </ol>

        <nav class="buttons">
          <a class="primary" [routerLink]="['/shop/orders', firstOrderId()]">View my order</a>
          <a routerLink="/products">Continue shopping</a>
          <a class="quiet" routerLink="/shop/orders">My orders</a>
        </nav>
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 44rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    h2 { color: var(--c-heading); }
    /* success header: same plum banner as the other shop pages */
    .hero { display: grid; justify-items: center; gap: var(--space-2); margin-block-end: var(--space-4); padding: var(--space-5, 2rem) var(--space-4); border-radius: var(--radius-lg); text-align: center; color: #faf5ee; background: radial-gradient(circle at 90% 0%, rgb(244 190 130 / 0.35), transparent 55%), linear-gradient(135deg, #3a2230, #60344e); box-shadow: var(--shadow); }
    .hero h1 { margin: 0; font-family: var(--font-heading); font-size: 1.6rem; color: #faf5ee; }
    .hero .sub { margin: 0; color: rgb(250 245 238 / 0.8); }
    .check { display: grid; place-items: center; box-sizing: content-box; padding: var(--space-3); border-radius: 50%; border: 3px solid var(--c-gold); background: #60344e; color: var(--c-gold); animation: pop 0.4s var(--ease, ease-out); }
    @keyframes pop { from { transform: scale(0.6); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .check { animation: none; } }
    .numbers { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-2); margin: 0; }
    .pill { padding: 0.25rem 0.9rem; border-radius: 999px; background: var(--c-gold); color: #241b24; font-weight: 700; }
    /* waiting for Stripe's webhook: a calm spinner, then the page switches to the check */
    .spinner { inline-size: 3.4rem; block-size: 3.4rem; border: 4px solid rgb(244 190 130 / 0.3); border-block-start-color: var(--c-gold); border-radius: 50%; animation: spin 0.9s linear infinite; }
    .small-spinner { display: inline-block; inline-size: 1.1rem; block-size: 1.1rem; border-width: 3px; vertical-align: middle; border-color: var(--c-border); border-block-start-color: var(--c-accent); }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
    .pending-card { margin: 0 0 var(--space-3); padding: var(--space-3); border: 1px dashed var(--c-accent); border-radius: var(--radius-lg); background: var(--c-surface-2); font-weight: 600; text-align: center; }
    .note { margin: 0 0 var(--space-3); font-weight: 600; text-align: center; }
    .order { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-3) var(--space-4); margin-block-end: var(--space-3); }
    .order h2 { font-size: 1.1rem; margin: 0 0 var(--space-2); }
    .order p { margin: var(--space-2) 0 0; }
    .items { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-2); }
    .items li { display: flex; align-items: center; gap: var(--space-2); }
    .items li span { flex: 1; }
    .items img { border-radius: var(--radius); object-fit: cover; }
    .totals { display: grid; grid-template-columns: 1fr auto; gap: var(--space-1) var(--space-3); margin: var(--space-3) 0 0; padding-block-start: var(--space-2); border-block-start: 1px solid var(--c-border); }
    .totals dt, .totals dd { margin: 0; }
    .totals dd { text-align: end; }
    /* the Total is bold and underlined in gold */
    .grand { font-weight: 700; font-size: 1.1rem; }
    dd.grand { text-decoration: underline; text-decoration-color: var(--c-gold); text-decoration-thickness: 3px; text-underline-offset: 4px; }
    /* "What happens next": a soft strip of three short steps */
    .next { list-style: none; counter-reset: next; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: var(--space-2); }
    .next li { counter-increment: next; display: grid; gap: var(--space-1); align-content: start; padding: var(--space-3); border-radius: var(--radius-lg); background: var(--c-surface-2); font-size: 0.9rem; color: var(--c-muted); }
    .next li::before { content: counter(next); display: grid; place-items: center; inline-size: 1.8rem; block-size: 1.8rem; border-radius: 50%; background: var(--c-gold); color: var(--c-on-gold); font-weight: 700; }
    .next strong { color: var(--c-heading); font-size: 1rem; }
    .buttons { display: flex; gap: var(--space-3); flex-wrap: wrap; margin-block-start: var(--space-4); }
    .buttons a { flex: 1; min-inline-size: 10rem; box-sizing: border-box; min-block-size: 2.75rem; display: grid; place-items: center; padding: 0.5rem 1rem; border: 1px solid var(--c-accent); border-radius: var(--radius); text-decoration: none; font-weight: 600; text-align: center; }
    .buttons a.primary { background: var(--c-accent); color: var(--c-on-accent); }
    .buttons a.quiet { flex-basis: 100%; border: 0; min-block-size: 2rem; color: var(--c-muted); text-decoration: underline; }
  `,
})
export class OrderConfirmationPage implements OnDestroy {
  protected readonly progressSteps = SHOP_STEPS;
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly paymentsRepository = inject(PaymentsRepository);
  private readonly paymentService = inject(ShopPaymentService);

  readonly orders = signal<Order[]>([]);
  readonly payment = signal<Payment | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isWaitingForPayment = signal(false);
  readonly hasPaymentTimedOut = signal(false);
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private pollCount = 0;

  readonly paymentMessage = computed(() => paymentNote(this.payment()));
  readonly steps = computed(() => (this.orders().length > 0 ? nextSteps(this.orders()[0]) : []));

  /** The page is built even while the list is empty (the data state hides it), so this never fails on an empty list. */
  protected readonly firstOrderId = computed(() => this.orders()[0]?.id ?? '');

  /** A short title for each of the three "what happens next" steps. */
  protected stepTitle(index: number): string {
    const isPickup = this.orders()[0]?.delivery.method === 'pickup';
    return ['Preparing', isPickup ? 'Pick-up' : 'Delivery', 'Track it'][index] ?? '';
  }

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const mine = await this.loadMyOrders();
      this.orders.set(mine);
      if (mine.length > 0) await this.loadPayment(mine[0]);
      if (mine.length > 0) await this.handleStripeReturn(mine);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** The orders of the page that belong to the user. The order of the path must be the user's own, otherwise the page looks empty. */
  private async loadMyOrders(): Promise<Order[]> {
    const pathId = this.route.snapshot.paramMap.get('id') ?? '';
    const ids = orderIdsOf(pathId, this.route.snapshot.queryParamMap.get('order'));
    const found = await Promise.all(ids.map((id) => this.loadOrderOrNull(id, id === pathId)));
    const loadedOrders = found.filter((order): order is Order => order !== null);
    const mine = ownOrders(loadedOrders, this.auth.profile()?.id ?? '');
    const pathOrderIsMine = mine.some((order) => order.id === pathId);
    return pathOrderIsMine ? mine : [];
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  /**
   * Stripe's webhook confirms the order a few seconds after the customer is back. While it is still "pending" we ask again every
   * 2 seconds (at most 10 times). Once it is confirmed, the stock and the payment notification are done once.
   */
  private async handleStripeReturn(mine: Order[]): Promise<void> {
    const comesFromStripe = readSessionId(location.search) !== '';
    if (!comesFromStripe) return;
    this.isWaitingForPayment.set(isWaitingForStripe(mine));
    if (this.isWaitingForPayment()) {
      this.scheduleNextPoll();
      return;
    }
    const finished = await this.paymentService.finishStripePayment(mine, this.auth.profile()?.id ?? '');
    this.orders.set(finished);
  }

  private scheduleNextPoll(): void {
    this.stopPolling();
    if (this.pollCount >= STRIPE_MAX_POLLS) {
      this.isWaitingForPayment.set(false);
      this.hasPaymentTimedOut.set(true);
      return;
    }
    this.pollCount += 1;
    this.pollTimer = setTimeout(() => void this.refreshAfterStripe(), STRIPE_POLL_INTERVAL_MS);
  }

  /** A poll that fails is not an error page: the order is already on the screen, so we simply try again. */
  private async refreshAfterStripe(): Promise<void> {
    try {
      const mine = await this.loadMyOrders();
      if (mine.length > 0) {
        this.orders.set(mine);
        await this.loadPayment(mine[0]);
        await this.handleStripeReturn(mine);
        return;
      }
    } catch {
      // try again below
    }
    this.scheduleNextPoll();
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) clearTimeout(this.pollTimer);
    this.pollTimer = null;
  }

  /** The order of the path must load (an error shows the error state). Extra orders of the list are optional. */
  private async loadOrderOrNull(orderId: string, isRequired: boolean): Promise<Order | null> {
    try {
      return await firstValueFrom(this.ordersRepository.get(orderId));
    } catch (error) {
      if (isRequired) throw error;
      return null;
    }
  }

  /** The payment sentence is nice to have; the page works without it. */
  private async loadPayment(order: Order): Promise<void> {
    try {
      this.payment.set(order.paymentId ? await firstValueFrom(this.paymentsRepository.get(order.paymentId)) : null);
    } catch {
      this.payment.set(null);
    }
  }
}
