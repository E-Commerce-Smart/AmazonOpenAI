// URL: /seller/orders
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';
import { ORDER_STATUS_TRANSITIONS, type OrderStatus } from '../../seller.logic';

const PAGE_SIZE = 10;

import { SellerSuccessDialogComponent } from '../../seller-success-dialog.component';

@Component({
  selector: 'app-manage-orders-page',
  styleUrls: ['../../seller-theme.scss', '../../seller-theme-polish.scss'],
  imports: [SellerSuccessDialogComponent, CurrencyPipe, DatePipe, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Manage orders" subtitle="Prepare, ship, and complete customer purchases." />
      <div class="filters">
        <label>Fulfillment status<select [value]="statusFilter()" (change)="setStatus($event)"><option value="all">All statuses</option>@for (status of statuses; track status) { <option [value]="status">{{ statusLabels[status] }}</option> }</select></label>
        <label>From<input type="date" [value]="fromDate()" (change)="fromDate.set(inputValue($event)); page.set(1)" /></label>
        <label>To<input type="date" [value]="toDate()" (change)="toDate.set(inputValue($event)); page.set(1)" /></label>
        <button type="button" (click)="clearDates()">Clear dates</button>
      </div>
      <app-seller-success-dialog [message]="actionMessage()" (dismissed)="actionMessage.set(null)" />
      @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="filteredOrders().length === 0" emptyTitle="No orders found" emptyMessage="Try another filter or wait for a new customer order." (retry)="load()">
        <div class="table-wrap"><table>
          <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th>Fulfillment</th><th>Actions</th></tr></thead>
          <tbody>@for (order of visibleOrders(); track order.id) {
            <tr><td><button class="link" type="button" (click)="selectedOrder.set(order)">{{ order.orderNo }}</button><small>{{ order.items.length }} items</small></td>
              <td>{{ order.delivery.address.recipientName }}<small>{{ order.contactEmail ?? order.delivery.address.phone }}</small></td><td>{{ order.createdAt | date:'mediumDate' }}</td>
              <td>{{ order.totals.total | currency:order.totals.currency:'symbol':'1.3-3' }}</td><td class="order-state"><app-status-badge [status]="paymentStatus(order)" /></td>
              <td class="order-state"><app-status-badge [status]="statusLabel(order)" /><small>{{ order.delivery.method === 'pickup' ? 'Pickup' : 'Delivery' }}</small></td>
              <td class="action-cell"><div class="row-actions">
                @for (status of nextStatuses(order); track status) {
                  @if (status === 'cancelled') { <button class="danger-text" type="button" [disabled]="isSaving()" (click)="askCancel(order)">Cancel</button> }
                  @else { <button [class.primary]="status === 'shipped' || status === 'delivered'" type="button" [disabled]="isSaving()" (click)="changeStatus(order, status)">{{ actionLabel(order, status) }}</button> }
                }
                <button type="button" (click)="selectedOrder.set(order)">Details</button>
              </div></td>
            </tr>
          }</tbody>
        </table></div>
        <app-pagination [total]="filteredOrders().length" [pageSize]="pageSize" [(page)]="page" />
      </app-data-state>
      @if (selectedOrder(); as order) {
        <aside class="drawer"><div class="head"><div><p>{{ order.orderNo }}</p><h2>{{ order.delivery.address.recipientName }}</h2></div><button type="button" (click)="selectedOrder.set(null)" aria-label="Close">×</button></div>
          <div class="address"><strong>{{ order.delivery.method === 'pickup' ? 'Pickup' : 'Delivery address' }}</strong><p>{{ order.delivery.address.line1 }}, {{ order.delivery.address.city }}</p><p>{{ order.delivery.address.phone }}</p></div>
          <section class="tracking" aria-label="Order tracking">
            <header><h3>Order tracking</h3><app-status-badge [status]="statusLabel(order)" /></header>
            <p>Payment <app-status-badge [status]="paymentStatus(order)" /></p>
            @if (isInFulfillment(order)) {
              <ol class="tracking-steps">
                @for (step of fulfillmentSteps(order); track step.status) {
                  <li [class.reached]="step.reached" [attr.aria-current]="step.current ? 'step' : null">{{ step.label }}</li>
                }
              </ol>
            }
            @if (order.shipping; as shipping) {
              <div class="address">
                <strong>Aramex tracking</strong>
                <p>{{ shipping.trackingNo }} · {{ shipping.status.replaceAll('-', ' ') }}</p>
              </div>
            }
          </section>
          <h3>Items</h3><ul class="items">@for (item of order.items; track item.productId) { <li><div><strong>{{ item.name }}</strong><small>{{ item.quantity }} × {{ item.unitPrice | currency:order.totals.currency:'symbol':'1.3-3' }}</small></div><strong>{{ item.lineTotal | currency:order.totals.currency:'symbol':'1.3-3' }}</strong></li> }</ul>
          <div class="total"><span>Total</span><strong>{{ order.totals.total | currency:order.totals.currency:'symbol':'1.3-3' }}</strong></div>
          @if (order.notes) { <div class="address"><strong>Customer note</strong><p>{{ order.notes }}</p></div> }
          <h3>Status history</h3><ol>@for (entry of order.statusHistory ?? []; track $index) { <li><app-status-badge [status]="historyLabel(order, entry.status)" /><small>{{ entry.at | date:'medium' }}</small></li> }</ol>
        </aside>
      }
      <app-confirm-dialog [open]="orderToCancel() !== null" title="Cancel this order?" message="This action updates the order for the customer immediately." confirmLabel="Cancel order" [danger]="true" (confirmed)="confirmCancel()" (cancelled)="orderToCancel.set(null)" />
    </section>
  `,
  styles: `
    .page { max-width: 78rem; margin: var(--space-4) auto; padding-inline: var(--space-3); } .filters, .head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); } .filters { flex-wrap: wrap; padding: var(--space-3); margin-block-end: var(--space-3); background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius); } label { display: grid; gap: var(--space-1); font-weight: 600; }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } table { width: 100%; border-collapse: collapse; } th, td { padding: .85rem; text-align: start; vertical-align: top; border-block-end: 1px solid var(--c-border); } th { color: var(--c-muted); font-size: .75rem; text-transform: uppercase; } small { display: block; color: var(--c-muted); margin-block-start: .2rem; }
    :host .table-wrap tbody td.order-state { white-space: nowrap; overflow-wrap: normal; width: 1%; }
    .tracking { border-block-end: 1px solid var(--c-border); padding-block-end: var(--space-3); }
    .tracking header, .tracking p { display: flex; align-items: center; gap: .65rem; flex-wrap: wrap; }
    .tracking header { justify-content: space-between; }
    .tracking h3 { margin: 0; }
    .tracking .tracking-steps { display: flex; gap: .35rem; flex-wrap: wrap; }
    .tracking-steps li { padding: .35rem .55rem; border: 1px solid var(--c-border); border-radius: 1rem; color: var(--c-muted); font-size: .8rem; }
    .tracking-steps .reached { background: var(--c-accent-soft); color: var(--c-accent); }
    .tracking-steps [aria-current="step"] { color: var(--c-on-accent); background: var(--c-accent); }
    .actions { display: flex; flex-wrap: wrap; gap: var(--space-1); min-width: 14rem; } .link { padding: 0; border: 0; background: transparent; color: var(--c-accent); font-weight: 700; } .primary { color: var(--c-on-accent); background: var(--c-accent); border-color: transparent; } .danger-text { color: var(--c-danger); }
    .notice, .error { padding: var(--space-2) var(--space-3); border-radius: var(--radius); background: var(--c-accent-soft); } .error { color: var(--c-danger); }
    .drawer { position: fixed; inset-block: 0; inset-inline-end: 0; z-index: 20; width: min(31rem, 94vw); padding: var(--space-4); overflow: auto; background: var(--c-surface); border-inline-start: 1px solid var(--c-border); box-shadow: var(--shadow); } .head h2, .head p { margin: 0; } .head p { color: var(--c-muted); } .address { padding: var(--space-3); margin-block: var(--space-3); border-radius: var(--radius); background: var(--c-bg); } .address p { margin-block: .35rem 0; }
    .items, ol { display: grid; gap: var(--space-2); padding: 0; list-style: none; } .items li, ol li, .total { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); padding-block: var(--space-2); border-block-end: 1px solid var(--c-border); } .total { font-size: 1.15rem; }
  `,
})
export class ManageOrdersPage {
  private readonly auth = inject(AuthService);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly notifications = inject(NotificationService);
  private readonly paymentsRepository = inject(PaymentsRepository);
  private readonly paymentStates = signal(new Map<string, Payment['status']>());
  readonly orders = signal<Order[]>([]);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly statusFilter = signal<'all' | OrderStatus>('all');
  readonly fromDate = signal(''); readonly toDate = signal('');
  readonly page = signal(1); readonly pageSize = PAGE_SIZE;
  readonly selectedOrder = signal<Order | null>(null); readonly orderToCancel = signal<Order | null>(null);
  readonly statuses: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'refunded'];
  readonly statusLabels: Record<OrderStatus, string> = {
    pending: 'Awaiting payment', confirmed: 'Confirmed', preparing: 'Preparing', shipped: 'Shipped',
    delivered: 'Fulfilled', cancelled: 'Cancelled', refunded: 'Refunded',
  };
  readonly filteredOrders = computed(() => this.orders().filter((order) => (this.statusFilter() === 'all' || this.fulfillmentStatus(order) === this.statusFilter()) && (!this.fromDate() || order.createdAt.slice(0, 10) >= this.fromDate()) && (!this.toDate() || order.createdAt.slice(0, 10) <= this.toDate())));
  readonly visibleOrders = computed(() => pageSlice(this.filteredOrders(), this.page(), PAGE_SIZE));

  constructor() { void this.load(); }
  inputValue(event: Event): string { return (event.target as HTMLInputElement).value; }
  setStatus(event: Event): void { this.statusFilter.set((event.target as HTMLSelectElement).value as 'all' | OrderStatus); this.page.set(1); }
  clearDates(): void { this.fromDate.set(''); this.toDate.set(''); this.page.set(1); }
  paymentStatus(order: Order): string {
    if (!order.paymentId) return order.status === 'refunded' ? 'refunded' : 'pending';
    return this.paymentStates().get(order.paymentId) ?? 'payment recorded';
  }

  fulfillmentStatus(order: Order): OrderStatus {
    if (this.isOrderStatus(order.status) && order.status !== 'pending') return order.status;
    if (!this.isOrderStatus(order.status)) {
      const lastStep = [...(order.statusHistory ?? [])].reverse().find((entry) => this.isOrderStatus(entry.status));
      if (lastStep && this.isOrderStatus(lastStep.status) && lastStep.status !== 'pending') return lastStep.status;
      if (order.delivery.method === 'delivery' && order.shipping?.status === 'delivered') return 'delivered';
    }
    return this.paymentStatus(order) === 'paid' ? 'confirmed' : 'pending';
  }

  private isOrderStatus(status: string): status is OrderStatus {
    return Object.hasOwn(ORDER_STATUS_TRANSITIONS, status);
  }

  statusLabel(order: Order): string {
    return this.historyLabel(order, this.fulfillmentStatus(order));
  }

  historyLabel(order: Order, status: string): string {
    if (status === 'delivered') return order.delivery.method === 'pickup' ? 'Picked up' : 'Delivered';
    return this.isOrderStatus(status) ? this.statusLabels[status] : status;
  }

  isInFulfillment(order: Order): boolean {
    const status = this.fulfillmentStatus(order);
    return status !== 'cancelled' && status !== 'refunded';
  }

  fulfillmentSteps(order: Order) {
    const steps: OrderStatus[] = ['pending', 'confirmed', 'preparing'];
    if (order.delivery.method === 'delivery' || this.fulfillmentStatus(order) === 'shipped') steps.push('shipped');
    steps.push('delivered');
    const active = steps.indexOf(this.fulfillmentStatus(order));
    return steps.map((status, index) => ({
      status, label: this.historyLabel(order, status), reached: index <= active, current: index === active,
    }));
  }

  nextStatuses(order: Order): OrderStatus[] {
    const status = this.fulfillmentStatus(order);
    if (status === 'pending') return ['cancelled'];
    if (status === 'preparing' && order.delivery.method === 'pickup') return ['delivered', 'cancelled'];
    return ORDER_STATUS_TRANSITIONS[status];
  }

  actionLabel(order: Order, status: OrderStatus): string {
    if (status === 'delivered') return order.delivery.method === 'pickup' ? 'Mark picked up' : 'Mark delivered';
    if (status === 'preparing') return 'Prepare';
    if (status === 'shipped') return 'Mark shipped';
    return this.historyLabel(order, status);
  }
  askCancel(order: Order): void { this.orderToCancel.set(order); }

  async load(): Promise<void> {
    this.isLoading.set(true); this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const companyId = this.auth.profile()?.companyId;
      if (!companyId) throw new Error('Missing company');
      const orders = await firstValueFrom(this.ordersRepository.list({ companyId, sortBy: 'createdAt', order: 'desc' }));
      const paymentIds = new Set(orders.map((order) => order.paymentId).filter((id): id is string => !!id));
      await Promise.all([...paymentIds].map((id) => this.readPayment(id)));
      this.orders.set(orders);
    }
    catch { this.loadError.set('We could not load orders. Please try again.'); } finally { this.isLoading.set(false); }
  }

  private async readPayment(id: string): Promise<void> {
    try {
      const payment = await firstValueFrom(this.paymentsRepository.get(id));
      this.paymentStates.update((states) => new Map(states).set(id, payment.status));
    } catch {
      this.paymentStates.update((states) => {
        const remaining = new Map(states);
        remaining.delete(id);
        return remaining;
      });
    }
  }

  async confirmCancel(): Promise<void> { const order = this.orderToCancel(); this.orderToCancel.set(null); if (order) await this.changeStatus(order, 'cancelled'); }

  async changeStatus(order: Order, status: OrderStatus): Promise<void> {
    const shown = this.orders().find((item) => item.id === order.id);
    const previousStatus = this.fulfillmentStatus(order);
    if (this.isSaving() || !shown || this.fulfillmentStatus(shown) !== previousStatus || !this.nextStatuses(shown).includes(status)) return;

    this.isSaving.set(true);
    this.actionError.set(null);
    this.actionMessage.set(null);
    try {
      const current = await firstValueFrom(this.ordersRepository.get(order.id));
      if (current.paymentId) await this.readPayment(current.paymentId);
      if (this.fulfillmentStatus(current) !== previousStatus || !this.nextStatuses(current).includes(status)) {
        this.replaceOrder(current);
        this.actionError.set('The order changed. Review its current status before continuing.');
        return;
      }
      const now = new Date().toISOString();
      const byUserId = this.auth.profile()?.id ?? 'seller';
      const updated = await firstValueFrom(this.ordersRepository.update(current.id, {
        status,
        statusHistory: [...(current.statusHistory ?? []), { status, at: now, byUserId }],
      }));
      this.replaceOrder(updated);
      const label = this.historyLabel(updated, status).toLowerCase();
      this.actionMessage.set('Order ' + current.orderNo + ' is now ' + label + '.');
      if (updated.status === status && current.userId && current.userId !== byUserId) {
        await this.notifications.notify(current.userId, 'order', 'Order update',
          'Your order ' + current.orderNo + ' is now ' + label + '.', '/shop/orders/' + encodeURIComponent(current.id));
      }
    } catch {
      this.actionError.set('The order could not be updated. Please try again.');
    } finally {
      this.isSaving.set(false);
    }
  }

  private replaceOrder(updated: Order): void {
    this.orders.update((all) => all.map((item) => item.id === updated.id ? updated : item));
    if (this.selectedOrder()?.id === updated.id) this.selectedOrder.set(updated);
  }
}
