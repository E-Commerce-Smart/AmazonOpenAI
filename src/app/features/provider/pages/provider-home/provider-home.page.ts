// Page #60   |   Owner: Wadea   |   URL: /provider
// Your offers, new booking requests, upcoming events and rating at a glance.
// Data used: bookings, services, venues, catering
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Booking } from '@data/models/booking.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { DataStateComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { firstFew, summarize, todayKey, type ProviderSummary } from '../../provider-home.logic';

const LOAD_ERROR = 'We could not load your dashboard. Please try again.';
const NO_COMPANY_ERROR = 'Your account is not linked to a company yet. Please contact the platform team.';

interface QuickLink {
  label: string;
  hint: string;
  path: string;
}

const QUICK_LINKS: QuickLink[] = [
  { label: 'My offers', hint: 'Services, venues, catering and packages', path: '/provider/services' },
  { label: 'Bookings', hint: 'Accept or reject requests', path: '/provider/bookings' },
  { label: 'Calendar', hint: 'Block dates, see booked days', path: '/provider/calendar' },
  { label: 'Reports', hint: 'Income by period', path: '/provider/reports' },
  { label: 'Profile', hint: 'Name, logo and contact', path: '/provider/profile' },
];

@Component({
  selector: 'app-provider-home-page',
  imports: [CurrencyPipe, DatePipe, RouterLink, DataStateComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Provider dashboard" subtitle="Your services, venues and catering, and what customers asked for." />

      <app-data-state [loading]="isLoading()" [error]="loadError()" (retry)="load()">
        @if (summary(); as data) {
          <div class="stats">
            <article class="stat">
              <h2>Services</h2>
              <p class="number">{{ data.services.published }}<span> / {{ data.services.total }}</span></p>
              <p class="hint">published</p>
            </article>
            <article class="stat">
              <h2>Venues</h2>
              <p class="number">{{ data.venues.published }}<span> / {{ data.venues.total }}</span></p>
              <p class="hint">published</p>
            </article>
            <article class="stat">
              <h2>Catering</h2>
              <p class="number">{{ data.catering.published }}<span> / {{ data.catering.total }}</span></p>
              <p class="hint">published</p>
            </article>
            <article class="stat" [class.attention]="data.pendingRequests.length > 0">
              <h2>New requests</h2>
              <p class="number">{{ data.pendingRequests.length }}</p>
              <p class="hint">waiting for your answer</p>
            </article>
            <article class="stat">
              <h2>Coming up</h2>
              <p class="number">{{ data.upcomingBookings.length }}</p>
              <p class="hint">accepted bookings</p>
            </article>
            <article class="stat">
              <h2>Rating</h2>
              @if (data.rating.average !== null) {
                <p class="number">{{ data.rating.average }}<span> / 5</span></p>
                <p class="hint">from {{ data.rating.count }} review(s)</p>
              } @else {
                <p class="number">—</p>
                <p class="hint">no reviews yet</p>
              }
            </article>
          </div>

          <div class="lists">
            <section class="panel" aria-labelledby="requests-title">
              <h2 id="requests-title">New booking requests</h2>
              @for (booking of pendingToShow(); track booking.id) {
                <a class="row" routerLink="/provider/bookings">
                  <span><strong>{{ booking.refName }}</strong><small>{{ booking.kind }} · {{ booking.guests }} guests · {{ booking.date | date: 'mediumDate' }}</small></span>
                  <span>{{ booking.price.total | currency: booking.price.currency : 'symbol' : '1.0-0' }}</span>
                </a>
              } @empty {
                <p class="empty">No new requests. We will show them here.</p>
              }
              @if (data.pendingRequests.length > pendingToShow().length) {
                <a class="more" routerLink="/provider/bookings">See all {{ data.pendingRequests.length }} requests</a>
              }
            </section>

            <section class="panel" aria-labelledby="upcoming-title">
              <h2 id="upcoming-title">Coming up</h2>
              @for (booking of upcomingToShow(); track booking.id) {
                <a class="row" routerLink="/provider/calendar">
                  <span><strong>{{ booking.refName }}</strong><small>{{ booking.kind }} · {{ booking.guests }} guests · {{ booking.date | date: 'mediumDate' }}</small></span>
                  <app-status-badge [status]="booking.status" />
                </a>
              } @empty {
                <p class="empty">Nothing booked yet.</p>
              }
            </section>
          </div>

          <h2 class="section-title">Go to</h2>
          <nav class="links" aria-label="Provider pages">
            @for (link of quickLinks; track link.path) {
              <a [routerLink]="link.path"><strong>{{ link.label }}</strong><small>{{ link.hint }}</small></a>
            }
          </nav>
        }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 64rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    h2 { margin: 0; font-size: var(--fs-md); color: var(--c-heading); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: var(--space-3); margin-block-end: var(--space-4); }
    .stat, .panel { padding: var(--space-3) var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }
    .stat.attention { border-color: var(--c-gold); background: var(--c-gold-soft); }
    .number { margin: var(--space-1) 0 0; font-family: var(--font-heading); font-size: var(--fs-2xl); font-weight: 700; color: var(--c-heading); }
    .number span { font-size: var(--fs-md); font-weight: 400; color: var(--c-muted); }
    .hint, small, .empty { color: var(--c-muted); font-size: var(--fs-sm); }
    .hint { margin: 0; }
    .lists { display: grid; grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); gap: var(--space-3); }
    .panel { display: grid; gap: var(--space-2); align-content: start; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); padding: var(--space-2) 0; border-block-start: 1px solid var(--c-border); color: inherit; text-decoration: none; }
    .row span:first-child { display: grid; }
    .row:hover strong { color: var(--c-accent); }
    .more { font-weight: 600; }
    .section-title { margin-block: var(--space-4) var(--space-2); }
    .links { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: var(--space-3); }
    .links a { display: grid; gap: .15rem; padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); color: var(--c-text); text-decoration: none; transition: border-color var(--speed) var(--ease), box-shadow var(--speed) var(--ease); }
    .links a:hover { border-color: var(--c-accent); box-shadow: var(--shadow); }
  `,
})
export class ProviderHomePage {
  private readonly auth = inject(AuthService);
  private readonly servicesRepository = inject(ServicesRepository);
  private readonly venuesRepository = inject(VenuesRepository);
  private readonly cateringRepository = inject(CateringRepository);
  private readonly bookingsRepository = inject(BookingsRepository);

  protected readonly quickLinks = QUICK_LINKS;
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly summary = signal<ProviderSummary | null>(null);
  readonly pendingToShow = computed<Booking[]>(() => firstFew(this.summary()?.pendingRequests ?? []));
  readonly upcomingToShow = computed<Booking[]>(() => firstFew(this.summary()?.upcomingBookings ?? []));

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const companyId = this.auth.profile()?.companyId;
      if (!companyId) throw new Error(NO_COMPANY_ERROR);
      const [services, venues, catering, bookings] = await Promise.all([
        firstValueFrom(this.servicesRepository.list({ companyId })),
        firstValueFrom(this.venuesRepository.list({ companyId })),
        firstValueFrom(this.cateringRepository.list({ companyId })),
        firstValueFrom(this.bookingsRepository.list({ companyId })),
      ]);
      this.summary.set(summarize(services, venues, catering, bookings, todayKey()));
    } catch (error) {
      this.loadError.set(error instanceof Error && error.message === NO_COMPANY_ERROR ? NO_COMPANY_ERROR : LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }
}
