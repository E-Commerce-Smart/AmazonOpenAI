// URL: /admin
// Platform-wide statistics.
// Data used: users, companies, products, services, orders, rentals, bookings
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { orderTrend, type TrendPeriod } from './order-trend';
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
  styleUrls: ['../../raghad-palette.scss', '../../admin-polish.scss', './dashboard-overview.scss'],
  template: `
    <section class="admin-page">
      <header class="admin-hero">
        <app-page-header title="Platform overview" subtitle="Everything happening on VELORA today." />
        <a class="export" routerLink="/admin/reports">Export report</a>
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
            <div class="panel-heading trend-heading"><h2 id="orders-trend-title">Orders trend</h2><div class="period-switch" role="group" aria-label="Orders chart period">
              @for (option of periods; track option.value) { <button type="button" [class.active]="period() === option.value" [attr.aria-pressed]="period() === option.value" (click)="period.set(option.value)">{{ option.label }}</button> }
            </div></div>
            <div class="orders-trend" role="list" aria-labelledby="orders-trend-title" aria-live="polite">
              @for (point of trend(); track point.key) {
                <div class="trend-column" role="listitem" [attr.aria-label]="point.fullLabel + ': ' + point.count + ' orders'">
                  <strong>{{ point.count }}</strong><div class="trend-track"><div class="trend-bar" [style.height.%]="point.count / trendMaximum() * 100"></div></div><span>{{ point.label }}</span>
                </div>
              }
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
  readonly period = signal<TrendPeriod>('month');
  readonly periods: { value: TrendPeriod; label: string }[] = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }];
  private readonly orderDates = signal<string[]>([]);
  private readonly chartDate = signal(new Date());
  readonly trend = computed(() => orderTrend(this.orderDates(), this.period(), this.chartDate()));
  readonly trendMaximum = computed(() => Math.max(1, ...this.trend().map(point => point.count)));
  readonly links = [
    { path: '/admin/users', title: 'Users' }, { path: '/admin/companies', title: 'Companies' }, { path: '/admin/categories', title: 'Categories' }, { path: '/admin/products', title: 'Products' },
    { path: '/admin/services-venues', title: 'Services and venues' }, 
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
      this.chartDate.set(new Date());
      this.orderDates.set(orders.map(order => order.createdAt));
      const paid = payments.filter(payment => payment.status === 'paid');
      this.revenue.set(Array.from(new Set(paid.map(payment => payment.currency))).map(currency => ({ currency, amount: paid.filter(payment => payment.currency === currency).reduce((sum, payment) => sum + payment.amount, 0) })));
    } catch { this.error.set('Could not load platform statistics. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
}
