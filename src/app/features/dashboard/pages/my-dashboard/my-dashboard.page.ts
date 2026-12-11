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
import { DataStateComponent, StatusBadgeComponent } from '@shared/ui';
import { summarize, todayKey, type ComingUpKind, type DashboardSummary } from '../../my-dashboard.logic';

const LOAD_ERROR = 'We could not load your dashboard. Please try again.';

interface QuickLink {
  label: string;
  path: string;
}

const QUICK_LINKS: QuickLink[] = [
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
  imports: [CurrencyPipe, DatePipe, RouterLink, DataStateComponent, StatusBadgeComponent],
  template: `

    <section class="page">
      <aside class="side" aria-label="My space">
        <div class="who">
          <span class="avatar" aria-hidden="true">{{ firstName().charAt(0).toUpperCase() }}</span>
          <div><strong>{{ firstName() }}</strong><small>Customer</small></div>
        </div>
        <nav class="links" aria-label="My space">
          <a routerLink="/dashboard" class="current" aria-current="page">Overview</a>
          @for (link of quickLinks; track link.path) {
            <a [routerLink]="link.path">{{ link.label }}</a>
          }
        </nav>
      </aside>

      <div class="main">
        <header class="head">
          <h1>{{ greeting() }}, {{ firstName() }}</h1>
          <p>Here’s what’s coming up.</p>
        </header>

        <app-data-state [loading]="isLoading()" [error]="loadError()" (retry)="load()">
          @if (summary(); as data) {
            @if (data.comingUp[0]; as next) {
              <section class="next-card" aria-label="Next up">
                <div>
                  <p class="next-label">NEXT UP · {{ kindLabel(next.kind).toUpperCase() }}</p>
                  <h2>{{ next.title }}</h2>
                  <p class="next-meta">{{ next.date | date: 'mediumDate' }}</p>
                </div>
                <a class="next-open" [routerLink]="next.link">Open</a>
              </section>
            } @else {
              <section class="next-card" aria-label="Next up">
                <div>
                  <p class="next-label">NOTHING PLANNED YET</p>
                  <h2>Start your next celebration</h2>
                </div>
                <a class="next-open" routerLink="/events/new">Plan an event</a>
              </section>
            }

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
              <section class="panel" aria-labelledby="orders-title">
                <div class="panel-head"><h2 id="orders-title">Recent orders</h2><a routerLink="/shop/orders">View all</a></div>
                @for (order of data.recentOrders; track order.id) {
                  <a class="row" [routerLink]="['/shop/orders', order.id]">
                    <span><strong>{{ order.orderNo }}</strong><small>{{ order.createdAt | date: 'mediumDate' }}</small></span>
                    <span class="total">{{ order.totals.total | currency: order.totals.currency : 'symbol' : '1.0-2' }}</span>
                    <app-status-badge [status]="order.status" />
                  </a>
                } @empty {
                  <p class="empty">No orders yet. <a routerLink="/products">Find something for your event</a>.</p>
                }
              </section>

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
            </div>
          }
        </app-data-state>
      </div>
    </section>
  
  `,
  styles: `

    :host { display: block; }
    .page { display: grid; grid-template-columns: 16.5rem minmax(0, 1fr); gap: 2rem; align-items: start; inline-size: min(100%, 80rem); margin: var(--space-3) auto var(--space-6); }
    .side { position: sticky; inset-block-start: 8rem; padding: 1rem; border: 1px solid var(--c-border); border-radius: 1.2rem; background: var(--c-surface); }
    .who { display: flex; align-items: center; gap: .8rem; padding: .4rem .4rem 1rem; border-block-end: 1px solid var(--c-border); }
    .who strong { display: block; font-size: 1rem; } .who small { color: var(--c-muted); }
    .avatar { display: grid; place-items: center; inline-size: 2.8rem; block-size: 2.8rem; border-radius: 50%; background: var(--c-accent); color: var(--c-gold); font-weight: 800; }
    .links { display: grid; gap: .15rem; margin-block-start: .75rem; }
    .links a { padding: .7rem .8rem; border-radius: .7rem; color: var(--c-text); font-weight: 700; text-decoration: none; }
    .links a:hover { background: var(--c-accent-soft); }
    .links a.current { background: #f3e6ef; color: var(--c-heading); }
    .head h1 { margin: 0; font-size: 2.6rem; line-height: 1.1; }
    .head p { margin: .3rem 0 1.5rem; color: var(--c-muted); }
    h2 { margin: 0; font-size: 1rem; color: var(--c-text); }
    .next-card { display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; margin-block-end: 1.25rem; padding: 1.75rem 2rem; border-radius: 1.3rem; background: #241b24; color: #efe3ea; }
    .next-label { margin: 0 0 .5rem; color: var(--c-gold); font-size: .75rem; font-weight: 800; letter-spacing: .12em; }
    .next-card h2 { color: #fff; font: 400 1.9rem var(--font-heading); }
    .next-meta { margin: .4rem 0 0; color: #c9b5c2; }
    .next-open { padding: .85rem 1.6rem; border-radius: .8rem; background: var(--c-gold); color: #241b24; font-weight: 800; text-decoration: none; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: 1rem; margin-block-end: 1.75rem; }
    .stat, .panel { padding: 1.2rem 1.3rem; border: 1px solid var(--c-border); border-radius: 1.1rem; background: var(--c-surface); }
    .stat { color: inherit; text-decoration: none; }
    .stat h2 { color: var(--c-muted); font-size: .85rem; font-weight: 700; }
    .stat:hover { border-color: var(--c-accent); }
    .number { margin: .5rem 0 0; font: 800 2rem var(--font); color: var(--c-heading); }
    .hint, small, .empty { color: var(--c-muted); font-size: .85rem; }
    .hint { margin: 0; }
    .lists { display: grid; gap: 1.25rem; }
    .panel { display: grid; gap: .25rem; align-content: start; padding: 1.4rem 1.5rem; }
    .panel h2 { font-size: 1.15rem; margin-block-end: .5rem; }
    .panel-head { display: flex; justify-content: space-between; align-items: baseline; }
    .panel-head a { font-weight: 700; font-size: .9rem; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: .8rem 0; border-block-start: 1px solid var(--c-border); color: inherit; text-decoration: none; }
    .row span:first-child { display: grid; flex: 1; }
    .row .total { flex: none; font-weight: 800; }
    .row:hover strong { color: var(--c-accent); }
    @media (max-width: 56rem) { .page { grid-template-columns: 1fr; } .side { position: static; } .links { grid-template-columns: repeat(2, 1fr); } .next-card { flex-direction: column; align-items: flex-start; } }
  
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

  protected greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    return hour < 18 ? 'Good afternoon' : 'Good evening';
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
