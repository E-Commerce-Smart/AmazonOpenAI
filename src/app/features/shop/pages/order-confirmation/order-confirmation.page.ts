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
import { DataStateComponent, PageHeaderComponent, StatusBadgeComponent, StepperComponent } from '@shared/ui';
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
  imports: [DecimalPipe, RouterLink, DataStateComponent, PageHeaderComponent, StatusBadgeComponent, StepperComponent],
  template: `
    <section class="page">
      <app-page-header hero title="Thank you for your order!" subtitle="We sent the details to the seller." />
      <app-stepper [steps]="progressSteps" [current]="5" />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="orders().length === 0"
        emptyTitle="Order not found"
        emptyMessage="We could not find this order in your account."
        (retry)="load()"
      >
        @for (order of orders(); track order.id) {
          <article class="order">
            <h2>{{ order.orderNo }} <app-status-badge [status]="order.status" /></h2>
            <ul>
              @for (item of order.items; track item.productId) {
                <li>{{ item.quantity }} × {{ item.name }} — {{ item.lineTotal | number: '1.2-3' }} {{ order.totals.currency }}</li>
              }
            </ul>
            <p>Delivery {{ order.totals.deliveryFee | number: '1.2-3' }} · <strong>Total {{ order.totals.total | number: '1.2-3' }} {{ order.totals.currency }}</strong></p>
            @if (order.delivery.method === 'pickup') {
              <p>Pick-up from the seller for {{ order.delivery.address.recipientName }}.</p>
            } @else {
              <p>Deliver to {{ order.delivery.address.recipientName }}, {{ order.delivery.address.line1 }}, {{ order.delivery.address.city }} ({{ order.delivery.address.phone }})</p>
            }
          </article>
        }
        @if (isWaitingForPayment()) {
          <p class="note" role="status">Waiting for the payment confirmation…</p>
        } @else if (hasPaymentTimedOut()) {
          <p class="note" role="status">The payment confirmation is taking longer than usual. Check My orders in a minute: if it was paid, the order turns to confirmed.</p>
        }
        @if (paymentMessage()) { <p class="note">{{ paymentMessage() }}</p> }

        <h2>What happens next</h2>
        <ol>
          @for (step of steps(); track step) { <li>{{ step }}</li> }
        </ol>

        <nav class="buttons">
          <a class="primary" routerLink="/shop/orders">My orders</a>
          <a routerLink="/products">Continue shopping</a>
        </nav>
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 40rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .order { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-3); margin-block-end: var(--space-2); }
    .order h2 { font-size: 1.1rem; margin: 0 0 var(--space-2); }
    .order p, ul { margin: 0 0 var(--space-1); }
    .note { font-weight: 600; }
    h2 { color: var(--c-heading); }
    /* "What happens next": numbered gold circles */
    ol { list-style: none; counter-reset: next; padding: 0; display: grid; gap: var(--space-2); }
    ol li { counter-increment: next; display: flex; gap: var(--space-3); align-items: center; padding: var(--space-2) var(--space-3); border-radius: var(--radius); background: var(--c-surface-2); }
    ol li::before { content: counter(next); display: grid; place-items: center; flex: none; inline-size: 1.8rem; block-size: 1.8rem; border-radius: 50%; background: var(--c-gold); color: var(--c-on-gold); font-weight: 700; }
    .buttons a { display: inline-block; padding: .5rem 1rem; border: 1px solid var(--c-accent); border-radius: var(--radius); text-decoration: none; font-weight: 600; }
    .buttons a.primary { background: var(--c-accent); color: var(--c-on-accent); }
    .buttons { display: flex; gap: var(--space-3); flex-wrap: wrap; margin-block-start: var(--space-4); }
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
