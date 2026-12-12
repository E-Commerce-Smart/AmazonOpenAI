// Page #59   |   Owner: Raghad   |   URL: /admin/reports
// Platform performance reports (company/provider/admin reports on everything).
// Data used: users, companies, orders, rentals, bookings, products
// YOUR PROMPT: run  npm run task -- 59  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import type { Booking } from '@data/models/booking.model';
import type { User } from '@data/models/user.model';
import type { Company } from '@data/models/company.model';
import type { Payment } from '@data/models/payment.model';
import { UsersRepository } from '@data/repositories/users.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { DataStateComponent, PageHeaderComponent } from '@shared/ui';

export function csvCell(value: string | number): string {
  const text = String(value);
  const safe = /^[=+@\-\t\r]/.test(text) ? "'" + text : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}

@Component({
  selector: 'app-admin-reports-page',
  imports: [DataStateComponent, PageHeaderComponent],
  styleUrls: ['../../raghad-palette.scss', '../../admin-polish.scss', './reports-layout.scss'],
  template: `
    <section class="admin-page">
      <header class="admin-hero">
        <p class="eyebrow">ADMINISTRATION <span aria-hidden="true">✦</span> Insights and performance</p>
        <app-page-header title="Reports and analytics" subtitle="Turn marketplace activity into a clearer picture of growth." />
      </header>
      <form class="filters date-range" (submit)="$event.preventDefault(); applyRange()">
        <h2>Date range</h2>
        <label>From <input type="date" #fromInput [value]="draftFrom()" (input)="draftFrom.set(fromInput.value)" /></label>
        <label>To <input type="date" #toInput [value]="draftTo()" (input)="draftTo.set(toInput.value)" /></label>
        <button class="primary" type="submit" [disabled]="invalidDraftRange()">Apply</button>
      </form>
      @if (invalidRange() || invalidDraftRange()) { <p role="alert">End date must not precede start date.</p> }
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="false" (retry)="load()">
        <div class="stat-grid">
          <article class="stat-card"><h2>New users</h2><p class="stat-value">{{ newUsers() }}</p></article>
          <article class="stat-card"><h2>New companies</h2><p class="stat-value">{{ newCompanies() }}</p></article>
          <article class="stat-card"><h2>Orders</h2><p class="stat-value">{{ visibleOrders().length }}</p></article>
          <article class="stat-card"><h2>Rentals</h2><p class="stat-value">{{ visibleRentals().length }}</p></article>
          <article class="stat-card"><h2>Bookings</h2><p class="stat-value">{{ visibleBookings().length }}</p></article>
        </div>
        <div class="overview-grid summary-grid">
          <section class="panel revenue-panel">
            <h2>Paid revenue</h2>
            @for (total of revenue(); track total.currency) { <p class="revenue-value">{{ total.amount }} <span>{{ total.currency }}</span></p> }
            @empty { <p class="empty-note">No paid revenue in this range.</p> }
          </section>
          <section class="panel"><h2>Bookings by kind</h2>
            <div class="booking-bars">
              @for (kind of bookingCounts(); track kind.kind) {
                <div class="booking-row"><span>{{ kind.kind }}</span><div class="bar-track"><div class="bar-fill" [style.width.%]="kind.count / maxBookingCount() * 100"></div></div><strong>{{ kind.count }}</strong></div>
              }
            </div>
          </section>
        </div>
        <section class="panel companies-panel">
          <div class="company-heading"><div><h2>Companies by transaction value</h2><p class="section-note">Transaction values include confirmed records; paid revenue is shown separately above.</p></div>
          <button class="outline" type="button" (click)="exportCsv()" [disabled]="invalidRange() || companyTotals().length === 0">Export visible company totals</button></div>
          <div class="table-scroll" role="region" aria-label="Company transaction values" tabindex="0"><table><thead><tr><th scope="col">Company</th><th scope="col">Currency</th><th scope="col">Value</th></tr></thead><tbody>
            @for (company of companyTotals(); track company.id + company.currency) { <tr><td>{{ company.name }}</td><td>{{ company.currency }}</td><td>{{ company.amount }}</td></tr> }
            @empty { <tr><td colspan="3" class="empty-note">No company transactions in this range.</td></tr> }
          </tbody></table></div>
        </section>
        <div class="overview-grid detail-grid">
          <section class="panel"><h2>Top products by units</h2>
            <div class="product-list">
              @for (product of topProducts(); track product.id) {
                <div class="product-row"><strong>{{ product.name }}</strong><span>sold: {{ product.sold }} · rented: {{ product.rented }}</span><div class="bar-track"><div class="bar-fill" [style.width.%]="(product.sold + product.rented) / maxProductUnits() * 100"></div></div></div>
              } @empty { <p class="empty-note">No product activity in this range.</p> }
            </div>
          </section>
          <section class="panel"><h2>Orders by month</h2>
            <div class="monthly-chart">
              @for (month of monthlyOrders(); track month.month) {
                <div class="month-column"><strong>{{ month.count }}</strong><div class="column-track"><div class="column-fill" [style.height.%]="month.count / maxMonthlyCount() * 100"></div></div><span>{{ month.month }}</span></div>
              } @empty { <p class="empty-note">No orders in this range.</p> }
            </div>
          </section>
        </div>
      </app-data-state>

    </section>
  `,
})
export class AdminReportsPage {
  private readonly usersRepository = inject(UsersRepository);
  private readonly companiesRepository = inject(CompaniesRepository);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly paymentsRepository = inject(PaymentsRepository);
  readonly users = signal<User[]>([]);
  readonly companies = signal<Company[]>([]);
  readonly orders = signal<Order[]>([]);
  readonly rentals = signal<Rental[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly payments = signal<Payment[]>([]);
  readonly draftFrom = signal('');
  readonly draftTo = signal('');
  readonly invalidDraftRange = computed(() => !!this.draftFrom() && !!this.draftTo() && this.draftFrom() > this.draftTo());
  readonly from = signal('');
  readonly to = signal('');
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly invalidRange = computed(() => !!this.from() && !!this.to() && this.from() > this.to());
  readonly newUsers = computed(() => this.users().filter(item => this.inRange(item.createdAt)).length);
  readonly newCompanies = computed(() => this.companies().filter(item => this.inRange(item.createdAt)).length);
  readonly visibleOrders = computed(() => this.orders().filter(item => this.inRange(item.createdAt)));
  readonly visibleRentals = computed(() => this.rentals().filter(item => this.inRange(item.createdAt)));
  readonly visibleBookings = computed(() => this.bookings().filter(item => this.inRange(item.createdAt)));
  readonly revenue = computed(() => {
    const payments = this.payments().filter(payment => payment.status === 'paid' && this.inRange(payment.paidAt ?? payment.createdAt));
    return Array.from(new Set(payments.map(payment => payment.currency))).map(currency => ({ currency, amount: payments.filter(payment => payment.currency === currency).reduce((sum, payment) => sum + payment.amount, 0) }));
  });
  readonly companyTotals = computed(() => {
    const rows = [
      ...this.visibleOrders().filter(item => !['pending', 'cancelled', 'refunded'].includes(item.status)).map(item => ({ id: item.companyId, currency: item.totals.currency, amount: item.totals.total })),
      ...this.visibleRentals().filter(item => !['requested', 'rejected', 'cancelled'].includes(item.status)).map(item => ({ id: item.companyId, currency: item.currency, amount: item.totalDue })),
    ];
    const totals = new Map<string, { id: string; name: string; currency: string; amount: number }>();
    for (const row of rows) {
      const key = row.id + ':' + row.currency;
      const total = totals.get(key) ?? { ...row, name: this.companies().find(company => company.id === row.id)?.name ?? row.id, amount: 0 };
      total.amount += row.amount; totals.set(key, total);
    }
    return Array.from(totals.values()).sort((first, second) => second.amount - first.amount);
  });
  readonly bookingCounts = computed(() => ['service', 'venue', 'catering'].map(kind => ({ kind, count: this.visibleBookings().filter(booking => booking.kind === kind).length })));
  readonly topProducts = computed(() => {
    const totals = new Map<string, { id: string; name: string; sold: number; rented: number }>();
    for (const order of this.visibleOrders().filter(item => !['pending', 'cancelled', 'refunded'].includes(item.status))) {
      for (const item of order.items ?? []) {
        const total = totals.get(item.productId) ?? { id: item.productId, name: item.name, sold: 0, rented: 0 };
        total.sold += item.quantity; totals.set(item.productId, total);
      }
    }
    for (const rental of this.visibleRentals().filter(item => !['requested', 'rejected', 'cancelled'].includes(item.status))) {
      const total = totals.get(rental.productId) ?? { id: rental.productId, name: rental.product.name, sold: 0, rented: 0 };
      total.rented += rental.quantity; totals.set(rental.productId, total);
    }
    return Array.from(totals.values()).sort((first, second) => second.sold + second.rented - first.sold - first.rented);
  });
  readonly maxBookingCount = computed(() => Math.max(1, ...this.bookingCounts().map(item => item.count)));
  readonly maxProductUnits = computed(() => Math.max(1, ...this.topProducts().map(item => item.sold + item.rented)));
  readonly monthlyOrders = computed(() => {
    const months = new Map<string, number>();
    for (const order of this.visibleOrders()) {
      const month = order.createdAt.slice(0, 7);
      months.set(month, (months.get(month) ?? 0) + 1);
    }
    return Array.from(months, ([month, count]) => ({ month, count })).sort((first, second) => first.month.localeCompare(second.month));
  });
  readonly maxMonthlyCount = computed(() => Math.max(1, ...this.monthlyOrders().map(item => item.count)));
  constructor() { void this.load(); }
  applyRange(): void {
    if (this.invalidDraftRange()) return;
    this.from.set(this.draftFrom());
    this.to.set(this.draftTo());
  }
  inRange(timestamp: string): boolean {
    const date = timestamp.slice(0, 10);
    return !this.invalidRange() && (!this.from() || date >= this.from()) && (!this.to() || date <= this.to());
  }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try {
      const [users, companies, orders, rentals, bookings, payments] = await Promise.all([
        firstValueFrom(this.usersRepository.list()), firstValueFrom(this.companiesRepository.list()), firstValueFrom(this.ordersRepository.list()),
        firstValueFrom(this.rentalsRepository.list()), firstValueFrom(this.bookingsRepository.list()), firstValueFrom(this.paymentsRepository.list()),
      ]);
      this.users.set(users); this.companies.set(companies); this.orders.set(orders); this.rentals.set(rentals); this.bookings.set(bookings); this.payments.set(payments);
    } catch { this.error.set('Could not load reports. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
  exportCsv(): void {
    if (this.invalidRange()) return;
    const rows = [['Company', 'Currency', 'Value'], ...this.companyTotals().map(row => [row.name, row.currency, row.amount])];
    const content = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'company-report.csv'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
