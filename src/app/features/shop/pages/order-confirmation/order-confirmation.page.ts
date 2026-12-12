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
import { DataStateComponent, StatusBadgeComponent } from '@shared/ui';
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
  imports: [DecimalPipe, RouterLink, DataStateComponent, StatusBadgeComponent],
  template: `
    <section class="page">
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
          <p class="numbers">
            @for (order of orders(); track order.id) { <span class="pill">ORDER {{ order.orderNo }}</span> }
          </p>
          <h1>{{ isWaitingForPayment() ? 'Thank you for your order!' : 'Thank you — you’re all set.' }}</h1>
          <p class="sub">We sent the details to the seller. You can follow every step from My orders.</p>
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
          <a class="primary" [routerLink]="['/shop/orders', firstOrderId()]">Track my order</a>
          <a routerLink="/products">Continue shopping</a>
        </nav>

        <aside class="venue-banner">
          <div><strong>Still need a venue or catering?</strong><span>Add them to the same event and keep everything in one plan.</span></div>
          <a routerLink="/events/new">Open my event</a>
        </aside>
      </app-data-state>
    </section>
  `,
  styles: `
    :host { display: block; }
    .page { inline-size: min(100%, 46rem); margin: var(--space-5) auto var(--space-6); padding-inline: var(--space-3); }
    h2 { color: var(--c-heading); }
    .hero { display: grid; justify-items: center; gap: .6rem; margin-block-end: 1.75rem; text-align: center; }
    .hero h1 { margin: 0; color: var(--c-heading); font-size: clamp(2rem, 5vw, 3rem); line-height: 1.15; }
    .hero .sub { margin: 0; color: var(--c-muted); max-inline-size: 36rem; }
    .check { display: grid; place-items: center; box-sizing: content-box; padding: 1.3rem; border-radius: 50%; background: #e3f1e8; color: #2a7a4b; animation: pop .4s var(--ease, ease-out); }
    @keyframes pop { from { transform: scale(.6); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .check { animation: none; } }
    .numbers { display: flex; flex-wrap: wrap; justify-content: center; gap: .5rem; margin: .5rem 0 0; }
    .pill { color: #8a5a12; font: 800 .75rem var(--font); letter-spacing: .1em; text-transform: uppercase; }
    .spinner { inline-size: 3.4rem; block-size: 3.4rem; border: 4px solid rgb(96 52 78 / .2); border-block-start-color: var(--c-accent); border-radius: 50%; animation: spin .9s linear infinite; }
    .small-spinner { display: inline-block; inline-size: 1.1rem; block-size: 1.1rem; border-width: 3px; vertical-align: middle; border-color: var(--c-border); border-block-start-color: var(--c-accent); }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
    .pending-card { margin: 0 0 var(--space-3); padding: var(--space-3); border: 1px dashed var(--c-accent); border-radius: var(--radius-lg); background: var(--c-surface-2); font-weight: 600; text-align: center; }
    .note { margin: 0 0 var(--space-3); font-weight: 600; text-align: center; }
    .order { padding: 1.25rem 1.5rem; margin-block-end: 1rem; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); }
    .order h2 { font: 700 1.05rem var(--font); color: var(--c-text); margin: 0 0 var(--space-2); }
    .order p { margin: var(--space-2) 0 0; color: var(--c-muted); }
    .items { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-2); }
    .items li { display: flex; align-items: center; gap: var(--space-2); }
    .items li span { flex: 1; }
    .items img { border-radius: var(--radius); object-fit: cover; }
    .totals { display: grid; grid-template-columns: 1fr auto; gap: .35rem var(--space-3); margin: var(--space-3) 0 0; padding-block-start: var(--space-2); border-block-start: 1px solid var(--c-border); }
    .totals dt, .totals dd { margin: 0; }
    .totals dd { text-align: end; }
    .grand { font-weight: 700; font-size: var(--fs-lg); }
    dd.grand { color: var(--c-heading); font: 400 1.4rem var(--font-heading); }
    h2:has(+ .next) { margin: 1.5rem 0 .75rem; font-size: var(--fs-xl); }
    .next { list-style: none; counter-reset: next; margin: 0; padding: 1.25rem 1.5rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: 1rem; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); }
    .next li { counter-increment: next; display: grid; gap: .3rem; align-content: start; padding-block-start: .75rem; border-block-start: 4px solid #dcc4d2; font-size: var(--fs-sm); color: var(--c-muted); }
    .next li:first-child { border-block-start-color: #2a7a4b; }
    .next strong { color: var(--c-text); font-size: var(--fs-md); }
    .buttons { display: flex; justify-content: center; gap: .75rem; flex-wrap: wrap; margin-block: 1.5rem; }
    .buttons a { min-block-size: 3rem; display: grid; place-items: center; padding: .5rem 1.6rem; border: 1px solid var(--c-accent); border-radius: var(--radius); color: var(--c-accent); font-weight: 800; text-decoration: none; }
    .buttons a.primary { background: var(--c-accent); color: var(--c-on-accent); }
    .venue-banner { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; padding: 1.4rem 1.6rem; border-radius: var(--radius-lg); background: var(--c-plum); color: #d9c9d3; }
    .venue-banner div { display: grid; gap: .2rem; }
    .venue-banner strong { color: var(--c-gold); font-size: var(--fs-lg); }
    .venue-banner span { font-size: var(--fs-md); }
    .venue-banner a { padding: .8rem 1.4rem; border-radius: var(--radius); background: var(--c-gold); color: var(--c-text); font-weight: 800; text-decoration: none; }
  `,
})
export class OrderConfirmationPage implements OnDestroy {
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
