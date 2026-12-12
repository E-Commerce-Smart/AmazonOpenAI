// Page #41   |   Owner: Sara Alrjoub   |   URL: /seller
import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Booking } from '@data/models/booking.model';
import type { Order } from '@data/models/order.model';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { DataStateComponent, StatusBadgeComponent } from '@shared/ui';
import { todayKey } from '../../seller.logic';

type RevenuePeriod = 'week' | 'month' | 'year';
interface RevenuePoint { label: string; total: number; height: number; }
interface TopProduct { id: string; name: string; units: number; revenue: number; }
interface AttentionGroup { label: string; count: number; link: string; tone: 'gold' | 'mauve' | 'red'; }
interface AttentionItem { label: string; detail: string; status: string; link: string; }

@Component({
  selector: 'app-dashboard-home-page',
  styleUrls: ['../../seller-theme.scss'],
  imports: [CurrencyPipe, RouterLink, AiSlot, DataStateComponent, StatusBadgeComponent],
  template: `

    <section class="page">
      <header class="page-head">
        <div>
          <h1>Good morning@if (greetingName()) {, {{ greetingName() }}}</h1>
          <p>Here’s your business this month.</p>
        </div>
        <div class="head-actions">
          <app-ai-slot feature="seller-assistant" label="Ask the AI seller assistant" />
          <a class="add-product" routerLink="/seller/products">+ Add product</a>
        </div>
      </header>
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="allRecordsEmpty()" emptyTitle="Your dashboard is ready" emptyMessage="Add products and services to start seeing business insights." (retry)="load()">
        <div class="kpis">
          <article class="dark"><span>Sales revenue</span><strong>{{ salesRevenue() | currency:'JOD':'symbol':'1.0-0' }}</strong><small>Paid and fulfilled orders</small></article>
          <article><span>Rental revenue</span><strong>{{ rentalRevenue() | currency:'JOD':'symbol':'1.0-0' }}</strong><small>Active and completed rentals</small></article>
          <article><span>Active rentals</span><strong>{{ activeRentals() }}</strong><small>Currently holding stock</small></article>
          <article><span>Pending bookings</span><strong>{{ pendingBookings() }}</strong><small class="warn">Awaiting your decision</small></article>
          <article [class.alert]="lowStockProducts() > 0"><span>Low stock</span><strong>{{ lowStockProducts() }}</strong><small>Products with 3 units or fewer</small></article>
        </div>
        <div class="layout">
          <section class="panel chart-panel">
            <div class="panel-head"><h2>Revenue trend</h2><div class="segmented" aria-label="Revenue period">@for (period of periods; track period) { <button type="button" [class.active]="revenuePeriod() === period" (click)="revenuePeriod.set(period)">{{ period }}</button> }</div></div>
            <div class="chart" [attr.aria-label]="'Revenue chart by ' + revenuePeriod()">
              @for (point of revenuePoints(); track point.label) { <div class="bar-cell"><strong>{{ point.total | currency:'JOD':'symbol':'1.0-0' }}</strong><div class="bar" [style.height.%]="point.height"></div><span>{{ point.label }}</span></div> }
            </div>
          </section>
          <section class="panel attention">
            <div class="panel-head"><h2>Needs your attention</h2></div>
            @if (attentionItems().length === 0) { <p class="quiet">Everything is on track.</p> }
            @for (group of attentionGroups(); track group.label) { <a [routerLink]="group.link" [class]="'tone-' + group.tone"><span class="count">{{ group.count }}</span><strong>{{ group.label }}</strong><span class="arrow" aria-hidden="true">→</span></a> }
            @for (item of attentionItems(); track item.label + item.detail) { <a class="detail-row" [routerLink]="item.link"><div><strong>{{ item.label }}</strong><small>{{ item.detail }}</small></div><app-status-badge [status]="item.status" /></a> }
          </section>
        </div>
        <section class="panel">
          <div class="panel-head"><h2>Top products</h2><a routerLink="/seller/products">Manage products →</a></div>
          @if (topProducts().length === 0) { <p class="quiet">Product sales will appear here.</p> }
          @else { <div class="table-wrap"><table><thead><tr><th>Product</th><th>Units sold</th><th>Revenue</th></tr></thead><tbody>@for (product of topProducts(); track product.id) { <tr><td>{{ product.name }}</td><td>{{ product.units }}</td><td>{{ product.revenue | currency:'JOD':'symbol':'1.3-3' }}</td></tr> }</tbody></table></div> }
        </section>
        <section class="ai-card"><div><p class="eyebrow">Smart pricing</p><h2>Improve margins without guessing</h2><p>Review demand and availability before changing a price.</p></div><app-ai-slot feature="pricing-advisor" label="Get pricing suggestions" variant="filled" /></section>
      </app-data-state>
    </section>
  
  `,
  styles: `

    .page { max-width: 84rem; padding: 1.5rem 1.75rem 3rem; }
    .page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-block-end: 1.5rem; }
    .page-head h1 { margin: 0; font-size: var(--fs-2xl); line-height: 1.15; }
    .page-head p { margin: .25rem 0 0; color: var(--c-muted); }
    .head-actions { display: flex; align-items: center; gap: .75rem; }
    .add-product { padding: .8rem 1.3rem; border-radius: var(--radius); background: var(--c-accent); color: var(--c-on-accent); font-weight: 800; text-decoration: none; }
    .kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 1.1rem; }
    .kpis article { display: grid; gap: .3rem; padding: 1.2rem 1.3rem; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); }
    .kpis article.dark { background: var(--c-plum) !important; border-color: var(--c-plum) !important; }
    .kpis article.dark span { color: #e8dce3; } .kpis article.dark strong { color: var(--c-gold); } .kpis article.dark small { color: #7fd1a3; }
    .kpis span { color: var(--c-accent); font-size: var(--fs-sm); font-weight: 700; } .kpis small { color: var(--c-muted); font-size: var(--fs-sm); } .kpis small.warn { color: var(--c-warning); font-weight: 700; }
    .kpis strong { font-size: 2rem !important; line-height: 1.1; }
    .kpis article.alert strong { color: var(--c-danger); }
    .layout { display: grid; grid-template-columns: 1.65fr 1fr; gap: 1.25rem; margin-block: 1.25rem; }
    .panel { padding: 1.5rem; }
    .panel-head, .ai-card { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    .panel-head h2, .ai-card h2 { margin: 0; } .eyebrow { margin: 0; }
    .quiet { color: var(--c-muted); }
    .segmented { display: inline-flex; padding: .2rem; border-radius: var(--radius); background: var(--c-bg); } .segmented button { min-height: 2rem; border: 0; background: transparent; text-transform: capitalize; } .segmented button.active { color: var(--c-on-accent); background: var(--c-accent); }
    .chart { display: flex; align-items: flex-end; gap: 1rem; min-height: 16rem; padding-block-start: 1.5rem; border-block-end: 1px solid var(--c-border); }
    .bar-cell { display: grid; grid-template-rows: 1.5rem 1fr 1.5rem; align-items: end; justify-items: center; flex: 1; height: 14rem; min-width: 2.5rem; } .bar-cell strong { font-size: var(--fs-xs); color: var(--c-muted); }
    .bar { width: min(5.5rem, 90%); min-height: .25rem; border-radius: .5rem .5rem 0 0; background: var(--c-accent) !important; } .bar-cell span { font-size: var(--fs-xs); color: var(--c-muted); }
    .attention { display: grid; align-content: start; gap: .75rem; }
    .attention > a { display: flex; align-items: center; gap: .9rem; padding: .85rem 1rem; border-radius: var(--radius); color: var(--c-text); text-decoration: none; }
    .attention .count { display: grid; place-items: center; inline-size: 2rem; block-size: 2rem; border-radius: var(--radius); color: #fff; font-weight: 800; font-size: var(--fs-sm); }
    .attention .arrow { margin-inline-start: auto; }
    .tone-gold { background: var(--c-gold-soft); } .tone-gold .count { background: #9a5b13; }
    .tone-mauve { background: #f1e3ec; } .tone-mauve .count { background: var(--c-accent); }
    .tone-red { background: #fde7e4; } .tone-red .count { background: var(--c-danger); }
    .attention .detail-row { justify-content: space-between; padding: .5rem .25rem; border-block-end: 1px solid var(--c-border); border-radius: 0; } .attention small { display: block; color: var(--c-muted); }
    .table-wrap { overflow-x: auto; margin-block-start: .75rem; } table { width: 100%; border-collapse: collapse; } th, td { text-align: start; }
    .ai-card { padding: 1.5rem; margin-block-start: 1.25rem; background: var(--c-plum) !important; color: #e8dce3; } .ai-card h2 { color: var(--c-gold); } .ai-card p { margin-block: .3rem 0; color: #c9a7b7; }
    @media (max-width: 64rem) { .kpis { grid-template-columns: repeat(2, 1fr); } .layout { grid-template-columns: 1fr; } } @media (max-width: 38rem) { .kpis { grid-template-columns: 1fr; } .page-head, .panel-head, .ai-card { align-items: flex-start; flex-direction: column; } }
  
  `,
})
export class DashboardHomePage {
  private readonly auth = inject(AuthService); private readonly ordersRepository = inject(OrdersRepository); private readonly rentalsRepository = inject(RentalsRepository); private readonly bookingsRepository = inject(BookingsRepository); private readonly productsRepository = inject(ProductsRepository);
  readonly orders = signal<Order[]>([]); readonly rentals = signal<Rental[]>([]); readonly bookings = signal<Booking[]>([]); readonly products = signal<Product[]>([]);
  readonly isLoading = signal(true); readonly loadError = signal<string | null>(null); readonly revenuePeriod = signal<RevenuePeriod>('month'); readonly periods: RevenuePeriod[] = ['week', 'month', 'year'];
  readonly allRecordsEmpty = computed(() => this.orders().length + this.rentals().length + this.bookings().length + this.products().length === 0);
  readonly salesRevenue = computed(() => this.orders().filter((o) => !['pending', 'cancelled', 'refunded'].includes(o.status) && !!o.paymentId).reduce((sum, o) => sum + o.totals.total, 0));
  readonly rentalRevenue = computed(() => this.rentals().filter((r) => ['approved', 'delivered', 'active', 'returned', 'completed'].includes(r.status) && !!r.paymentId).reduce((sum, r) => sum + r.rentCost, 0));
  readonly activeRentals = computed(() => this.rentals().filter((r) => ['approved', 'delivered', 'active', 'late'].includes(r.status)).length);
  readonly pendingBookings = computed(() => this.bookings().filter((b) => b.status === 'pending').length);
  readonly lowStockProducts = computed(() => this.products().filter((p) => p.quantity.total - p.quantity.sold <= 3).length);
  readonly topProducts = computed<TopProduct[]>(() => {
    const totals = new Map<string, TopProduct>(); for (const order of this.orders().filter((o) => !['cancelled', 'refunded'].includes(o.status))) for (const item of order.items) { const row = totals.get(item.productId) ?? { id: item.productId, name: item.name, units: 0, revenue: 0 }; row.units += item.quantity; row.revenue += item.lineTotal; totals.set(item.productId, row); }
    return [...totals.values()].sort((a, b) => b.units - a.units).slice(0, 5);
  });
  readonly attentionItems = computed<AttentionItem[]>(() => {
    const items: AttentionItem[] = []; for (const rental of this.rentals().filter((r) => r.status === 'requested').slice(0, 3)) items.push({ label: 'Rental approval', detail: rental.product.name, status: rental.status, link: '/seller/rentals' });
    for (const booking of this.bookings().filter((b) => b.status === 'pending').slice(0, 3)) items.push({ label: 'Booking request', detail: booking.refName, status: booking.status, link: '/seller/bookings' });
    for (const rental of this.rentals().filter((r) => ['delivered', 'active'].includes(r.status) && r.endDate < todayKey()).slice(0, 3)) items.push({ label: 'Late return', detail: rental.product.name, status: 'late', link: '/seller/rentals' }); return items.slice(0, 6);
  });
  readonly greetingName = computed(() => this.auth.profile()?.displayName ?? '');
  /** One coloured row per kind of task, with how many there are (the single rows stay listed below). */
  readonly attentionGroups = computed<AttentionGroup[]>(() => {
    const groups: AttentionGroup[] = [];
    const tones = { 'Rental approval': 'gold', 'Booking request': 'mauve', 'Late return': 'red' } as const;
    for (const item of this.attentionItems()) {
      const existing = groups.find((group) => group.label === item.label);
      if (existing) existing.count += 1;
      else groups.push({ label: item.label, count: 1, link: item.link, tone: tones[item.label as keyof typeof tones] ?? 'mauve' });
    }
    return groups;
  });
  readonly revenuePoints = computed<RevenuePoint[]>(() => this.buildRevenuePoints(this.revenuePeriod()));

  constructor() { void this.load(); }
  async load(): Promise<void> { this.isLoading.set(true); this.loadError.set(null); try { await this.auth.whenReady(); const companyId = this.auth.profile()?.companyId; if (!companyId) throw new Error('Missing company'); const newestFirst = { companyId, sortBy: 'createdAt', order: 'desc' }; const [orders, rentals, bookings, products] = await Promise.all([firstValueFrom(this.ordersRepository.list(newestFirst)), firstValueFrom(this.rentalsRepository.list(newestFirst)), firstValueFrom(this.bookingsRepository.list(newestFirst)), firstValueFrom(this.productsRepository.list(newestFirst))]); this.orders.set(orders); this.rentals.set(rentals); this.bookings.set(bookings); this.products.set(products); } catch { this.loadError.set('We could not load the seller dashboard. Please try again.'); } finally { this.isLoading.set(false); } }
  private buildRevenuePoints(period: RevenuePeriod): RevenuePoint[] { const count = period === 'week' ? 7 : 6; const now = new Date(); const values: Array<{ label: string; total: number }> = []; for (let index = count - 1; index >= 0; index--) { const start = new Date(now); if (period === 'week') start.setDate(now.getDate() - index); else if (period === 'month') start.setMonth(now.getMonth() - index, 1); else start.setFullYear(now.getFullYear() - index, 0, 1); const key = period === 'week' ? start.toISOString().slice(0, 10) : period === 'month' ? start.toISOString().slice(0, 7) : String(start.getFullYear()); const label = period === 'week' ? start.toLocaleDateString(undefined, { weekday: 'short' }) : period === 'month' ? start.toLocaleDateString(undefined, { month: 'short' }) : String(start.getFullYear()); const orderRevenue = this.orders().filter((o) => o.createdAt.startsWith(key) && !['pending', 'cancelled', 'refunded'].includes(o.status)).reduce((sum, o) => sum + o.totals.total, 0); const rentalRevenue = this.rentals().filter((r) => r.createdAt.startsWith(key) && !['requested', 'rejected', 'cancelled'].includes(r.status)).reduce((sum, r) => sum + r.rentCost, 0); values.push({ label, total: orderRevenue + rentalRevenue }); } const maximum = Math.max(1, ...values.map((value) => value.total)); return values.map((value) => ({ ...value, height: Math.max(3, Math.round(value.total / maximum * 100)) })); }
}
