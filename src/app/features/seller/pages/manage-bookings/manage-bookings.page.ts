// Page #46   |   Owner: Sara Alrjoub   |   URL: /seller/bookings
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Booking } from '@data/models/booking.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { BOOKING_STATUS_TRANSITIONS, canTransition, type BookingStatus } from '../../seller.logic';

import { SellerSuccessDialogComponent } from '../../seller-success-dialog.component';

@Component({
  selector: 'app-manage-bookings-page',
  styleUrls: ['../../seller-theme.scss', '../../seller-theme-polish.scss', '../../seller-live-filters.scss', '../../seller-compact-forms.scss'],
  imports: [SellerSuccessDialogComponent, CurrencyPipe, DatePipe, ReactiveFormsModule, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Manage bookings" subtitle="Review service, venue, and catering requests in one place." />
      <div class="filters live-filter-bar" role="group" aria-label="Booking filters">
        <label class="live-search">Search
          <input #searchBox type="search" placeholder="Booking number, listing, or event" [value]="search()" (input)="search.set(searchBox.value)" />
        </label>
        <label>Status<select [value]="statusFilter()" (change)="statusFilter.set(selectValue($event))"><option value="all">All</option>@for (status of statuses; track status) { <option [value]="status">{{ status }}</option> }</select></label>
        <label>Type<select [value]="kindFilter()" (change)="kindFilter.set(selectValue($event))"><option value="all">All</option><option value="service">Service</option><option value="venue">Venue</option><option value="catering">Catering</option></select></label>
        <button class="clear-search" type="button" aria-label="Clear booking search" [disabled]="!search()"
          (click)="search.set(''); searchBox.focus()">Clear</button>
        <span class="filter-count">{{ filteredBookings().length }} bookings</span>
      </div>
      <app-seller-success-dialog [message]="actionMessage()" (dismissed)="actionMessage.set(null)" />
      @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="filteredBookings().length === 0"
        [emptyTitle]="bookings().length ? 'No matching bookings' : 'No bookings found'"
        [emptyMessage]="bookings().length ? 'Try another search, status, or type.' : 'New booking requests will appear here.'" (retry)="load()">
        <div class="table-wrap"><table>
          <thead><tr><th>Booking</th><th>Type</th><th>Event</th><th>Date</th><th>Guests</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>@for (booking of filteredBookings(); track booking.id) {
            <tr>
              <td><button type="button" class="link" (click)="selectedBooking.set(booking)">{{ booking.bookingNo }}</button><small>{{ booking.refName }}</small></td>
              <td>{{ booking.kind }}</td><td>{{ booking.eventType }}</td><td>{{ booking.date | date:'mediumDate' }}</td><td>{{ booking.guests }}</td>
              <td>{{ booking.price.total | currency:booking.price.currency:'symbol':'1.3-3' }}</td><td><app-status-badge [status]="booking.status" /></td>
              <td class="action-cell"><div class="row-actions">
                @if (canMove(booking, 'accepted')) { <button class="primary" type="button" (click)="accept(booking)">Accept</button> }
                @if (canMove(booking, 'rejected')) { <button class="danger-text" type="button" (click)="openReject(booking)">Reject</button> }
                @if (canMove(booking, 'completed')) { <button type="button" (click)="changeStatus(booking, 'completed')">Complete</button> }
                <button type="button" (click)="selectedBooking.set(booking)">Details</button>
              </div></td>
            </tr>
          }</tbody>
        </table></div>
      </app-data-state>
      @if (selectedBooking(); as booking) {
        <aside class="drawer">
          <div class="head"><div><p>{{ booking.bookingNo }}</p><h2>{{ booking.refName }}</h2></div><button type="button" (click)="selectedBooking.set(null)" aria-label="Close">×</button></div>
          <dl><div><dt>Type</dt><dd>{{ booking.kind }}</dd></div><div><dt>Event date</dt><dd>{{ booking.date }} {{ booking.startTime ?? '' }} {{ booking.endTime ? '– ' + booking.endTime : '' }}</dd></div><div><dt>Guests</dt><dd>{{ booking.guests }}</dd></div><div><dt>Location</dt><dd>{{ booking.location?.address ?? 'Not provided' }} {{ booking.location?.city ?? '' }}</dd></div><div><dt>Notes</dt><dd>{{ booking.notes || 'No notes' }}</dd></div></dl>
          <h3>History</h3><ol>@for (entry of booking.statusHistory ?? []; track entry.at) { <li><app-status-badge [status]="entry.status" /><small>{{ entry.at | date:'medium' }}</small></li> }</ol>
        </aside>
      }
      @if (bookingToReject(); as booking) {
        <div class="backdrop"><form class="modal" [formGroup]="rejectionForm" (ngSubmit)="confirmReject()" novalidate><div class="head"><div><p>Reject booking</p><h2>{{ booking.refName }}</h2></div><button type="button" (click)="closeReject()">×</button></div>
          <app-form-field label="Reason" [control]="rejectionReason" [required]="true"><textarea rows="4" [formControl]="rejectionReason"></textarea></app-form-field>
          <div class="modal-actions"><button type="button" (click)="closeReject()">Cancel</button><button class="danger" type="submit" [disabled]="isSaving()">Reject booking</button></div>
        </form></div>
      }
    </section>
  `,
  styles: `
    .page { max-width: 78rem; margin: var(--space-4) auto; padding-inline: var(--space-3); } .filters, .head, .modal-actions { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
    .filters { flex-wrap: wrap; padding: var(--space-3); margin-block-end: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } label { display: grid; gap: var(--space-1); font-weight: 600; }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } table { width: 100%; border-collapse: collapse; } th, td { padding: .8rem; border-block-end: 1px solid var(--c-border); text-align: start; vertical-align: top; } th { color: var(--c-muted); font-size: .76rem; text-transform: uppercase; } small { display: block; color: var(--c-muted); margin-block-start: .25rem; }
    .actions { display: flex; flex-wrap: wrap; gap: var(--space-1); min-width: 13rem; } .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; } .danger, .danger-text { color: var(--c-danger); } .danger { border-color: transparent; background: var(--c-danger); color: var(--c-on-accent); } .link { padding: 0; border: 0; background: transparent; color: var(--c-accent); font-weight: 700; }
    .notice, .error { padding: var(--space-2) var(--space-3); border-radius: var(--radius); background: var(--c-accent-soft); } .error { color: var(--c-danger); }
    .drawer { position: fixed; inset-block: 0; inset-inline-end: 0; z-index: 20; width: min(30rem, 94vw); padding: var(--space-4); overflow: auto; background: var(--c-surface); border-inline-start: 1px solid var(--c-border); box-shadow: var(--shadow); } .head h2, .head p { margin: 0; } .head p { color: var(--c-muted); }
    dl { display: grid; gap: var(--space-2); } dl div { padding: var(--space-2); border-radius: var(--radius); background: var(--c-bg); } dt { color: var(--c-muted); font-size: .8rem; } dd { margin: .2rem 0 0; } ol { display: grid; gap: var(--space-2); } ol li { display: flex; align-items: center; justify-content: space-between; }
    .backdrop { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; padding: var(--space-3); background: rgb(0 0 0 / .48); } .modal { width: min(32rem, 100%); padding: var(--space-4); border-radius: var(--radius); background: var(--c-surface); } .modal-actions { justify-content: flex-end; }
  `,
})
export class ManageBookingsPage {
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly servicesRepository = inject(ServicesRepository);
  private readonly venuesRepository = inject(VenuesRepository);
  private readonly cateringRepository = inject(CateringRepository);
  readonly bookings = signal<Booking[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly isSaving = signal(false);
  readonly statusFilter = signal<string>('all');
  readonly search = signal('');
  readonly kindFilter = signal<string>('all');
  readonly selectedBooking = signal<Booking | null>(null);
  readonly bookingToReject = signal<Booking | null>(null);
  readonly statuses: BookingStatus[] = ['pending', 'accepted', 'completed', 'rejected', 'cancelled'];
  readonly rejectionReason = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(5), Validators.maxLength(400)] });
  readonly rejectionForm = new FormGroup({ rejectionReason: this.rejectionReason });
  readonly filteredBookings = computed(() => {
    const status = this.statusFilter();
    const kind = this.kindFilter();
    const query = this.search().trim().toLowerCase();
    return this.bookings().filter((booking) => {
      if (status !== 'all' && booking.status !== status) return false;
      if (kind !== 'all' && booking.kind !== kind) return false;
      return !query || [booking.bookingNo, booking.refName, booking.eventType]
        .some((field) => field?.toLowerCase().includes(query));
    });
  });

  constructor() { void this.load(); }
  selectValue(event: Event): string { return (event.target as HTMLSelectElement).value; }

  async load(): Promise<void> {
    this.isLoading.set(true); this.loadError.set(null);
    try {
      await this.auth.whenReady(); const companyId = this.auth.profile()?.companyId;
      if (!companyId) throw new Error('Missing company');
      this.bookings.set(await firstValueFrom(this.bookingsRepository.list({ companyId, sortBy: 'createdAt', order: 'desc' })));
    } catch { this.loadError.set('We could not load bookings. Please try again.'); }
    finally { this.isLoading.set(false); }
  }

  canMove(booking: Booking, status: BookingStatus): boolean { return canTransition(BOOKING_STATUS_TRANSITIONS, booking.status, status); }

  async accept(booking: Booking): Promise<void> {
    if (this.isSaving() || this.bookings().find((item) => item.id === booking.id)?.status !== booking.status) return;
    const conflict = this.bookings().some((item) => item.id !== booking.id && item.refId === booking.refId && item.kind === booking.kind && item.date === booking.date && item.status === 'accepted');
    if (conflict) { this.actionError.set('This date is already booked. Review the conflicting booking before accepting another one.'); return; }
    await this.changeStatus(booking, 'accepted');
    if (!this.actionError()) await this.blockDate(booking);
  }

  openReject(booking: Booking): void { this.rejectionReason.reset(); this.bookingToReject.set(booking); }
  closeReject(): void { this.bookingToReject.set(null); this.rejectionReason.reset(); }
  async confirmReject(): Promise<void> {
    const booking = this.bookingToReject(); if (!booking) return;
    if (this.rejectionReason.invalid) { this.rejectionReason.markAsTouched(); return; }
    await this.changeStatus(booking, 'rejected', this.rejectionReason.value.trim());
    if (!this.actionError()) this.closeReject();
  }

  async changeStatus(booking: Booking, status: BookingStatus, rejectionReason?: string): Promise<void> {
    if (this.isSaving() || this.bookings().find((item) => item.id === booking.id)?.status !== booking.status) return;
    if (!this.canMove(booking, status)) return;
    this.isSaving.set(true); this.actionError.set(null); this.actionMessage.set(null);
    try {
      const now = new Date().toISOString(); const userId = this.auth.profile()?.id ?? 'seller';
      const updated = await firstValueFrom(this.bookingsRepository.update(booking.id, { status, rejectionReason, statusHistory: [...(booking.statusHistory ?? []), { status, at: now, byUserId: userId }] }));
      this.bookings.update((all) => all.map((item) => item.id === booking.id ? updated : item));
      if (this.selectedBooking()?.id === booking.id) this.selectedBooking.set(updated);
      this.actionMessage.set(`Booking ${booking.bookingNo} is now ${status}.`);
      const shouldNotify = status === 'accepted' || status === 'rejected' || status === 'completed';
      if (shouldNotify && updated.status === status && booking.userId && booking.userId !== userId) {
        await this.notifications.notify(booking.userId, 'booking', 'Booking update',
          `Your booking ${booking.bookingNo} is now ${status}.`, '/bookings');
      }
    } catch { this.actionError.set('The booking could not be updated. Please try again.'); }
    finally { this.isSaving.set(false); }
  }

  private async blockDate(booking: Booking): Promise<void> {
    try {
      if (booking.kind === 'service') {
        const row = await firstValueFrom(this.servicesRepository.get(booking.refId));
        await firstValueFrom(this.servicesRepository.update(row.id, { availability: { ...row.availability, blockedDates: [...new Set([...(row.availability.blockedDates ?? []), booking.date])] } }));
      } else if (booking.kind === 'venue') {
        const row = await firstValueFrom(this.venuesRepository.get(booking.refId));
        await firstValueFrom(this.venuesRepository.update(row.id, { availability: { ...row.availability, blockedDates: [...new Set([...(row.availability.blockedDates ?? []), booking.date])] } }));
      } else {
        const row = await firstValueFrom(this.cateringRepository.get(booking.refId));
        await firstValueFrom(this.cateringRepository.update(row.id, { availability: { ...row.availability, blockedDates: [...new Set([...(row.availability.blockedDates ?? []), booking.date])] } }));
      }
    } catch { this.actionError.set('The booking was accepted, but its date could not be added to the availability calendar.'); }
  }
}
