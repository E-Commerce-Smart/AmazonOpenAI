import { newestFirst } from '@shared/utils/newest-first';
// URL: /admin/orders-rentals
// Monitor purchase and rental transactions.
// Data used: orders, rentals
import { Component, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';


import { firstValueFrom, timeout } from 'rxjs';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { DataStateComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';

interface TransactionRow { id: string; number: string; userId: string; companyId: string; date: string; total: number; currency: string; status: string; }

@Component({
  selector: 'app-admin-orders-rentals-page',
  imports: [ DataStateComponent, PageHeaderComponent, StatusBadgeComponent],
  styleUrls: ['../../raghad-palette.scss', '../../admin-polish.scss', './transaction-table.scss'],
  styles: `
    .transaction-dialog { width: min(38rem, calc(100vw - 2rem)); max-height: 85dvh; overflow: auto; padding: 1.75rem; border: 1px solid #d8c5cf; border-radius: 1.25rem; background: #fffcf8; color: #241b24; box-shadow: 0 1rem 4rem #241b2440; }
    .transaction-dialog::backdrop { background: #241b2499; }
    .transaction-dialog header { display:flex; justify-content:space-between; gap:1rem; align-items:start; margin-bottom:1rem; }
    .transaction-dialog h2 { margin:.25rem 0; overflow-wrap:anywhere; }
    .transaction-dialog header p { font-size:.75rem; letter-spacing:.1em; margin:0; }
    .transaction-dialog dl { display:grid; grid-template-columns:1fr 1fr; gap:1.25rem; margin:1.5rem 0; }
    .transaction-dialog dt { color:#7a5e6b; font-size:.85rem; margin-bottom:.35rem; }
    .transaction-dialog dd { margin:0; overflow-wrap:anywhere; font-weight:600; }
    .full-details { border-top:1px solid #d8c5cf; padding-top:1rem; }
    .full-details ul { list-style:none; padding:0; }
    .full-details li { display:flex; flex-wrap:wrap; gap:.75rem; padding:.6rem 0; border-bottom:1px solid #d8c5cf; font-size:.85rem; }
    @media(max-width:32rem) { .transaction-dialog dl { grid-template-columns:1fr; } }
  `,
  template: `
    <section class="admin-page">
      <header class="admin-hero">
        <p class="eyebrow">ADMINISTRATION <span aria-hidden="true">✦</span> Marketplace activity</p>
        <app-page-header title="Orders and rentals" subtitle="Follow every purchase and rental, from first request to final detail." />
      </header>
      <div class="filters" role="group" aria-label="Filter results">
        <label>Type <select #kindInput (change)="kind.set(kindInput.value); status.set('')"><option value="order">Orders</option><option value="rental">Rentals</option></select></label>
        <label>Search number <input #searchInput (input)="search.set(searchInput.value)" /></label>
        <label>Company id <input #companyInput (input)="company.set(companyInput.value)" /></label>
        <label>Status <select #statusInput [value]="status()" (change)="status.set(statusInput.value)"><option value="">All statuses</option>@for (value of statusOptions(); track value) { <option [value]="value">{{ value }}</option> }</select></label>
        <label>From <input type="date" #fromInput (change)="from.set(fromInput.value)" /></label>
        <label>To <input type="date" #toInput (change)="to.set(toInput.value)" /></label>
      </div>
      @if (from() && to() && from() > to()) { <p role="alert">End date must not precede start date.</p> }
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="filtered().length === 0" emptyTitle="No transactions found" (retry)="load()">
        <div class="transaction-table-wrap" role="region" aria-label="Transactions" tabindex="0">
          <table class="transaction-table">
            <caption class="sr-only">Purchase and rental transactions with totals, statuses, and actions</caption>
            <colgroup><col class="col-transaction" /><col class="col-customer" /><col class="col-date" /><col class="col-total" /><col class="col-status" /><col class="col-actions" /></colgroup>
            <thead><tr><th scope="col">Transaction</th><th scope="col">Customer / Company</th><th scope="col">Date</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              @for (item of filtered(); track item.id) {
                <tr>
                  <th scope="row"><strong>{{ item.number }}</strong><small>{{ kind() === 'order' ? 'Order' : 'Rental' }}</small></th>
                  <td data-label="Customer / Company"><span class="transaction-id" [title]="item.userId">{{ item.userId }}</span><small class="transaction-id" [title]="item.companyId">{{ item.companyId }}</small></td>
                  <td data-label="Date" class="transaction-date">{{ item.date }}</td>
                  <td data-label="Total" class="transaction-total">{{ item.total }} {{ item.currency }}</td>
                  <td data-label="Status"><app-status-badge [status]="item.status" /></td>
                  <td data-label="Actions"><div class="row-actions">
                    <button class="primary" type="button" (click)="openDetails(item)" aria-haspopup="dialog" [attr.aria-label]="'View details for ' + item.number">View details</button>
                  </div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="transaction-totals">@for (total of totals(); track total.currency) { <p>Total <strong>{{ total.amount }} {{ total.currency }}</strong></p> }</div>
      </app-data-state>
      <dialog #transactionDialog class="transaction-dialog" aria-labelledby="transaction-title" (close)="closeDetails()" (click)="$event.target === transactionDialog && transactionDialog.close()">
        @if (selected(); as item) {
          <header><div><p>TRANSACTION DETAILS</p><h2 id="transaction-title">{{ item.number }}</h2></div><button type="button" aria-label="Close transaction details" (click)="transactionDialog.close()">×</button></header>
          <app-status-badge [status]="item.status" />
          <dl><div><dt>Customer</dt><dd>{{ item.userId }}</dd></div><div><dt>Company</dt><dd>{{ item.companyId }}</dd></div><div><dt>Date</dt><dd>{{ item.date }}</dd></div><div><dt>Total</dt><dd>{{ item.total }} {{ item.currency }}</dd></div></dl>
          @if (detailsLoading()) { <p role="status">Loading full details…</p> }
          @if (detailsError()) { <p role="alert">{{ detailsError() }}</p><button type="button" (click)="openDetails(item)">Retry details</button> }
          @if (fullDetails(); as details) {
            <section class="full-details"><h3>Items</h3><ul>@for (line of details.lines; track $index) { <li><strong>{{ line.name }}</strong><span>Quantity: {{ line.quantity }}</span><span>{{ line.total }} {{ item.currency }}</span></li> } @empty { <li>No item details recorded.</li> }</ul>
            <h3>Delivery and payment</h3><dl>@for (field of details.fields; track field.label) { <div><dt>{{ field.label }}</dt><dd>{{ field.value || 'Not recorded' }}</dd></div> }</dl>
            @if (details.notes) { <h3>Notes</h3><p>{{ details.notes }}</p> }
            <h3>Status history</h3><ul>@for (entry of details.history; track $index) { <li><app-status-badge [status]="entry.status" /><span>{{ entry.at }}</span></li> } @empty { <li>No status history recorded.</li> }</ul></section>
          }
          <button class="primary" type="button" (click)="transactionDialog.close()">Close details</button>
        }
      </dialog>
    </section>
  `,
})
export class AdminOrdersRentalsPage {
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);

  @ViewChild('transactionDialog') private transactionDialog?: ElementRef<HTMLDialogElement>;

  readonly statusOptions = computed(() => this.kind() === 'order'
    ? ['pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'refunded']
    : ['requested', 'approved', 'rejected', 'delivered', 'active', 'returned', 'late', 'cancelled', 'completed']);
  readonly detailsLoading = signal(false);
  readonly detailsError = signal('');
  readonly fullDetails = signal<{ lines: { name: string; quantity: number; total: number }[]; fields: { label: string; value: string }[]; history: { status: string; at: string }[]; notes: string } | null>(null);
  private detailsRequest = 0;
  closeDetails(): void { this.detailsRequest++; this.selected.set(null); this.fullDetails.set(null); this.detailsLoading.set(false); this.detailsError.set(''); }
  private showDetailsDialog(item: TransactionRow): void {
    this.closeDetails(); this.selected.set(item);
    const dialog = this.transactionDialog?.nativeElement; if (dialog && !dialog.open) dialog.showModal();
  }
  async openDetails(item: TransactionRow): Promise<void> {
    this.showDetailsDialog(item);
    const request = ++this.detailsRequest; const kind = this.kind();
    this.detailsLoading.set(true);
    try {
      const value = kind === 'order' ? await firstValueFrom(this.ordersRepository.get(item.id).pipe(timeout(15000))) : await firstValueFrom(this.rentalsRepository.get(item.id).pipe(timeout(15000)));
      if (request !== this.detailsRequest || this.selected()?.id !== item.id) return;
      const address = value.delivery?.address;
      const fields = [{ label: 'Recipient', value: address?.recipientName ?? '' }, { label: 'Phone', value: address?.phone ?? '' }, { label: 'Address', value: [address?.line1, address?.city].filter(Boolean).join(', ') }, { label: 'Payment reference', value: value.paymentId ?? '' }];
      let lines: { name: string; quantity: number; total: number }[];
      let notes = '';
      if ('orderNo' in value) {
        lines = (value.items ?? []).map(line => ({ name: line.name, quantity: line.quantity, total: line.lineTotal })); notes = value.notes ?? '';
        fields.push({ label: 'Delivery method', value: value.delivery?.method ?? '' }, { label: 'Shipping tracking', value: value.shipping?.trackingNo ?? '' });
        this.orders.update(orders => orders.map(order => order.id === value.id ? value : order));
      } else {
        lines = [{ name: value.product?.name || value.productId, quantity: value.quantity, total: value.rentCost }]; notes = value.cancellationReason ?? '';
        fields.push({ label: 'Rental start', value: value.startDate }, { label: 'Rental end', value: value.endDate }, { label: 'Return due', value: value.return?.dueDate ?? '' }, { label: 'Deposit', value: String(value.depositAmount ?? 0) + ' ' + value.currency });
        this.rentals.update(rentals => rentals.map(rental => rental.id === value.id ? value : rental));
      }
      this.selected.set({ ...item, status: value.status });
      this.fullDetails.set({ lines, fields, history: value.statusHistory ?? [], notes });
    } catch { if (request === this.detailsRequest) this.detailsError.set('Could not load transaction details. Please retry.'); }
    finally { if (request === this.detailsRequest) this.detailsLoading.set(false); }
  }
  readonly selected = signal<TransactionRow | null>(null);
  readonly orders = signal<Order[]>([]);
  readonly rentals = signal<Rental[]>([]);
  readonly kind = signal('order');
  readonly search = signal('');
  readonly company = signal('');
  readonly status = signal('');
  readonly from = signal('');
  readonly to = signal('');
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly rows = computed<TransactionRow[]>(() => {
    if (this.kind() === 'order') return newestFirst(this.orders()).map(item => ({ id: item.id, number: item.orderNo, userId: item.userId, companyId: item.companyId, date: item.createdAt.slice(0, 10), total: item.totals.total, currency: item.totals.currency, status: item.status }));
    return newestFirst(this.rentals()).map(item => ({ id: item.id, number: item.rentalNo, userId: item.userId, companyId: item.companyId, date: item.createdAt.slice(0, 10), total: item.totalDue, currency: item.currency, status: item.status }));
  });
  readonly filtered = computed(() => {
    if (this.from() && this.to() && this.from() > this.to()) return [];
    return this.rows().filter(item => item.number.toLowerCase().includes(this.search().trim().toLowerCase()) &&
      (!this.company() || item.companyId === this.company()) && (!this.status() || item.status === this.status()) &&
      (!this.from() || item.date >= this.from()) && (!this.to() || item.date <= this.to()));
  });
  readonly totals = computed(() => Array.from(new Set(this.filtered().map(item => item.currency))).sort().map(currency => ({ currency, amount: this.filtered().filter(item => item.currency === currency).reduce((sum, item) => sum + item.total, 0) })));
  constructor() { void this.load(); }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try {
      const [orders, rentals] = await Promise.all([firstValueFrom(this.ordersRepository.list()), firstValueFrom(this.rentalsRepository.list())]);
      this.orders.set(orders); this.rentals.set(rentals);
    } catch { this.error.set('Could not load transactions. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
}
