// Page #57   |   Owner: Raghad   |   URL: /admin/orders-rentals
// Monitor purchase and rental transactions.
// Data used: orders, rentals
// YOUR PROMPT: run  npm run task -- 57  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
import { Component, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '@core/auth/auth.service';
import { firstValueFrom } from 'rxjs';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';

interface TransactionRow { id: string; number: string; userId: string; companyId: string; date: string; total: number; currency: string; status: string; }

@Component({
  selector: 'app-admin-orders-rentals-page',
  imports: [RouterLink, ReactiveFormsModule, ConfirmDialogComponent, FormFieldComponent, DataStateComponent, PageHeaderComponent, StatusBadgeComponent],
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
                    <a [routerLink]="kind() === 'order' ? ['/shop/orders', item.id] : ['/rentals', item.id]" [attr.aria-label]="'Open details for ' + item.number">Open details</a>
                    <button class="primary" type="button" (click)="viewTransaction(item)" [attr.aria-label]="'View transaction ' + item.number">View transaction</button>
                    @if (kind() === 'order' && item.status === 'pending') {
                      <button class="danger-outline" type="button" (click)="requestCancellation(item.id)" [disabled]="isSaving()" [attr.aria-label]="'Cancel order ' + item.number">Cancel order</button>
                    }
                  </div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="transaction-totals">@for (total of totals(); track total.currency) { <p>Total <strong>{{ total.amount }} {{ total.currency }}</strong></p> }</div>
      </app-data-state>
      <dialog #transactionDialog class="transaction-dialog" aria-labelledby="transaction-title" (close)="selected.set(null)" (click)="$event.target === transactionDialog && transactionDialog.close()">
        @if (selected(); as item) {
          <header><div><p>TRANSACTION DETAILS</p><h2 id="transaction-title">{{ item.number }}</h2></div><button type="button" aria-label="Close transaction details" (click)="transactionDialog.close()">×</button></header>
          <app-status-badge [status]="item.status" />
          <dl><div><dt>Customer</dt><dd>{{ item.userId }}</dd></div><div><dt>Company</dt><dd>{{ item.companyId }}</dd></div><div><dt>Date</dt><dd>{{ item.date }}</dd></div><div><dt>Total</dt><dd>{{ item.total }} {{ item.currency }}</dd></div></dl>
          <button class="primary" type="button" (click)="transactionDialog.close()">Close details</button>
        }
      </dialog>
      @if (cancellingOrder()) {
        <section aria-label="Cancel order">
          <app-form-field label="Cancellation reason" [control]="reason"><textarea [formControl]="reason"></textarea></app-form-field>
          <button class="primary" type="button" (click)="confirmCancellation()" [disabled]="isSaving()">Continue cancellation</button>
          <button type="button" (click)="cancellingOrder.set(null)" [disabled]="isSaving()">Keep order</button>
        </section>
      }
      @if (actionError()) { <p role="alert">{{ actionError() }}</p> }
      <app-confirm-dialog [open]="askConfirmation()" title="Cancel pending order?" confirmLabel="Cancel order" [danger]="true" (confirmed)="cancelOrder()" (cancelled)="askConfirmation.set(false)" />

    </section>
  `,
})
export class AdminOrdersRentalsPage {
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly auth = inject(AuthService);
  @ViewChild('transactionDialog') private transactionDialog?: ElementRef<HTMLDialogElement>;
  readonly statusOptions = computed(() => this.kind() === 'order'
    ? ['pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'refunded']
    : ['requested', 'approved', 'rejected', 'delivered', 'active', 'returned', 'late', 'cancelled', 'completed']);
  viewTransaction(item: TransactionRow): void { this.selected.set(item); this.transactionDialog?.nativeElement.showModal(); }
  readonly selected = signal<TransactionRow | null>(null);
  readonly cancellingOrder = signal<Order | null>(null);
  readonly isSaving = signal(false);
  readonly askConfirmation = signal(false);
  readonly actionError = signal('');
  readonly reason = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(500), Validators.pattern(/\S/)] });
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
    if (this.kind() === 'order') return this.orders().map(item => ({ id: item.id, number: item.orderNo, userId: item.userId, companyId: item.companyId, date: item.createdAt.slice(0, 10), total: item.totals.total, currency: item.totals.currency, status: item.status }));
    return this.rentals().map(item => ({ id: item.id, number: item.rentalNo, userId: item.userId, companyId: item.companyId, date: item.createdAt.slice(0, 10), total: item.totalDue, currency: item.currency, status: item.status }));
  });
  readonly filtered = computed(() => {
    if (this.from() && this.to() && this.from() > this.to()) return [];
    return this.rows().filter(item => item.number.toLowerCase().includes(this.search().trim().toLowerCase()) &&
      (!this.company() || item.companyId === this.company()) && (!this.status() || item.status === this.status()) &&
      (!this.from() || item.date >= this.from()) && (!this.to() || item.date <= this.to()));
  });
  readonly totals = computed(() => Array.from(new Set(this.filtered().map(item => item.currency))).map(currency => ({ currency, amount: this.filtered().filter(item => item.currency === currency).reduce((sum, item) => sum + item.total, 0) })));
  constructor() { void this.load(); }
  requestCancellation(id: string): void {
    const order = this.orders().find(item => item.id === id && item.status === 'pending');
    if (!order || this.isSaving()) return;
    this.cancellingOrder.set(order); this.reason.reset(); this.actionError.set('');
  }
  confirmCancellation(): void {
    this.reason.markAsTouched();
    if (this.reason.valid && this.cancellingOrder()) this.askConfirmation.set(true);
  }
  async cancelOrder(): Promise<void> {
    const order = this.cancellingOrder();
    const userId = this.auth.profile()?.id;
    if (!order || !userId || !this.askConfirmation() || this.reason.invalid || this.isSaving()) return;
    this.askConfirmation.set(false); this.isSaving.set(true); this.actionError.set('');
    try {
      const latest = await firstValueFrom(this.ordersRepository.get(order.id));
      if (latest.status !== 'pending') { this.actionError.set('Only pending orders can be cancelled here. Reload the latest status.'); return; }
      const updated = await firstValueFrom(this.ordersRepository.update(order.id, {
        status: 'cancelled', notes: [latest.notes, 'Admin cancellation: ' + this.reason.value.trim()].filter(Boolean).join('\n'),
        statusHistory: [...(latest.statusHistory ?? []), { status: 'cancelled', byUserId: userId, at: new Date().toISOString() }],
      }));
      this.orders.update(items => items.map(item => item.id === updated.id ? updated : item));
      this.selected.set(null); this.cancellingOrder.set(null);
    } catch { this.actionError.set('Could not cancel order. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try {
      const [orders, rentals] = await Promise.all([firstValueFrom(this.ordersRepository.list()), firstValueFrom(this.rentalsRepository.list())]);
      this.orders.set(orders); this.rentals.set(rentals);
    } catch { this.error.set('Could not load transactions. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
}
