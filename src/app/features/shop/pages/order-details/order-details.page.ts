// Page #35   |   Owner: Wadea   |   URL: /shop/orders/:id
// One order in detail: items, seller, payment, delivery, status timeline and cancel while it is pending. Owner only.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { orderCancelledForSellerText } from '@core/notifications/notification-messages';
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { ShipmentTrackingComponent } from '@shared/delivery';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { canCancelOrder, canPayOrder, cancelOrderChanges } from '../../services/order-details.logic';

const LOAD_ERROR = 'We could not load this order. Please try again.';
const EXTRA_INFO_ERROR = 'The seller or payment details could not be loaded.';
const CANCEL_ERROR = 'We could not cancel the order. Please try again.';

@Component({
  selector: 'app-order-details-page',
  imports: [DecimalPipe, RouterLink, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, ShipmentTrackingComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Order details" />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="!order()"
        emptyTitle="Order not found"
        emptyMessage="We could not find this order in your account."
        (retry)="load()"
      >
        @if (order(); as item) {
          <h2>{{ item.orderNo }} <app-status-badge [status]="item.status" /></h2>
          <p class="small">Placed on {{ item.createdAt.slice(0, 10) }}@if (companyName()) { · Seller: {{ companyName() }} }</p>
          @if (extraInfoError()) { <p class="problem" role="alert">{{ extraInfoError() }}</p> }
          @if (actionError()) { <p class="problem" role="alert">{{ actionError() }}</p> }

          <h3>Items</h3>
          @for (line of item.items; track line.productId) {
            <p class="line">
              <span>{{ line.quantity }} × {{ line.name }} ({{ line.unitPrice | number: '1.2-3' }} each)</span>
              <strong>{{ line.lineTotal | number: '1.2-3' }} {{ item.totals.currency }}</strong>
            </p>
          }
          <dl>
            <dt>Subtotal</dt><dd>{{ item.totals.subtotal | number: '1.2-3' }} {{ item.totals.currency }}</dd>
            <dt>Delivery</dt><dd>{{ item.totals.deliveryFee | number: '1.2-3' }} {{ item.totals.currency }}</dd>
            @if (item.totals.discount > 0) {
              <dt>Discount</dt><dd>-{{ item.totals.discount | number: '1.2-3' }} {{ item.totals.currency }}</dd>
            }
            <dt class="total">Total</dt><dd class="total">{{ item.totals.total | number: '1.2-3' }} {{ item.totals.currency }}</dd>
          </dl>

          <h3>Payment</h3>
          @if (payment(); as paid) {
            <p>{{ paid.amount | number: '1.2-3' }} {{ paid.currency }} · {{ paid.method }} <app-status-badge [status]="paid.status" /> · reference {{ paid.reference }} (mock payment)</p>
          } @else {
            <p class="small">This order is not paid yet.</p>
          }

          <h3>Delivery</h3>
          @if (item.delivery.method === 'pickup') {
            <p>Pick-up from the seller. Contact: {{ item.delivery.address.recipientName }}, {{ item.delivery.address.phone }}</p>
          } @else {
            <p>
              {{ item.delivery.address.recipientName }}, {{ item.delivery.address.phone }}<br />
              {{ item.delivery.address.line1 }}, {{ item.delivery.address.city }}
            </p>
          }
          @if (item.shipping) {
            <app-shipment-tracking [order]="item" />
          }
          @if (item.delivery.expectedDate) { <p class="small">Expected on {{ item.delivery.expectedDate }}</p> }
          @if (item.notes) { <p class="small">Your note: {{ item.notes }}</p> }

          <h3>Timeline</h3>
          <ol class="timeline">
            @for (step of timeline(); track $index) {
              <li><app-status-badge [status]="step.status" /> <span class="small">{{ step.at.slice(0, 16).replace('T', ' ') }}</span></li>
            }
          </ol>

          <nav class="buttons">
            @if (canPayOrder(item)) {
              <a class="primary" [routerLink]="['/shop/payment']" [queryParams]="{ order: item.id }">Pay now</a>
            }
            @if (canCancelOrder(item)) { <button type="button" (click)="isAskingCancel.set(true)">Cancel order</button> }
            <a routerLink="/shop/orders">Back to my orders</a>
          </nav>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="isAskingCancel()"
        title="Cancel this order?"
        message="The seller will not see it any more. You can order again later."
        confirmLabel="Cancel order"
        cancelLabel="Keep it"
        [danger]="true"
        (confirmed)="cancelOrder()"
        (cancelled)="isAskingCancel.set(false)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 48rem; margin: var(--space-4) auto; padding-inline: var(--gutter); }
    h2 { font-family: var(--font-heading); font-weight: 400; display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; margin-block-end: var(--space-1); }
    h3 { margin-block: var(--space-4) var(--space-1); color: var(--c-eyebrow); font-size: 0.75rem; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase; }
    .line { display: flex; justify-content: space-between; gap: var(--space-2); margin: 0 0 var(--space-1); }
    dl { display: grid; grid-template-columns: auto 1fr; gap: var(--space-1) var(--space-4); margin-block-start: var(--space-2); }
    dt { color: var(--c-muted); }
    dd { margin: 0; }
    .total { padding-block-start: var(--space-2); border-block-start: 1px dashed var(--c-card-border); font-weight: 700; }
    .small { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
    .timeline { list-style: none; padding: 0; display: grid; gap: var(--space-1); }
    .buttons { display: flex; gap: var(--space-3); align-items: center; flex-wrap: wrap; margin-block-start: var(--space-4); }
  `,
})
export class OrderDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly notifications = inject(NotificationService);
  private readonly companiesRepository = inject(CompaniesRepository);
  private readonly paymentsRepository = inject(PaymentsRepository);

  // The template calls these plain functions directly.
  readonly canCancelOrder = canCancelOrder;
  readonly canPayOrder = canPayOrder;

  readonly order = signal<Order | null>(null);
  readonly companyName = signal('');
  readonly payment = signal<Payment | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly extraInfoError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly isAskingCancel = signal(false);

  /** Every status change, oldest first. */
  readonly timeline = computed(() => this.order()?.statusHistory ?? []);

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const orderId = this.route.snapshot.paramMap.get('id') ?? '';
      const foundOrder = await firstValueFrom(this.ordersRepository.get(orderId));
      // Only the owner may see an order; for anybody else it looks like it does not exist.
      const isOwner = !!foundOrder && foundOrder.userId === this.auth.profile()?.id;
      this.order.set(isOwner ? foundOrder : null);
      if (isOwner) await this.loadExtraInfo(foundOrder);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Seller and payment are extra: if one fails, the order itself is still shown. */
  private async loadExtraInfo(order: Order): Promise<void> {
    this.extraInfoError.set(null);
    try {
      const [company, payment] = await Promise.all([
        firstValueFrom(this.companiesRepository.get(order.companyId)),
        order.paymentId ? firstValueFrom(this.paymentsRepository.get(order.paymentId)) : Promise.resolve(null),
      ]);
      this.companyName.set(company?.name ?? '');
      this.payment.set(payment ?? null);
    } catch {
      this.extraInfoError.set(EXTRA_INFO_ERROR);
    }
  }

  async cancelOrder(): Promise<void> {
    this.isAskingCancel.set(false);
    const order = this.order();
    if (!order) return;
    this.actionError.set(null);
    try {
      const changes = cancelOrderChanges(order, this.auth.profile()?.id ?? '', new Date().toISOString());
      const updated = await firstValueFrom(this.ordersRepository.update(order.id, changes));
      this.order.set({ ...order, ...updated });
      const message = orderCancelledForSellerText(order);
      await this.notifications.notifyCompanyOwner(order.companyId, 'order', message.title, message.body, '/seller/orders');
    } catch {
      this.actionError.set(CANCEL_ERROR);
    }
  }
}
