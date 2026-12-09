import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import type { Booking } from '@data/models/booking.model';
import { ConfirmDialogComponent } from '@shared/ui/confirm-dialog.component';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import { StatusBadgeComponent } from '@shared/ui/status-badge.component';

const BOOKING_KINDS: Array<Booking['kind'] | ''> = ['', 'service', 'venue', 'catering'];
const BOOKING_STATUSES: Array<Booking['status'] | ''> = ['', 'pending', 'accepted', 'rejected', 'cancelled', 'completed'];

@Component({
  selector: 'app-my-bookings-page',
  imports: [RouterLink, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <main class="bookings-page">
      <app-page-header title="My bookings" subtitle="Track your service, venue, and catering requests." />
      @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }

      <section class="filters" aria-label="Filter bookings">
        <label>Booking type
          <select [value]="kind()" (change)="updateKind($event)">
            @for (bookingKind of bookingKinds; track bookingKind) {
              <option [value]="bookingKind">{{ bookingKind || 'All types' }}</option>
            }
          </select>
        </label>
        <label>Status
          <select [value]="status()" (change)="updateStatus($event)">
            @for (bookingStatus of bookingStatuses; track bookingStatus) {
              <option [value]="bookingStatus">{{ bookingStatus || 'All statuses' }}</option>
            }
          </select>
        </label>
      </section>

      <app-data-state [loading]="loading()" [error]="error()" [empty]="filteredBookings().length === 0" emptyTitle="No bookings yet" emptyMessage="Browse services, venues, and catering to plan your event." (retry)="loadBookings()">
        <nav class="market-links" empty-action aria-label="Browse marketplaces">
          <a routerLink="/services">Services</a>
          <a routerLink="/venues">Venues</a>
          <a routerLink="/catering">Catering</a>
        </nav>
        <section class="booking-list">
          @for (booking of filteredBookings(); track booking.id) {
            <article class="booking-card">
              <button class="booking-heading" type="button" (click)="toggleDetails(booking.id)" [attr.aria-expanded]="expandedId() === booking.id">
                <span><strong>{{ booking.refName }}</strong><small>{{ booking.kind }} · {{ booking.date }}</small></span>
                <app-status-badge [status]="booking.status" />
              </button>
              <div class="booking-summary">
                <span>{{ booking.guests }} guests</span>
                <span>{{ booking.price.total }} {{ booking.price.currency }}</span>
                <span>Provider ID: {{ booking.companyId }}</span>
              </div>
              @if (expandedId() === booking.id) {
                <div class="booking-details">
                  <p><strong>Event:</strong> {{ booking.eventType }}</p>
                  @if (booking.location; as location) { <p><strong>Location:</strong> {{ location.address }}, {{ location.city }}</p> }
                  @if (booking.notes) { <p><strong>Notes:</strong> {{ booking.notes }}</p> }
                </div>
              }
              @if (booking.status === 'pending' || booking.status === 'accepted') {
                <button class="cancel-button" type="button" (click)="askToCancel(booking)">Cancel booking</button>
              }
            </article>
          }
        </section>
      </app-data-state>

      @if (actionError()) { <p class="error-message" role="alert">{{ actionError() }}</p> }
      <app-confirm-dialog [open]="bookingToCancel() !== null" title="Cancel this booking?" message="The provider will be notified that you no longer need this booking." confirmLabel="Cancel booking" [danger]="true" (confirmed)="cancelBooking()" (cancelled)="bookingToCancel.set(null)" />
    </main>
  `,
  styles: `
    :host { display: block; }
    .bookings-page { width: min(100% - 2rem, 64rem); margin-inline: auto; padding-block: var(--space-5); }
    .filters { display: flex; flex-wrap: wrap; gap: var(--space-4); margin-block: var(--space-4); }
    label { display: grid; gap: var(--space-1); font-weight: 600; }
    select { min-width: 12rem; padding: var(--space-2); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; }
    .booking-list { display: grid; gap: var(--space-3); }
    .booking-card { padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .booking-heading { display: flex; width: 100%; justify-content: space-between; align-items: center; gap: var(--space-3); padding: 0; border: 0; background: none; color: var(--c-text); text-align: start; font: inherit; cursor: pointer; }
    .booking-heading span { display: grid; gap: var(--space-1); }
    .booking-heading small { color: var(--c-muted); text-transform: capitalize; }
    .booking-summary { display: flex; flex-wrap: wrap; gap: var(--space-4); margin-block-start: var(--space-3); color: var(--c-muted); }
    .booking-details { margin-block-start: var(--space-3); padding-block-start: var(--space-2); border-block-start: 1px solid var(--c-border); }
    .booking-details p { margin-block: var(--space-2); }
    .cancel-button { margin-block-start: var(--space-3); padding: var(--space-2) var(--space-3); border: 1px solid var(--c-danger); border-radius: var(--radius); background: var(--c-surface); color: var(--c-danger); font: inherit; cursor: pointer; }
    .market-links { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-block: var(--space-3); }
    .market-links a { color: var(--c-accent); font-weight: 700; }
    .notice { padding: var(--space-3); border-radius: var(--radius); background: var(--c-success); color: white; }
    .error-message { color: var(--c-danger); }
  `,
})
export class MyBookingsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly bookingsRepository = inject(BookingsRepository);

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

  readonly filteredBookings = computed(() => this.bookings().filter((booking) => {
    if (this.kind() && booking.kind !== this.kind()) return false;
    if (this.status() && booking.status !== this.status()) return false;
    return true;
  }));

  constructor() {
    const message = this.route.snapshot.queryParamMap.get('message');
    if (message === 'service-booking-created' || message === 'venue-booking-created' || message === 'catering-booking-created') {
      this.notice.set('Your booking request was sent.');
    }
    void this.loadBookings();
  }

  async loadBookings(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.whenReady();
      const profile = this.auth.profile();
      if (!profile) {
        this.bookings.set([]);
        return;
      }
      this.bookings.set(await firstValueFrom(this.bookingsRepository.list({ userId: profile.uid })));
    } catch {
      this.error.set('Could not load your bookings. Please try again.');
    } finally {
      this.loading.set(false);
    }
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
      await this.auth.whenReady();
      const profile = this.auth.profile();
      if (!profile) return;
      const updatedAt = new Date().toISOString();
      await firstValueFrom(this.bookingsRepository.update(booking.id, {
        status: 'cancelled',
        statusHistory: [...booking.statusHistory, { status: 'cancelled', at: updatedAt, byUserId: profile.uid }],
      }));
      this.bookings.update((items) => items.map((item) => item.id === booking.id ? { ...item, status: 'cancelled' } : item));
    } catch {
      this.actionError.set('Could not cancel this booking. Please try again.');
    }
  }
}
