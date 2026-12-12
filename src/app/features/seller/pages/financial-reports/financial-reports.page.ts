// Page #49   |   Owner: Sara Alrjoub   |   URL: /seller/reports
import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { dateRange } from '@core/validation/validators';
import type { Booking } from '@data/models/booking.model';
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import type { Rental } from '@data/models/rental.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { addDays, revenueRows, revenueRowsToCsv, revenueSummary, todayKey } from '../../seller.logic';

@Component({
  selector: 'app-financial-reports-page',
  styleUrls: ['../../seller-theme.scss', '../../seller-theme-polish.scss'],
  imports: [CurrencyPipe, ReactiveFormsModule, AiSlot, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header title="Financial reports" subtitle="Paid sales, rentals, and bookings in one reliable report.">
        <button type="button" class="primary" [disabled]="rows().length === 0" (click)="exportCsv()">Export CSV</button>
      </app-page-header>
      <form class="filters" [formGroup]="rangeForm" (ngSubmit)="applyRange()" novalidate>
        <app-form-field label="From" [control]="rangeForm.controls.startDate" [required]="true"><input type="date" [formControl]="rangeForm.controls.startDate" /></app-form-field>
        <app-form-field label="To" [control]="rangeForm.controls.endDate" [required]="true"><input type="date" [formControl]="rangeForm.controls.endDate" /></app-form-field>
        <button type="submit">Apply range</button>
      </form>
      @if (rangeForm.hasError('dateRange') && rangeForm.touched) { <p class="error" role="alert">The end date must be after the start date.</p> }
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="recordsEmpty()" emptyTitle="No financial activity" emptyMessage="Paid transactions in your selected range will appear here." (retry)="load()">
        <div class="cards">
          <article><span>Sales</span><strong>{{ summary().sales | currency:'JOD':'symbol':'1.3-3' }}</strong></article>
          <article><span>Rental revenue</span><strong>{{ summary().rentals | currency:'JOD':'symbol':'1.3-3' }}</strong></article>
          <article><span>Booking revenue</span><strong>{{ summary().bookings | currency:'JOD':'symbol':'1.3-3' }}</strong></article>
          <article><span>Paid orders</span><strong>{{ summary().orderCount }}</strong></article>
          <article><span>Average order</span><strong>{{ summary().averageOrderValue | currency:'JOD':'symbol':'1.3-3' }}</strong></article>
        </div>
        <div class="split panel">
          <div><p class="eyebrow">Revenue mix</p><h2>{{ summary().total | currency:'JOD':'symbol':'1.3-3' }} total</h2></div>
          <div class="mix" aria-label="Revenue split"><span class="sales" [style.flex-grow]="barSize(summary().sales)"></span><span class="rentals" [style.flex-grow]="barSize(summary().rentals)"></span><span class="bookings" [style.flex-grow]="barSize(summary().bookings)"></span></div>
          <div class="legend"><span><i class="sales"></i>Sales</span><span><i class="rentals"></i>Rentals</span><span><i class="bookings"></i>Bookings</span></div>
          <app-ai-slot feature="seller-assistant" label="Explain these numbers" />
        </div>
        <section class="panel"><div class="panel-head"><div><p class="eyebrow">Daily breakdown</p><h2>Revenue ledger</h2></div><span>{{ rows().length }} active days</span></div>
          @if (rows().length === 0) { <p class="quiet">No paid records in this range.</p> }
          @else { <div class="table-wrap"><table><thead><tr><th>Date</th><th>Sales</th><th>Rentals</th><th>Bookings</th><th>Total</th></tr></thead><tbody>@for (row of rows(); track row.period) { <tr><td>{{ row.period }}</td><td>{{ row.sales | currency:'JOD':'symbol':'1.3-3' }}</td><td>{{ row.rentals | currency:'JOD':'symbol':'1.3-3' }}</td><td>{{ row.bookings | currency:'JOD':'symbol':'1.3-3' }}</td><td><strong>{{ row.total | currency:'JOD':'symbol':'1.3-3' }}</strong></td></tr> }</tbody></table></div> }
        </section>
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 76rem; margin: var(--space-4) auto; padding-inline: var(--space-3); } .filters { display: grid; grid-template-columns: 1fr 1fr auto; align-items: end; gap: var(--space-3); padding: var(--space-3); margin-block-end: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } .filters app-form-field { margin: 0; }
    .primary { color: var(--c-on-accent); background: var(--c-accent); border-color: transparent; } .error { color: var(--c-danger); }
    .cards { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--space-3); } .cards article, .panel { padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); box-shadow: var(--shadow); } .cards article { display: grid; gap: var(--space-2); border-block-start: 3px solid var(--c-accent); } .cards span, .eyebrow, .quiet { color: var(--c-muted); } .cards strong { font-size: 1.25rem; }
    .split { display: grid; grid-template-columns: 1fr 2fr; gap: var(--space-3); align-items: center; margin-block: var(--space-3); } h2, .eyebrow { margin: 0; } .eyebrow { font-size: .72rem; text-transform: uppercase; letter-spacing: .08em; } .mix { display: flex; height: 1.1rem; overflow: hidden; border-radius: 999px; background: var(--c-bg); } .mix span { min-width: .2rem; } .sales { background: var(--c-accent); } .rentals { background: var(--c-success); } .bookings { background: var(--c-warning); } .legend { display: flex; gap: var(--space-3); grid-column: 2; } .legend span { display: flex; align-items: center; gap: var(--space-1); } .legend i { width: .75rem; height: .75rem; border-radius: 50%; }
    .panel-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); } .table-wrap { overflow-x: auto; } table { width: 100%; border-collapse: collapse; margin-block-start: var(--space-2); } th, td { padding: .8rem; border-block-end: 1px solid var(--c-border); text-align: start; } th { color: var(--c-muted); font-size: .75rem; text-transform: uppercase; }
    @media (max-width: 62rem) { .cards { grid-template-columns: repeat(2, 1fr); } } @media (max-width: 42rem) { .filters, .split { grid-template-columns: 1fr; } .cards { grid-template-columns: 1fr; } .legend { grid-column: 1; } }
  `,
})
export class FinancialReportsPage {
  private readonly auth = inject(AuthService); private readonly ordersRepository = inject(OrdersRepository); private readonly rentalsRepository = inject(RentalsRepository); private readonly bookingsRepository = inject(BookingsRepository); private readonly paymentsRepository = inject(PaymentsRepository);
  readonly orders = signal<Order[]>([]); readonly rentals = signal<Rental[]>([]); readonly bookings = signal<Booking[]>([]); readonly payments = signal<Payment[]>([]); readonly isLoading = signal(true); readonly loadError = signal<string | null>(null);
  private readonly defaultEnd = todayKey(); private readonly defaultStart = addDays(this.defaultEnd, -29);
  readonly rangeForm = new FormGroup({ startDate: new FormControl(this.defaultStart, { nonNullable: true, validators: [Validators.required] }), endDate: new FormControl(this.defaultEnd, { nonNullable: true, validators: [Validators.required] }) }, { validators: [dateRange('startDate', 'endDate')] });
  readonly activeRange = signal({ startDate: this.defaultStart, endDate: this.defaultEnd });
  readonly summary = computed(() => revenueSummary(this.orders(), this.rentals(), this.bookings(), this.payments(), this.activeRange().startDate, this.activeRange().endDate));
  readonly rows = computed(() => revenueRows(this.orders(), this.rentals(), this.bookings(), this.payments(), this.activeRange().startDate, this.activeRange().endDate));
  readonly recordsEmpty = computed(() => this.orders().length + this.rentals().length + this.bookings().length + this.payments().length === 0);
  constructor() { void this.load(); }
  applyRange(): void { if (this.rangeForm.invalid) { this.rangeForm.markAllAsTouched(); return; } this.activeRange.set(this.rangeForm.getRawValue()); }
  barSize(value: number): number { return Math.max(value, value > 0 ? 1 : 0); }
  async load(): Promise<void> { this.isLoading.set(true); this.loadError.set(null); try { await this.auth.whenReady(); const companyId = this.auth.profile()?.companyId; if (!companyId) throw new Error('Missing company'); const newestFirst = { companyId, sortBy: 'createdAt', order: 'desc' }; const [orders, rentals, bookings, allPayments] = await Promise.all([firstValueFrom(this.ordersRepository.list(newestFirst)), firstValueFrom(this.rentalsRepository.list(newestFirst)), firstValueFrom(this.bookingsRepository.list(newestFirst)), firstValueFrom(this.paymentsRepository.list({ sortBy: 'createdAt', order: 'desc' }))]); const targetIds = new Set([...orders.map((row) => `order:${row.id}`), ...rentals.map((row) => `rental:${row.id}`), ...bookings.map((row) => `booking:${row.id}`)]); this.orders.set(orders); this.rentals.set(rentals); this.bookings.set(bookings); this.payments.set(allPayments.filter((payment) => (payment.targets ?? []).some((target) => targetIds.has(`${target.type}:${target.id}`)))); } catch { this.loadError.set('We could not load financial records. Please try again.'); } finally { this.isLoading.set(false); } }
  exportCsv(): void { const blob = new Blob([revenueRowsToCsv(this.rows())], { type: 'text/csv;charset=utf-8' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `seller-report-${this.activeRange().startDate}-${this.activeRange().endDate}.csv`; link.click(); URL.revokeObjectURL(url); }
}
