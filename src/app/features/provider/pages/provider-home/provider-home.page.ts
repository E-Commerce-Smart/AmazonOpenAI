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
import { DataStateComponent, StatusBadgeComponent } from '@shared/ui';
import { firstFew, summarize, todayKey, type ProviderSummary } from '../../provider-home.logic';

const LOAD_ERROR = 'We could not load your dashboard. Please try again.';
const NO_COMPANY_ERROR = 'Your account is not linked to a company yet. Please contact the platform team.';

interface QuickLink {
  label: string;
  hint: string;
  path: string;
  icon: string; // SVG path data, drawn in a 24 x 24 box
}

const QUICK_LINKS: QuickLink[] = [
  { label: 'My offers', hint: 'Services, venues, catering and packages', path: '/provider/services', icon: 'M4 8h16v11H4z M9 8V5h6v3 M4 13h16' },
  { label: 'Bookings', hint: 'Accept or reject requests', path: '/provider/bookings', icon: 'M7 3v4 M17 3v4 M4 9h16 M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M9 15l2 2 4-4' },
  { label: 'Calendar', hint: 'Block dates, see booked days', path: '/provider/calendar', icon: 'M7 3v4 M17 3v4 M4 9h16 M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z' },
  { label: 'Reports', hint: 'Income by period', path: '/provider/reports', icon: 'M5 20V10 M12 20V4 M19 20v-7' },
  { label: 'Profile', hint: 'Name, logo and contact', path: '/provider/profile', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0' },
];

@Component({
  selector: 'app-provider-home-page',
  imports: [CurrencyPipe, DatePipe, RouterLink, DataStateComponent, StatusBadgeComponent],
  styleUrl: './provider-home.page.scss',
  template: `
    <section class="page">
      <header class="head">
        <p class="v-eyebrow">Overview</p>
        <h1 class="v-title">Provider dashboard</h1>
        <p class="v-subtitle">Your services, venues and catering, and what customers asked for.</p>
      </header>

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
              <header class="panel-head">
                <h2 id="requests-title">New booking requests</h2>
                @if (data.pendingRequests.length > pendingToShow().length) {
                  <a class="more" routerLink="/provider/bookings">See all {{ data.pendingRequests.length }}</a>
                }
              </header>
              @for (booking of pendingToShow(); track booking.id) {
                <a class="row" routerLink="/provider/bookings">
                  <span class="avatar" aria-hidden="true">{{ booking.refName.charAt(0) }}</span>
                  <span class="who"><strong>{{ booking.refName }}</strong><small>{{ booking.kind }} · {{ booking.guests }} guests · {{ booking.date | date: 'mediumDate' }}</small></span>
                  <span class="price">{{ booking.price.total | currency: booking.price.currency : 'symbol' : '1.0-0' }}</span>
                </a>
              } @empty {
                <p class="empty">No new requests. We will show them here.</p>
              }
            </section>

            <section class="panel" aria-labelledby="upcoming-title">
              <header class="panel-head">
                <h2 id="upcoming-title">Coming up</h2>
                <a class="more" routerLink="/provider/calendar">Calendar</a>
              </header>
              @for (booking of upcomingToShow(); track booking.id) {
                <a class="row" routerLink="/provider/calendar">
                  <span class="avatar" aria-hidden="true">{{ booking.refName.charAt(0) }}</span>
                  <span class="who"><strong>{{ booking.refName }}</strong><small>{{ booking.kind }} · {{ booking.guests }} guests · {{ booking.date | date: 'mediumDate' }}</small></span>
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
              <a [routerLink]="link.path">
                <span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path [attr.d]="link.icon" /></svg></span>
                <strong>{{ link.label }}</strong>
                <small>{{ link.hint }}</small>
                <span class="arrow" aria-hidden="true">→</span>
              </a>
            }
          </nav>
        }
      </app-data-state>
    </section>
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
