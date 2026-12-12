// Page #48   |   Owner: Sara Alrjoub   |   URL: /seller/orders
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Order } from '@data/models/order.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';
import { ORDER_STATUS_TRANSITIONS, canTransition, type OrderStatus } from '../../seller.logic';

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
        <label>Status<select [value]="statusFilter()" (change)="setStatus($event)"><option value="all">All statuses</option>@for (status of statuses; track status) { <option [value]="status">{{ status }}</option> }</select></label>
        <label>From<input type="date" [value]="fromDate()" (change)="fromDate.set(inputValue($event)); page.set(1)" /></label>
        <label>To<input type="date" [value]="toDate()" (change)="toDate.set(inputValue($event)); page.set(1)" /></label>
        <button type="button" (click)="clearDates()">Clear dates</button>
      </div>
      <app-seller-success-dialog [message]="actionMessage()" (dismissed)="actionMessage.set(null)" />
      @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="filteredOrders().length === 0" emptyTitle="No orders found" emptyMessage="Try another filter or wait for a new customer order." (retry)="load()">
        <div class="table-wrap"><table>
          <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Delivery</th><th>Actions</th></tr></thead>
          <tbody>@for (order of visibleOrders(); track order.id) {
            <tr><td><button class="link" type="button" (click)="selectedOrder.set(order)">{{ order.orderNo }}</button><small>{{ order.items.length }} items</small></td>
              <td>{{ order.delivery.address.recipientName }}<small>{{ order.contactEmail ?? order.delivery.address.phone }}</small></td><td>{{ order.createdAt | date:'mediumDate' }}</td>
              <td>{{ order.totals.total | currency:order.totals.currency:'symbol':'1.3-3' }}</td><td><app-status-badge [status]="order.status" /></td>
              <td class="action-cell"><div class="row-actions">
                @for (status of nextStatuses(order); track status) {
                  @if (status === 'cancelled') { <button class="danger-text" type="button" (click)="askCancel(order)">Cancel</button> }
                  @else { <button [class.primary]="status === 'shipped' || status === 'delivered'" type="button" (click)="changeStatus(order, status)">{{ actionLabel(status) }}</button> }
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
          <h3>Items</h3><ul class="items">@for (item of order.items; track item.productId) { <li><div><strong>{{ item.name }}</strong><small>{{ item.quantity }} × {{ item.unitPrice | currency:order.totals.currency:'symbol':'1.3-3' }}</small></div><strong>{{ item.lineTotal | currency:order.totals.currency:'symbol':'1.3-3' }}</strong></li> }</ul>
          <div class="total"><span>Total</span><strong>{{ order.totals.total | currency:order.totals.currency:'symbol':'1.3-3' }}</strong></div>
          @if (order.notes) { <div class="address"><strong>Customer note</strong><p>{{ order.notes }}</p></div> }
          <h3>Timeline</h3><ol>@for (entry of order.statusHistory ?? []; track entry.at) { <li><app-status-badge [status]="entry.status" /><small>{{ entry.at | date:'medium' }}</small></li> }</ol>
        </aside>
      }
      <app-confirm-dialog [open]="orderToCancel() !== null" title="Cancel this order?" message="This action updates the order for the customer immediately." confirmLabel="Cancel order" [danger]="true" (confirmed)="confirmCancel()" (cancelled)="orderToCancel.set(null)" />
    </section>
  `,
  styles: `
    .page { max-width: 78rem; margin: var(--space-4) auto; padding-inline: var(--space-3); } .filters, .head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); } .filters { flex-wrap: wrap; padding: var(--space-3); margin-block-end: var(--space-3); background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius); } label { display: grid; gap: var(--space-1); font-weight: 600; }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } table { width: 100%; border-collapse: collapse; } th, td { padding: .85rem; text-align: start; vertical-align: top; border-block-end: 1px solid var(--c-border); } th { color: var(--c-muted); font-size: .75rem; text-transform: uppercase; } small { display: block; color: var(--c-muted); margin-block-start: .2rem; }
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
  readonly filteredOrders = computed(() => this.orders().filter((order) => (this.statusFilter() === 'all' || order.status === this.statusFilter()) && (!this.fromDate() || order.createdAt.slice(0, 10) >= this.fromDate()) && (!this.toDate() || order.createdAt.slice(0, 10) <= this.toDate())));
  readonly visibleOrders = computed(() => pageSlice(this.filteredOrders(), this.page(), PAGE_SIZE));

  constructor() { void this.load(); }
  inputValue(event: Event): string { return (event.target as HTMLInputElement).value; }
  setStatus(event: Event): void { this.statusFilter.set((event.target as HTMLSelectElement).value as 'all' | OrderStatus); this.page.set(1); }
  clearDates(): void { this.fromDate.set(''); this.toDate.set(''); this.page.set(1); }
  nextStatuses(order: Order): OrderStatus[] { return ORDER_STATUS_TRANSITIONS[order.status]; }
  actionLabel(status: OrderStatus): string { return ({ confirmed: 'Confirm', preparing: 'Prepare', shipped: 'Mark shipped', delivered: 'Mark delivered' } as Partial<Record<OrderStatus, string>>)[status] ?? status; }
  askCancel(order: Order): void { this.orderToCancel.set(order); }

  async load(): Promise<void> {
    this.isLoading.set(true); this.loadError.set(null);
    try { await this.auth.whenReady(); const companyId = this.auth.profile()?.companyId; if (!companyId) throw new Error('Missing company'); this.orders.set(await firstValueFrom(this.ordersRepository.list({ companyId, sortBy: 'createdAt', order: 'desc' }))); }
    catch { this.loadError.set('We could not load orders. Please try again.'); } finally { this.isLoading.set(false); }
  }

  async confirmCancel(): Promise<void> { const order = this.orderToCancel(); this.orderToCancel.set(null); if (order) await this.changeStatus(order, 'cancelled'); }

  async changeStatus(order: Order, status: OrderStatus): Promise<void> {
    if (this.isSaving() || this.orders().find((item) => item.id === order.id)?.status !== order.status) return;
    if (!canTransition(ORDER_STATUS_TRANSITIONS, order.status, status)) return;
    this.isSaving.set(true);
    this.actionError.set(null); this.actionMessage.set(null);
    try {
      const now = new Date().toISOString(); const byUserId = this.auth.profile()?.id ?? 'seller';
      const updated = await firstValueFrom(this.ordersRepository.update(order.id, { status, statusHistory: [...(order.statusHistory ?? []), { status, at: now, byUserId }] }));
      this.orders.update((all) => all.map((item) => item.id === order.id ? updated : item));
      if (this.selectedOrder()?.id === order.id) this.selectedOrder.set(updated);
      this.actionMessage.set(`Order ${order.orderNo} is now ${status}.`);
      if (updated.status === status && order.userId && order.userId !== byUserId) {
        await this.notifications.notify(order.userId, 'order', 'Order update',
          `Your order ${order.orderNo} is now ${status}.`, `/shop/orders/${encodeURIComponent(order.id)}`);
      }
    } catch { this.actionError.set('The order could not be updated. Please try again.'); }
    finally { this.isSaving.set(false); }
  }
}
