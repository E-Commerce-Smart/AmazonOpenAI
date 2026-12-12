import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, from, timeout } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import type { Booking } from '@data/models/booking.model';
import { ConfirmDialogComponent } from '@shared/ui/confirm-dialog.component';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { StatusBadgeComponent } from '@shared/ui/status-badge.component';

const BOOKING_KINDS: Array<Booking['kind'] | ''> = ['', 'service', 'venue', 'catering'];
const BOOKING_STATUSES: Array<Booking['status'] | ''> = ['', 'pending', 'accepted', 'rejected', 'cancelled', 'completed'];
const BOOKING_TABS = [
  { kind: '', label: 'All Bookings' },
  { kind: 'service', label: 'Services' },
  { kind: 'venue', label: 'Venues' },
  { kind: 'catering', label: 'Catering' },
] as const;

@Component({
  selector: 'app-my-bookings-page',
  imports: [RouterLink, ConfirmDialogComponent, DataStateComponent, StatusBadgeComponent],
  template: `
    <main class="bookings-page">
      <header class="page-heading"><span class="heading-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg></span><div><h1>My Bookings</h1><p>Track your service, venue, and catering requests.</p></div></header>
      @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }

      <nav class="category-tabs" aria-label="Booking categories">
        @for (tab of bookingTabs; track tab.kind) {
          <button type="button" [class.active]="category() === tab.kind" [attr.aria-pressed]="category() === tab.kind" (click)="category.set(tab.kind)"><svg viewBox="0 0 24 24" aria-hidden="true">@switch (tab.kind) {@case ('service') { <path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-3 3-3-3 3-3Z"/> } @case ('venue') { <path d="M4 21V7l8-4 8 4v14M9 21v-5h6v5M8 9v2m4-2v2m4-2v2"/> } @case ('catering') { <path d="M3 18h18M5 15a7 7 0 0 1 14 0H5Zm7-9v2M4 21h16"/> } @default { <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/> }}</svg>{{ tab.label }} ({{ countFor(tab.kind) }})</button>
        }
      </nav>

      <section class="filters" aria-label="Filter bookings">
        <label> Date Range
          <select [value]="dateRangeDraft()" (change)="dateRangeDraft.set(selectValue($event))"><option value="all">All dates</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select>
        </label>
        <label> Status
          <select [value]="statusDraft()" (change)="updateStatusDraft($event)">
            @for (bookingStatus of bookingStatuses; track bookingStatus) { <option [value]="bookingStatus">{{ bookingStatus || 'All statuses' }}</option> }
          </select>
        </label>
        <label> Booking Type
          <select [value]="kindDraft()" (change)="updateKindDraft($event)">
            @for (bookingKind of bookingKinds; track bookingKind) {
              <option [value]="bookingKind">{{ bookingKind || 'All types' }}</option>
            }
          </select>
        </label>
        <button class="filter-button" type="button" (click)="applyFilters()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z"/></svg>Filter</button>
      </section>

      <app-data-state [loading]="loading()" [error]="error()" [empty]="filteredBookings().length === 0" emptyTitle="No bookings yet" emptyMessage="Browse services, venues, and catering to plan your event." (retry)="loadBookings()">
        <nav class="market-links" empty-action aria-label="Browse marketplaces">
          <a routerLink="/services">Services</a>
          <a routerLink="/venues">Venues</a>
          <a routerLink="/catering">Catering</a>
        </nav>
        <div class="table-scroll"><table class="booking-table"><thead><tr><th scope="col">Booking</th><th scope="col">Date & time</th><th scope="col">Guests / quantity</th><th scope="col">Total</th><th scope="col">Provider</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>
          @for (booking of filteredBookings(); track booking.id) {
            <tr><td><div class="booking-item">@if (images()[booking.id]; as image) { <img class="booking-image" [src]="image" [alt]="booking.refName" loading="lazy" /> } @else { <span class="booking-image image-placeholder" aria-hidden="true">{{ booking.kind }}</span> }<button class="booking-heading" type="button" (click)="toggleDetails(booking.id)" [attr.aria-expanded]="expandedId() === booking.id">{{ booking.refName }}</button></div></td>
              <td>{{ booking.date }}@if (booking.startTime) {<small>{{ booking.startTime }}</small>}</td>
              <td>{{ booking.quantity && booking.quantityUnit ? booking.quantity + ' ' + booking.quantityUnit : booking.guests + ' guests' }}</td>
              <td>{{ booking.price.total }} {{ booking.price.currency }}</td>
              <td>{{ booking.companyName || providerNames()[booking.id] || 'Service provider' }}</td>
              <td><app-status-badge [status]="booking.status" /></td>
              <td>@if (booking.status === 'pending' || booking.status === 'accepted') { <button class="cancel-button" type="button" (click)="askToCancel(booking)">Cancel booking</button> }</td></tr>
            @if (expandedId() === booking.id) { <tr class="details-row"><td colspan="7"><div class="booking-details"><p><strong>Event:</strong> {{ booking.eventType }}</p>@if (booking.startTime) { <p><strong>Start time:</strong> {{ booking.startTime }}</p> }@if (booking.quantity && booking.quantityUnit) { <p><strong>Duration:</strong> {{ booking.quantity }} {{ booking.quantityUnit }}</p> }@if (booking.location; as location) { <p><strong>Location:</strong> {{ location.address }}, {{ location.city }}</p> }@if (booking.notes) { <p><strong>Notes:</strong> {{ booking.notes }}</p> }</div></td></tr> }
          }
        </tbody></table></div>
      </app-data-state>

      @if (actionError()) { <p class="error-message" role="alert">{{ actionError() }}</p> }
      <app-confirm-dialog [open]="bookingToCancel() !== null" title="Cancel this booking?" message="The provider will be notified that you no longer need this booking." confirmLabel="Cancel booking" [danger]="true" (confirmed)="cancelBooking()" (cancelled)="bookingToCancel.set(null)" />
    </main>
  `,
  styles: `
    :host { display:block; background:var(--c-bg); color:var(--c-text); }
    .bookings-page { width:min(100% - 2rem, 72rem); margin-inline:auto; padding-block:2rem 3rem; }
    .page-heading { display:flex; align-items:center; gap:1rem; margin-block-end:1.5rem; }
    .heading-icon { display:grid; place-items:center; width:4.2rem; height:4.2rem; border-radius:var(--radius-lg); background:var(--c-gold-soft); color:var(--c-accent); }
    svg { width:1.25rem; height:1.25rem; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; flex:none; }
    .heading-icon svg { width:2rem; height:2rem; }
    .page-heading h1 { margin:0; color:var(--c-heading); font:700 2.5rem var(--font-heading); }
    .page-heading p { margin:.25rem 0 0; color:var(--c-muted); }
    .category-tabs { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.75rem; margin-block-end:1rem; }
    .category-tabs button { display:flex; align-items:center; justify-content:center; gap:.65rem; min-height:3rem; border:1px solid var(--c-border); border-radius:var(--radius-lg); background:var(--c-surface); color:var(--c-accent); cursor:pointer; }
    .category-tabs button.active,.filter-button { background:var(--c-accent); color:var(--c-on-accent); }
    .category-tabs button.active:hover,.filter-button:hover { background:var(--c-accent-hover); color:var(--c-on-accent); }
    .filters { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)) auto; align-items:end; gap:1rem; padding:1rem; border:1px solid var(--c-border); border-radius:var(--radius-lg); background:var(--c-surface); margin-block-end:1rem; }
    .filters label { display:grid; gap:.35rem; color:var(--c-accent); font-weight:600; }
    .filters select { width:100%; padding:.65rem; border:1px solid var(--c-border); border-radius:var(--radius-sm); background:var(--c-surface); color:var(--c-text); }
    .filter-button { display:flex; align-items:center; justify-content:center; gap:.5rem; min-height:2.7rem; padding:0 1.5rem; border:0; border-radius:var(--radius); cursor:pointer; }
    .table-scroll { overflow-x:auto; border:1px solid var(--c-border); border-radius:var(--radius-lg); background:var(--c-surface); }
    .booking-table { width:100%; min-width:60rem; border-collapse:collapse; text-align:start; }
    .booking-table th,.booking-table td { padding:.8rem; border-block-end:1px solid var(--c-border); text-align:start; vertical-align:middle; }
    .booking-table th { background:var(--c-surface-2); color:var(--c-heading); font-size:var(--fs-sm); white-space:nowrap; }
    .booking-table tbody tr:last-child td { border-block-end:0; }
    .booking-table td { color:var(--c-text); font-size:var(--fs-sm); }
    .booking-table td small { display:block; color:var(--c-muted); }
    .booking-item { display:flex; align-items:center; gap:.7rem; min-width:13rem; }
    .booking-image { display:block; flex:none; width:4.5rem; height:3.5rem; border-radius:var(--radius-sm); object-fit:cover; }
    .image-placeholder { display:grid; place-items:center; background:var(--c-surface-2); color:var(--c-muted); text-transform:capitalize; }
    .booking-heading { padding:0; border:0; background:none; color:var(--c-accent); font:700 .9rem var(--font-heading); cursor:pointer; text-align:start; }
    .cancel-button { padding:.6rem 1rem; border:1px solid var(--c-accent); border-radius:var(--radius); background:var(--c-surface); color:var(--c-accent); cursor:pointer; white-space:nowrap; }
    .booking-details { display:flex; flex-wrap:wrap; gap:.5rem 1.5rem; color:var(--c-muted); }
    .booking-details p { margin:0; }
    .market-links { display:flex; gap:1rem; }
    .notice { padding:.8rem; border-radius:var(--radius); background:var(--c-accent); color:var(--c-on-accent); }
    .error-message { color:var(--c-danger); }
    @media(max-width:48rem) { .category-tabs { grid-template-columns:repeat(2,minmax(0,1fr)); } .filters { grid-template-columns:repeat(2,minmax(0,1fr)); } }
    @media(max-width:30rem) { .filters { grid-template-columns:1fr; } }
  `,
})
export class MyBookingsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly companies = inject(CompaniesRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly servicesRepository = inject(ServicesRepository);
  private readonly venuesRepository = inject(VenuesRepository);
  private readonly cateringRepository = inject(CateringRepository);

  readonly bookingKinds = BOOKING_KINDS;
  readonly bookingStatuses = BOOKING_STATUSES;
  readonly bookings = signal<Booking[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly actionError = signal('');
  readonly kind = signal<Booking['kind'] | ''>('');
  readonly status = signal<Booking['status'] | ''>('');
  readonly expandedId = signal<string | null>(null);
  readonly bookingToCancel = signal<Booking | null>(null);
  readonly notice = signal('');
  readonly providerNames = signal<Record<string, string>>({});
  readonly images = signal<Record<string, string>>({});
  readonly bookingTabs = BOOKING_TABS;
  readonly category = signal<Booking['kind'] | ''>('');
  readonly kindDraft = signal<Booking['kind'] | ''>('');
  readonly statusDraft = signal<Booking['status'] | ''>('');
  readonly dateRangeDraft = signal('all');
  readonly dateRange = signal('all');
  private loadNumber = 0;

  readonly filteredBookings = computed(() => this.bookings().filter((booking) => {
    if (this.category() && booking.kind !== this.category()) return false;
    if (this.kind() && booking.kind !== this.kind()) return false;
    if (this.status() && booking.status !== this.status()) return false;
    const today = new Date().toISOString().slice(0, 10);
    if (this.dateRange() === 'upcoming' && booking.date < today) return false;
    if (this.dateRange() === 'past' && booking.date >= today) return false;
    return true;
  }));

  countFor(kind: Booking['kind'] | ''): number { return this.bookings().filter((booking) => !kind || booking.kind === kind).length; }
  selectValue(event: Event): string { return (event.target as HTMLSelectElement).value; }
  updateKindDraft(event: Event): void { this.kindDraft.set(this.selectValue(event) as Booking['kind'] | ''); }
  updateStatusDraft(event: Event): void { this.statusDraft.set(this.selectValue(event) as Booking['status'] | ''); }
  applyFilters(): void { this.kind.set(this.kindDraft()); this.status.set(this.statusDraft()); this.dateRange.set(this.dateRangeDraft()); }

  constructor() {
    const message = this.route.snapshot.queryParamMap.get('message');
    if (message === 'service-booking-created' || message === 'venue-booking-created' || message === 'catering-booking-created') {
      this.notice.set('Your booking request was sent.');
    }
    void this.loadBookings();
  }

  async loadBookings(): Promise<void> {
    const loadNumber = ++this.loadNumber;
    this.loading.set(true);
    this.error.set('');
    this.providerNames.set({});
    this.images.set({});
    try {
      await firstValueFrom(from(this.auth.whenReady()).pipe(timeout({ first: 10000 })));
      const profile = this.auth.profile();
      if (!profile) {
        this.bookings.set([]);
        return;
      }
      const bookings = await firstValueFrom(this.bookingsRepository.list({ userId: profile.uid }).pipe(timeout({ first: 10000 })));
      const ownBookings = bookings.filter((booking) => booking.userId === profile.uid);
      this.bookings.set([...ownBookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      void this.loadMissingProviderNames(ownBookings, loadNumber);
    } catch {
      this.error.set('Could not load your bookings. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  private async loadMissingProviderNames(bookings: Booking[], loadNumber: number): Promise<void> {
    const missingNames = await Promise.all(bookings
      .filter((booking) => !!booking.refId)
      .map(async (booking) => {
        try {
          const listing = booking.kind === 'service'
            ? await firstValueFrom(this.servicesRepository.get(booking.refId).pipe(timeout({ first: 10000 })))
            : booking.kind === 'venue'
              ? await firstValueFrom(this.venuesRepository.get(booking.refId).pipe(timeout({ first: 10000 })))
              : await firstValueFrom(this.cateringRepository.get(booking.refId).pipe(timeout({ first: 10000 })));
          return [booking.id, listing.company?.name?.trim() ?? '', listing.images?.[0] ?? ''] as const;
        } catch {
          return null;
        }
      }));
    if (loadNumber !== this.loadNumber) return;
    const found = missingNames.filter((item): item is readonly [string, string, string] => item !== null);
    this.providerNames.set(Object.fromEntries(found.map(([id, name]) => [id, name])));
    this.images.set(Object.fromEntries(found.map(([id, , image]) => [id, image])));
  }

  updateKind(event: Event): void {
    this.kind.set((event.target as HTMLSelectElement).value as Booking['kind'] | '');
  }

  updateStatus(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as Booking['status'] | '');
  }

  toggleDetails(bookingId: string): void {
    this.expandedId.set(this.expandedId() === bookingId ? null : bookingId);
  }

  askToCancel(booking: Booking): void {
    this.actionError.set('');
    this.bookingToCancel.set(booking);
  }

  async cancelBooking(): Promise<void> {
    const booking = this.bookingToCancel();
    if (!booking || (booking.status !== 'pending' && booking.status !== 'accepted')) return;

    this.bookingToCancel.set(null);
    this.actionError.set('');
    try {
      await firstValueFrom(from(this.auth.whenReady()).pipe(timeout({ first: 10000 })));
      const profile = this.auth.profile();
      if (!profile) return;
      const updatedAt = new Date().toISOString();
      await firstValueFrom(this.bookingsRepository.update(booking.id, {
        status: 'cancelled',
        statusHistory: [...booking.statusHistory, { status: 'cancelled', at: updatedAt, byUserId: profile.uid }],
      }).pipe(timeout({ first: 10000 })));
      this.bookings.update((items) => items.map((item) => item.id === booking.id ? { ...item, status: 'cancelled' } : item));
      const company = await firstValueFrom(this.companies.get(booking.companyId)).catch(() => null);
      if (company?.ownerUserId && company.ownerUserId !== profile.uid) {
        await this.notifications.notify(company.ownerUserId, 'booking', 'Booking cancelled', `Booking ${booking.bookingNo} was cancelled by the customer.`, '/seller/bookings');
      }
    } catch {
      this.actionError.set('Could not cancel this booking. Please try again.');
    }
  }
}
