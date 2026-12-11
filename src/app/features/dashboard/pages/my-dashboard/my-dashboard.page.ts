// Page #66   |   Owner: Wadea   |   URL: /dashboard
// One page for a customer: orders in progress, rentals, bookings and events coming up, wishlist, recent orders and quick links.
// Data used: orders, rentals, bookings, events, favorites
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '@core/notifications';
import { remindersFor } from '@core/notifications/reminders.logic';
import { AuthService } from '@core/auth/auth.service';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { FavoritesRepository } from '@data/repositories/favorites.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { DataStateComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { summarize, todayKey, type ComingUpKind, type DashboardSummary } from '../../my-dashboard.logic';

const LOAD_ERROR = 'We could not load your dashboard. Please try again.';

interface QuickLink {
  label: string;
  path: string;
}

const QUICK_LINKS: QuickLink[] = [
  { label: 'My cart', path: '/shop/cart' },
  { label: 'My orders', path: '/shop/orders' },
  { label: 'My rentals', path: '/rentals' },
  { label: 'My bookings', path: '/bookings' },
  { label: 'My events', path: '/events' },
  { label: 'Wishlist', path: '/products/wishlist' },
  { label: 'My profile', path: '/account/profile' },
  { label: 'My addresses', path: '/account/addresses' },
  { label: 'My reviews', path: '/account/reviews' },
];

const KIND_LABEL: Record<ComingUpKind, string> = { event: 'Event', booking: 'Booking', rental: 'Rental' };

@Component({
  selector: 'app-my-dashboard-page',
  imports: [CurrencyPipe, DatePipe, RouterLink, DataStateComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header [title]="'Hello, ' + firstName()" subtitle="Here is what is happening with your orders, rentals, bookings and events.">
        <a class="cta" routerLink="/events/new">Plan a new event</a>
        <a routerLink="/products">Browse equipment</a>
      </app-page-header>

      <app-data-state [loading]="isLoading()" [error]="loadError()" (retry)="load()">
        @if (summary(); as data) {
          <div class="stats">
            <a class="stat" routerLink="/shop/orders">
              <h2>Orders</h2>
              <p class="number">{{ data.ordersInProgress }}</p>
              <p class="hint">in progress</p>
            </a>
            <a class="stat" routerLink="/rentals">
              <h2>Rentals</h2>
              <p class="number">{{ data.openRentals }}</p>
              <p class="hint">open</p>
            </a>
            <a class="stat" routerLink="/bookings">
              <h2>Bookings</h2>
              <p class="number">{{ data.upcomingBookings }}</p>
              <p class="hint">coming up</p>
            </a>
            <a class="stat" routerLink="/events">
              <h2>Events</h2>
              <p class="number">{{ data.eventsPlanned }}</p>
              <p class="hint">planned</p>
            </a>
            <a class="stat" routerLink="/products/wishlist">
              <h2>Wishlist</h2>
              <p class="number">{{ data.wishlistCount }}</p>
              <p class="hint">saved items</p>
            </a>
          </div>

          <div class="lists">
            <section class="panel" aria-labelledby="coming-title">
              <h2 id="coming-title">Coming up</h2>
              @for (item of data.comingUp; track item.kind + item.id) {
                <a class="row" [routerLink]="item.link">
                  <span><strong>{{ item.title }}</strong><small>{{ kindLabel(item.kind) }} · {{ item.date | date: 'mediumDate' }}</small></span>
                  <app-status-badge [status]="item.status" />
                </a>
              } @empty {
                <p class="empty">Nothing coming up. <a routerLink="/events/new">Plan an event</a> or <a routerLink="/venues">find a venue</a>.</p>
              }
            </section>

            <section class="panel" aria-labelledby="orders-title">
              <h2 id="orders-title">Recent orders</h2>
              @for (order of data.recentOrders; track order.id) {
                <a class="row" [routerLink]="['/shop/orders', order.id]">
                  <span><strong>{{ order.orderNo }}</strong><small>{{ order.totals.total | currency: order.totals.currency : 'symbol' : '1.0-2' }} · {{ order.createdAt | date: 'mediumDate' }}</small></span>
                  <app-status-badge [status]="order.status" />
                </a>
              } @empty {
                <p class="empty">No orders yet. <a routerLink="/products">Find something for your event</a>.</p>
              }
            </section>
          </div>

          <h2 class="section-title">My space</h2>
          <nav class="links" aria-label="My space">
            @for (link of quickLinks; track link.path) {
              <a [routerLink]="link.path">{{ link.label }}</a>
            }
          </nav>
        }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: var(--width-content); margin: var(--space-4) auto; padding-inline: var(--gutter); }
    h2 { margin: 0; font-size: 1rem; color: var(--c-heading); }
    .cta { background: var(--c-gold); border-color: transparent; color: var(--c-on-gold); font-weight: 700; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: var(--space-3); margin-block-end: var(--space-4); }
    .stat, .panel { padding: var(--space-3) var(--space-4); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    .stat { color: inherit; text-decoration: none; transition: border-color var(--speed) var(--ease); }
    .stat:hover { border-color: var(--c-accent); }
    .number { margin: var(--space-1) 0 0; font-family: var(--font-heading); font-size: 1.9rem; font-weight: 700; color: var(--c-heading); }
    .hint, small, .empty { color: var(--c-muted); font-size: .85rem; }
    .hint { margin: 0; }
    .lists { display: grid; grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); gap: var(--space-3); }
    .panel { display: grid; gap: var(--space-2); align-content: start; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); padding: var(--space-2) 0; border-block-start: 1px solid var(--c-border); color: inherit; text-decoration: none; }
    .row span:first-child { display: grid; }
    .row:hover strong { color: var(--c-accent); }
    .section-title { margin-block: var(--space-4) var(--space-2); }
    .links { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .links a { padding: .45rem .9rem; border: 1px solid var(--c-border); border-radius: var(--radius-pill); background: var(--c-surface); color: var(--c-text); text-decoration: none; font-weight: 600; font-size: .9rem; }
    .links a:hover { border-color: var(--c-accent); color: var(--c-accent); }
    /* VELORA look (design layer): later rules win over the older ones above */
    .number { font-weight: 400; color: var(--c-accent); }
    .stat:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgb(36 27 36 / 0.12); }
    .links a { border-color: var(--c-card-border); }
    .links a:hover { background: var(--c-neutral-bg); }
  `,
})
export class MyDashboardPage {
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly favoritesRepository = inject(FavoritesRepository);

  protected readonly quickLinks = QUICK_LINKS;
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly summary = signal<DashboardSummary | null>(null);

  constructor() {
    void this.load();
  }

  protected kindLabel(kind: ComingUpKind): string {
    return KIND_LABEL[kind];
  }

  /** "Hello, Lina" — the first word of the display name keeps the title short. */
  protected firstName(): string {
    return this.auth.profile()?.displayName?.split(' ')[0] || 'there';
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id;
      if (!userId) throw new Error('No user');
      const [orders, rentals, bookings, events, favorites] = await Promise.all([
        firstValueFrom(this.ordersRepository.list({ userId })),
        firstValueFrom(this.rentalsRepository.list({ userId })),
        firstValueFrom(this.bookingsRepository.list({ userId })),
        firstValueFrom(this.eventsRepository.list({ userId })),
        firstValueFrom(this.favoritesRepository.list({ userId })),
      ]);
      this.summary.set(summarize(orders, rentals, bookings, events, favorites.length, todayKey()));
      // Delivery day, return day and payment reminders. There is no server to send them, so they are created when the page opens.
      void this.notifications.createRemindersOnce(userId, remindersFor({ orders, rentals, today: todayKey() }));
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }
}
