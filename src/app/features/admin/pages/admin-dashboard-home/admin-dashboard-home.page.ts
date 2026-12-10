// Page #51   |   Owner: Raghad   |   URL: /admin
// Platform-wide statistics.
// Data used: users, companies, products, services, orders, rentals, bookings
// YOUR PROMPT: run  npm run task -- 51  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { UsersRepository } from '@data/repositories/users.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { DataStateComponent, PageHeaderComponent } from '@shared/ui';

@Component({
  selector: 'app-admin-dashboard-home-page',
  imports: [RouterLink, DataStateComponent, PageHeaderComponent],
  styleUrls: ['../../raghad-palette.scss', './dashboard-overview.scss'],
  template: `
    <section class="admin-page">
      <header class="admin-hero">
        <p class="eyebrow">ADMINISTRATION <span aria-hidden="true">✦</span> Platform overview</p>
        <app-page-header title="Admin dashboard" subtitle="A thoughtful overview of your marketplace, all in one place." />
      </header>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="counts().length === 0" (retry)="load()">
        <div class="stat-grid">
          @for (card of counts(); track card.label) {
            <article class="stat-card"><h2>{{ card.label }}</h2><p class="stat-value">{{ card.count }}</p><p class="stat-note">Platform total</p></article>
          }
          <article class="stat-card revenue-card">
            <h2>Paid revenue</h2>
            @for (total of revenue(); track total.currency) {
              <p class="stat-value"><small>{{ total.currency }}</small> {{ total.amount }}</p>
            } @empty { <p class="stat-note">No paid revenue yet.</p> }
            <p class="stat-note">Completed payments</p>
          </article>
        </div>
        <div class="overview-grid">
          <section class="panel monthly-panel">
            <div class="panel-heading"><div><p class="section-kicker">PERFORMANCE</p><h2>Orders by month</h2></div><a routerLink="/admin/reports">View reports →</a></div>
            <div class="monthly-orders">
              @for (month of months(); track month.month) {
                <div class="month-column">
                  <strong>{{ month.count }}</strong>
                  <div class="bar-track"><div class="month-bar" [style.height.%]="month.count / maxMonthlyCount() * 100"></div></div>
                  <span>{{ month.month }}</span>
                </div>
              } @empty { <p class="empty-note">No orders yet.</p> }
            </div>
          </section>
          <section class="panel attention-panel">
            <div class="panel-heading"><div><p class="section-kicker">ACTION CENTRE</p><h2>Needs attention</h2></div><span class="attention-count">{{ pendingCompanies().length }}</span></div>
            <p class="empty-note">Pending company approvals</p>
            <ul class="pending-list">
              @for (company of pendingCompanies(); track company.id) {
                <li><a routerLink="/admin/companies">{{ company.name }}<span aria-hidden="true">↗</span></a></li>
              } @empty { <li class="empty-note">No pending companies. Everything is on track.</li> }
            </ul>
          </section>
        </div>
        <section class="panel access-panel">
          <div class="panel-heading"><div><p class="section-kicker">WORKSPACE</p><h2>Manage your platform</h2></div></div>
          <nav class="quick-links" aria-label="Quick access">@for (link of links; track link.path) { <a [routerLink]="link.path">{{ link.title }} <span aria-hidden="true">↗</span></a> }</nav>
        </section>
        <section class="panel insights-panel">
          <div><p class="section-kicker">PLATFORM INSIGHTS</p><h2>A closer look at your marketplace</h2><p class="empty-note">Review performance, bookings, and revenue in your reports.</p></div>
          <a class="insights-link" routerLink="/admin/reports">Explore reports →</a>
        </section>
      </app-data-state>
    </section>
  `,
})
export class AdminDashboardHomePage {
  private readonly users = inject(UsersRepository);
  private readonly companies = inject(CompaniesRepository);
  private readonly products = inject(ProductsRepository);
  private readonly services = inject(ServicesRepository);
  private readonly orders = inject(OrdersRepository);
  private readonly rentals = inject(RentalsRepository);
  private readonly bookings = inject(BookingsRepository);
  private readonly payments = inject(PaymentsRepository);
  readonly revenue = signal<{ currency: string; amount: number }[]>([]);
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly counts = signal<{ label: string; count: number }[]>([]);
  readonly pendingCompanies = signal<{ id: string; name: string }[]>([]);
  readonly months = signal<{ month: string; count: number }[]>([]);
  readonly maxMonthlyCount = signal(1);
  readonly links = [
    { path: '/admin/users', title: 'Users' }, { path: '/admin/companies', title: 'Companies' }, { path: '/admin/products', title: 'Products' },
    { path: '/admin/services-venues', title: 'Services and venues' }, { path: '/admin/categories', title: 'Categories' },
    { path: '/admin/orders-rentals', title: 'Orders and rentals' }, { path: '/admin/bookings', title: 'Bookings' }, { path: '/admin/reports', title: 'Reports' },
  ];
  constructor() { void this.load(); }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try {
      const [users, companies, products, services, orders, rentals, bookings, payments] = await Promise.all([
        firstValueFrom(this.users.list()), firstValueFrom(this.companies.list()), firstValueFrom(this.products.list()), firstValueFrom(this.services.list()),
        firstValueFrom(this.orders.list()), firstValueFrom(this.rentals.list()), firstValueFrom(this.bookings.list()),
        firstValueFrom(this.payments.list()),
      ]);
      this.counts.set([{ label: 'Users', count: users.length }, { label: 'Companies', count: companies.length }, { label: 'Products', count: products.length }, { label: 'Services', count: services.length }, { label: 'Orders', count: orders.length }, { label: 'Rentals', count: rentals.length }, { label: 'Bookings', count: bookings.length }]);
      this.pendingCompanies.set(companies.filter(company => company.status === 'pending').sort((first, second) => second.createdAt.localeCompare(first.createdAt)).slice(0, 5));
      const monthCounts = new Map<string, number>();
      for (const order of orders) { const month = order.createdAt.slice(0, 7); monthCounts.set(month, (monthCounts.get(month) ?? 0) + 1); }
      this.months.set(Array.from(monthCounts, ([month, count]) => ({ month, count })).sort((first, second) => first.month.localeCompare(second.month)));
      this.maxMonthlyCount.set(Math.max(1, ...monthCounts.values()));
      const paid = payments.filter(payment => payment.status === 'paid');
      this.revenue.set(Array.from(new Set(paid.map(payment => payment.currency))).map(currency => ({ currency, amount: paid.filter(payment => payment.currency === currency).reduce((sum, payment) => sum + payment.amount, 0) })));
    } catch { this.error.set('Could not load platform statistics. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
}
