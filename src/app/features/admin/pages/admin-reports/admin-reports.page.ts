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
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <app-page-header title="Reports and analytics" />
      <label>From <input type="date" #fromInput (change)="from.set(fromInput.value)" /></label>
      <label>To <input type="date" #toInput (change)="to.set(toInput.value)" /></label>
      @if (invalidRange()) { <p role="alert">End date must not precede start date.</p> }
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="false" (retry)="load()">
        <p>New users {{ newUsers() }} · New companies {{ newCompanies() }}</p>
        <p>Orders {{ visibleOrders().length }} · Rentals {{ visibleRentals().length }} · Bookings {{ visibleBookings().length }}</p>
        <h2>Paid revenue</h2>
        @for (total of revenue(); track total.currency) { <p>{{ total.amount }} {{ total.currency }}</p> } @empty { <p>No paid revenue in this range.</p> }
        <h2>Companies by transaction value</h2>
        <p>Transaction values include confirmed records; paid revenue is shown separately above.</p>
        <button type="button" (click)="exportCsv()" [disabled]="invalidRange() || companyTotals().length === 0">Export visible company totals</button>
        <table><thead><tr><th>Company</th><th>Currency</th><th>Value</th></tr></thead><tbody>
          @for (company of companyTotals(); track company.id + company.currency) { <tr><td>{{ company.name }}</td><td>{{ company.currency }}</td><td>{{ company.amount }}</td></tr> }
        </tbody></table>
        <h2>Bookings by kind</h2>
        <h2>Top products by units</h2>
        @for (product of topProducts(); track product.id) { <p>{{ product.name }} · sold {{ product.sold }} · rented {{ product.rented }}</p> }
        @empty { <p>No product activity in this range.</p> }
        @for (kind of bookingCounts(); track kind.kind) { <p>{{ kind.kind }}: {{ kind.count }}</p> }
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
  constructor() { void this.load(); }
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
