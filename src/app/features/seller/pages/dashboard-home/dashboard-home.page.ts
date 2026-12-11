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
import { DataStateComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { todayKey } from '../../seller.logic';

type RevenuePeriod = 'week' | 'month' | 'year';
interface RevenuePoint { label: string; total: number; height: number; }
interface TopProduct { id: string; name: string; units: number; revenue: number; }
interface AttentionItem { label: string; detail: string; status: string; link: string; }

@Component({
  selector: 'app-dashboard-home-page',
  styleUrls: ['../../seller-theme.scss'],
  imports: [CurrencyPipe, RouterLink, AiSlot, DataStateComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Seller dashboard" subtitle="A clear view of sales, rentals, bookings, and stock.">
        <app-ai-slot feature="seller-assistant" label="Ask the AI seller assistant" />
      </app-page-header>
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="allRecordsEmpty()" emptyTitle="Your dashboard is ready" emptyMessage="Add products and services to start seeing business insights." (retry)="load()">
        <div class="kpis">
          <article><span>Sales revenue</span><strong>{{ salesRevenue() | currency:'JOD':'symbol':'1.3-3' }}</strong><small>Paid and fulfilled orders</small></article>
          <article><span>Rental revenue</span><strong>{{ rentalRevenue() | currency:'JOD':'symbol':'1.3-3' }}</strong><small>Active and completed rentals</small></article>
          <article><span>Active rentals</span><strong>{{ activeRentals() }}</strong><small>Currently holding stock</small></article>
          <article><span>Pending bookings</span><strong>{{ pendingBookings() }}</strong><small>Awaiting your decision</small></article>
          <article [class.alert]="lowStockProducts() > 0"><span>Low stock</span><strong>{{ lowStockProducts() }}</strong><small>Products with 3 units or fewer</small></article>
        </div>
        <div class="layout">
          <section class="panel chart-panel">
            <div class="panel-head"><div><p class="eyebrow">Performance</p><h2>Revenue trend</h2></div><div class="segmented" aria-label="Revenue period">@for (period of periods; track period) { <button type="button" [class.active]="revenuePeriod() === period" (click)="revenuePeriod.set(period)">{{ period }}</button> }</div></div>
            <div class="chart" [attr.aria-label]="'Revenue chart by ' + revenuePeriod()">
              @for (point of revenuePoints(); track point.label) { <div class="bar-cell"><strong>{{ point.total | currency:'JOD':'symbol':'1.0-0' }}</strong><div class="bar" [style.height.%]="point.height"></div><span>{{ point.label }}</span></div> }
            </div>
          </section>
          <section class="panel attention">
            <div class="panel-head"><div><p class="eyebrow">Action centre</p><h2>Needs attention</h2></div><span class="pill">{{ attentionItems().length }}</span></div>
            @if (attentionItems().length === 0) { <p class="quiet">Everything is on track.</p> }
            @for (item of attentionItems(); track item.label + item.detail) { <a [routerLink]="item.link"><div><strong>{{ item.label }}</strong><small>{{ item.detail }}</small></div><app-status-badge [status]="item.status" /></a> }
          </section>
        </div>
        <section class="panel">
          <div class="panel-head"><div><p class="eyebrow">Customer demand</p><h2>Top products</h2></div><a routerLink="/seller/products">Manage products →</a></div>
          @if (topProducts().length === 0) { <p class="quiet">Product sales will appear here.</p> }
          @else { <div class="table-wrap"><table><thead><tr><th>Product</th><th>Units sold</th><th>Revenue</th></tr></thead><tbody>@for (product of topProducts(); track product.id) { <tr><td>{{ product.name }}</td><td>{{ product.units }}</td><td>{{ product.revenue | currency:'JOD':'symbol':'1.3-3' }}</td></tr> }</tbody></table></div> }
        </section>
        <section class="ai-card"><div><p class="eyebrow">Smart pricing</p><h2>Improve margins without guessing</h2><p>Review demand and availability before changing a price.</p></div><app-ai-slot feature="pricing-advisor" label="Get pricing suggestions" /></section>
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: var(--width-content); margin: var(--space-4) auto; padding-inline: var(--gutter); } .kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--space-3); } .kpis article, .panel, .ai-card { border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); box-shadow: var(--shadow); } .kpis article { display: grid; gap: .35rem; padding: var(--space-3); border-block-start: 3px solid var(--c-accent); } .kpis article.alert { border-block-start-color: var(--c-warning); } .kpis span, small, .eyebrow, .quiet { color: var(--c-muted); } .kpis strong { font-size: 1.35rem; }
    .layout { display: grid; grid-template-columns: 1.65fr 1fr; gap: var(--space-3); margin-block: var(--space-3); } .panel { padding: var(--space-3); } .panel-head, .ai-card { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); } h2, .eyebrow { margin: 0; } .eyebrow { font-size: .72rem; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; }
    .segmented { display: inline-flex; padding: .2rem; border-radius: 999px; background: var(--c-bg); } .segmented button { border: 0; background: transparent; text-transform: capitalize; } .segmented button.active { color: var(--c-on-accent); background: var(--c-accent); }
    .chart { display: flex; align-items: flex-end; gap: var(--space-2); min-height: 16rem; padding-block-start: var(--space-4); } .bar-cell { display: grid; grid-template-rows: 1.5rem 1fr 1.5rem; align-items: end; justify-items: center; flex: 1; height: 13rem; min-width: 2.5rem; } .bar-cell strong { font-size: .68rem; color: var(--c-muted); } .bar { width: min(2.4rem, 72%); min-height: .25rem; border-radius: .45rem .45rem 0 0; background: linear-gradient(180deg, var(--c-accent), color-mix(in srgb, var(--c-accent) 60%, var(--c-success))); } .bar-cell span { font-size: .72rem; color: var(--c-muted); }
    .pill { min-width: 2rem; padding: .25rem .65rem; border-radius: 999px; text-align: center; background: var(--c-accent-soft); color: var(--c-accent); font-weight: 700; } .attention a { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); padding-block: var(--space-2); border-block-end: 1px solid var(--c-border); color: inherit; text-decoration: none; } .attention small { display: block; margin-block-start: .2rem; }
    .table-wrap { overflow-x: auto; } table { width: 100%; border-collapse: collapse; margin-block-start: var(--space-2); } th, td { padding: .75rem; border-block-end: 1px solid var(--c-border); text-align: start; } th { color: var(--c-muted); font-size: .75rem; text-transform: uppercase; }
    .ai-card { padding: var(--space-4); margin-block-start: var(--space-3); background: linear-gradient(135deg, var(--c-accent-soft), var(--c-surface)); } .ai-card p { margin-block: .3rem 0; color: var(--c-muted); }
    @media (max-width: 64rem) { .kpis { grid-template-columns: repeat(2, 1fr); } .layout { grid-template-columns: 1fr; } } @media (max-width: 38rem) { .kpis { grid-template-columns: 1fr; } .panel-head, .ai-card { align-items: flex-start; flex-direction: column; } }
    /* VELORA look (design layer): later rules win over the older ones above */
    .kpis article, .panel, .ai-card { border-color: var(--c-card-border); border-radius: calc(var(--radius) * 1.5); box-shadow: none; }
    .kpis article { border-block-start: 1px solid var(--c-card-border); }
    .kpis article.alert { border-color: var(--c-warning); }
    .kpis article strong { color: var(--c-heading); font-family: var(--font-heading); font-weight: 400; }
    .ai-card { background: var(--c-panel-dark); color: var(--c-on-panel-dark); }
    .ai-card p { color: var(--c-on-panel-dark); opacity: 0.8; }
    th { color: var(--c-eyebrow); font-size: 0.72rem; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; }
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
  readonly revenuePoints = computed<RevenuePoint[]>(() => this.buildRevenuePoints(this.revenuePeriod()));

  constructor() { void this.load(); }
  async load(): Promise<void> { this.isLoading.set(true); this.loadError.set(null); try { await this.auth.whenReady(); const companyId = this.auth.profile()?.companyId; if (!companyId) throw new Error('Missing company'); const newestFirst = { companyId, sortBy: 'createdAt', order: 'desc' }; const [orders, rentals, bookings, products] = await Promise.all([firstValueFrom(this.ordersRepository.list(newestFirst)), firstValueFrom(this.rentalsRepository.list(newestFirst)), firstValueFrom(this.bookingsRepository.list(newestFirst)), firstValueFrom(this.productsRepository.list(newestFirst))]); this.orders.set(orders); this.rentals.set(rentals); this.bookings.set(bookings); this.products.set(products); } catch { this.loadError.set('We could not load the seller dashboard. Please try again.'); } finally { this.isLoading.set(false); } }
  private buildRevenuePoints(period: RevenuePeriod): RevenuePoint[] { const count = period === 'week' ? 7 : 6; const now = new Date(); const values: Array<{ label: string; total: number }> = []; for (let index = count - 1; index >= 0; index--) { const start = new Date(now); if (period === 'week') start.setDate(now.getDate() - index); else if (period === 'month') start.setMonth(now.getMonth() - index, 1); else start.setFullYear(now.getFullYear() - index, 0, 1); const key = period === 'week' ? start.toISOString().slice(0, 10) : period === 'month' ? start.toISOString().slice(0, 7) : String(start.getFullYear()); const label = period === 'week' ? start.toLocaleDateString(undefined, { weekday: 'short' }) : period === 'month' ? start.toLocaleDateString(undefined, { month: 'short' }) : String(start.getFullYear()); const orderRevenue = this.orders().filter((o) => o.createdAt.startsWith(key) && !['pending', 'cancelled', 'refunded'].includes(o.status)).reduce((sum, o) => sum + o.totals.total, 0); const rentalRevenue = this.rentals().filter((r) => r.createdAt.startsWith(key) && !['requested', 'rejected', 'cancelled'].includes(r.status)).reduce((sum, r) => sum + r.rentCost, 0); values.push({ label, total: orderRevenue + rentalRevenue }); } const maximum = Math.max(1, ...values.map((value) => value.total)); return values.map((value) => ({ ...value, height: Math.max(3, Math.round(value.total / maximum * 100)) })); }
}
