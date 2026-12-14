// URL: /seller/reports
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Booking } from '@data/models/booking.model';
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import type { Rental } from '@data/models/rental.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { addDays, revenueRows, revenueRowsToCsv, todayKey, type RevenueType } from '../../seller.logic';

type ReportCurrency = Order['totals']['currency'];

@Component({
  selector: 'app-financial-reports-page',
  styleUrls: ['../../seller-theme.scss', '../../seller-theme-polish.scss'],
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header title="Financial reports" subtitle="Review paid transactions for a selected period." />
      <section class="report-filters" aria-labelledby="report-filters-title">
        <div class="filter-head">
          <h2 id="report-filters-title">Report filters</h2>
          <div class="presets" aria-label="Quick date ranges">
            <button type="button" (click)="applyPreset(1)">Today</button>
            <button type="button" (click)="applyPreset(7)">Last 7 days</button>
            <button type="button" (click)="applyPreset(30)">Last 30 days</button>
          </div>
        </div>
        <form [formGroup]="rangeForm" (ngSubmit)="applyRange()" novalidate>
          <app-form-field label="From" [control]="rangeForm.controls.startDate" [required]="true">
            <input type="date" formControlName="startDate" />
          </app-form-field>
          <app-form-field label="To" [control]="rangeForm.controls.endDate" [required]="true">
            <input type="date" formControlName="endDate" />
          </app-form-field>
          <app-form-field label="Revenue type" [control]="rangeForm.controls.type">
            <select formControlName="type">
              <option value="all">All revenue</option>
              <option value="sales">Sales</option>
              <option value="rentals">Rentals</option>
              <option value="bookings">Bookings</option>
            </select>
          </app-form-field>
          <app-form-field label="Currency" [control]="rangeForm.controls.currency">
            <select formControlName="currency">
              @for (currency of currencies; track currency) { <option [value]="currency">{{ currency }}</option> }
            </select>
          </app-form-field>
          <button class="primary" type="submit">Apply filters</button>
        </form>
        @if (rangeForm.hasError('dateRange') && rangeForm.touched) {
          <p class="error" role="alert">The end date must be on or after the start date.</p>
        }
      </section>

      <section class="report" aria-labelledby="report-title">
        <div class="report-head">
          <div>
            <h2 id="report-title">{{ reportTitle() }}</h2>
            <p aria-live="polite">
              {{ activeRange().startDate | date:'mediumDate' }} – {{ activeRange().endDate | date:'mediumDate' }}
              · {{ activeRange().currency }}
            </p>
          </div>
          <button class="export" type="button" [disabled]="isLoading() || !!loadError() || rows().length === 0"
            (click)="exportCsv()">Export CSV</button>
        </div>
        <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="rows().length === 0"
          emptyTitle="No paid transactions" emptyMessage="Choose another period, revenue type, or currency." (retry)="load()">
          <div class="table-wrap">
            <table>
              <thead><tr>
                <th scope="col">Payment date</th>
                @if (activeRange().type === 'all' || activeRange().type === 'sales') { <th scope="col">Sales</th> }
                @if (activeRange().type === 'all' || activeRange().type === 'rentals') { <th scope="col">Rentals</th> }
                @if (activeRange().type === 'all' || activeRange().type === 'bookings') { <th scope="col">Bookings</th> }
                @if (activeRange().type === 'all') { <th scope="col">Total</th> }
              </tr></thead>
              <tbody>
                @for (row of rows(); track row.period) {
                  <tr>
                    <td>{{ row.period | date:'mediumDate' }}</td>
                    @if (activeRange().type === 'all' || activeRange().type === 'sales') { <td>{{ row.sales | currency:activeRange().currency }}</td> }
                    @if (activeRange().type === 'all' || activeRange().type === 'rentals') { <td>{{ row.rentals | currency:activeRange().currency }}</td> }
                    @if (activeRange().type === 'all' || activeRange().type === 'bookings') { <td>{{ row.bookings | currency:activeRange().currency }}</td> }
                    @if (activeRange().type === 'all') { <td><strong>{{ row.total | currency:activeRange().currency }}</strong></td> }
                  </tr>
                }
              </tbody>
              <tfoot><tr>
                <th scope="row">Period total</th>
                @if (activeRange().type === 'all' || activeRange().type === 'sales') { <td>{{ totals().sales | currency:activeRange().currency }}</td> }
                @if (activeRange().type === 'all' || activeRange().type === 'rentals') { <td>{{ totals().rentals | currency:activeRange().currency }}</td> }
                @if (activeRange().type === 'all' || activeRange().type === 'bookings') { <td>{{ totals().bookings | currency:activeRange().currency }}</td> }
                @if (activeRange().type === 'all') { <td>{{ totals().total | currency:activeRange().currency }}</td> }
              </tr></tfoot>
            </table>
          </div>
        </app-data-state>
      </section>
    </section>
  `,
  styles: `
    .page { max-width: 76rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .report-filters, .report { border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .report-filters { padding: var(--space-3); margin-block-end: var(--space-3); }
    .filter-head, .report-head { display: flex; justify-content: space-between; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
    .report-head { padding: var(--space-3); border-block-end: 1px solid var(--c-border); }
    .filter-head h2, .report-head h2 { margin: 0; font-size: 1.15rem; }
    .report-head p { margin: .25rem 0 0; color: var(--c-muted); font-size: .9rem; }
    .presets { display: flex; gap: .35rem; flex-wrap: wrap; }
    form { display: grid; grid-template-columns: repeat(2, minmax(9rem, 1fr)) minmax(9rem, 1fr) minmax(5rem, .55fr) auto;
      align-items: end; gap: var(--space-2); margin-block-start: var(--space-2); }
    form app-form-field { margin: 0; }
    form input, form select { width: 100%; min-width: 0; box-sizing: border-box; }
    .primary { color: var(--c-on-accent); background: var(--c-accent); border-color: transparent; }
    .error { margin-block-end: 0; color: var(--c-danger); }
    :host .table-wrap { border: 0; border-radius: 0 0 var(--radius) var(--radius); }
    table { width: 100%; border-collapse: collapse; }
    :host .table-wrap th:first-child, :host .table-wrap td:first-child { text-align: start; }
    :host .table-wrap :is(th, td) { white-space: nowrap; text-align: end; }
    tfoot { font-weight: 700; color: var(--c-accent); background: var(--c-accent-soft); }
    tfoot th, tfoot td { padding: .75rem .66rem; border-block-start: 1px solid var(--c-border); }
    @media (max-width: 67rem) { form { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 32rem) { form { grid-template-columns: 1fr; } }
  `,
})
export class FinancialReportsPage {
  private readonly auth = inject(AuthService);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly paymentsRepository = inject(PaymentsRepository);
  private readonly orders = signal<Order[]>([]);
  private readonly rentals = signal<Rental[]>([]);
  private readonly bookings = signal<Booking[]>([]);
  private readonly payments = signal<Payment[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly currencies: ReportCurrency[] = ['JOD', 'USD', 'EUR', 'SAR', 'AED'];

  private readonly defaultEnd = todayKey();
  private readonly defaultStart = addDays(this.defaultEnd, -29);
  readonly rangeForm = new FormGroup({
    startDate: new FormControl(this.defaultStart, { nonNullable: true, validators: [Validators.required] }),
    endDate: new FormControl(this.defaultEnd, { nonNullable: true, validators: [Validators.required] }),
    type: new FormControl<RevenueType>('all', { nonNullable: true }),
    currency: new FormControl<ReportCurrency>('JOD', { nonNullable: true }),
  }, {
    validators: [(form) => {
      const start = form.get('startDate')?.value;
      const end = form.get('endDate')?.value;
      return start && end && end < start ? { dateRange: true } : null;
    }],
  });

  readonly activeRange = signal(this.rangeForm.getRawValue());
  readonly reportTitle = computed(() => ({
    all: 'Revenue report', sales: 'Sales report', rentals: 'Rentals report', bookings: 'Bookings report',
  })[this.activeRange().type]);
  readonly rows = computed(() => {
    const { startDate, endDate, type, currency } = this.activeRange();
    return revenueRows(
      type === 'all' || type === 'sales' ? this.orders().filter((order) => order.totals.currency === currency) : [],
      type === 'all' || type === 'rentals' ? this.rentals().filter((rental) => rental.currency === currency) : [],
      type === 'all' || type === 'bookings' ? this.bookings().filter((booking) => booking.price.currency === currency) : [],
      this.payments(), startDate, endDate,
    );
  });
  readonly totals = computed(() => this.rows().reduce((totals, row) => ({
    sales: totals.sales + row.sales,
    rentals: totals.rentals + row.rentals,
    bookings: totals.bookings + row.bookings,
    total: totals.total + row.total,
  }), { sales: 0, rentals: 0, bookings: 0, total: 0 }));

  constructor() { void this.load(); }

  applyPreset(days: number): void {
    const endDate = todayKey();
    this.rangeForm.patchValue({ startDate: addDays(endDate, 1 - days), endDate });
    this.applyRange();
  }

  applyRange(): void {
    if (this.rangeForm.invalid) {
      this.rangeForm.markAllAsTouched();
      return;
    }
    this.activeRange.set(this.rangeForm.getRawValue());
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const companyId = this.auth.profile()?.companyId;
      if (!companyId) throw new Error('Missing company');
      const newestFirst = { companyId, sortBy: 'createdAt', order: 'desc' };
      const [orders, rentals, bookings, payments] = await Promise.all([
        firstValueFrom(this.ordersRepository.list(newestFirst)),
        firstValueFrom(this.rentalsRepository.list(newestFirst)),
        firstValueFrom(this.bookingsRepository.list(newestFirst)),
        firstValueFrom(this.paymentsRepository.list({ sortBy: 'createdAt', order: 'desc' })),
      ]);
      const targets = new Set([
        ...orders.map((order) => 'order:' + order.id),
        ...rentals.map((rental) => 'rental:' + rental.id),
        ...bookings.map((booking) => 'booking:' + booking.id),
      ]);

      this.orders.set(orders);
      this.rentals.set(rentals);
      this.bookings.set(bookings);
      this.payments.set(payments.filter((payment) => (payment.targets ?? []).some(
        (target) => targets.has(target.type + ':' + target.id),
      )));
    } catch {
      this.loadError.set('We could not load financial records. Please try again.');
    } finally {
      this.isLoading.set(false);
    }
  }

  exportCsv(): void {
    const rows = this.rows();
    if (this.isLoading() || this.loadError() || !rows.length) return;
    const { startDate, endDate, type, currency } = this.activeRange();
    const blob = new Blob([revenueRowsToCsv(rows, type)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = ['seller-report', type, currency, startDate, endDate].join('-') + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  }
}
