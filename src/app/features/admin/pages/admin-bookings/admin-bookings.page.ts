import { newestFirst } from '@shared/utils/newest-first';
import { ADMIN_SERVICE_GROUPS } from '../../services/admin-service-groups';
import { ServicesRepository } from '@data/repositories/services.repository';
import type { Service } from '@data/models/service.model';
// URL: /admin/bookings
// Monitor venue and service bookings.
// Data used: bookings
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Booking } from '@data/models/booking.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';

@Component({
  selector: 'app-admin-bookings-page',
  imports: [CurrencyPipe, DatePipe, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  styleUrls: ['../../raghad-palette.scss', '../../admin-polish.scss', './booking-details.scss', './booking-table.scss'],
  template: `
    <section class="admin-page">
      <header class="admin-hero">
        <p class="eyebrow">ADMINISTRATION <span aria-hidden="true">✦</span> Occasions in the making</p>
        <app-page-header title="Manage bookings" subtitle="Keep a clear view of the services and spaces your customers have reserved." />
      </header>
      <div class="filters" role="group" aria-label="Filter results">
        <label>Search <input #searchInput (input)="search.set(searchInput.value); page.set(1)" /></label>
        <label>Kind <select #kindInput (change)="kind.set(kindInput.value); page.set(1)"><option value="">All</option><option value="service">All service bookings</option>@for (group of serviceGroups; track group.value) { <option [value]="group.value">{{ group.label }}</option> }</select></label>
        <label>Status <select #statusInput (change)="status.set(statusInput.value); page.set(1)"><option value="">All</option>@for (value of statuses; track value) { <option [value]="value">{{ value }}</option> }</select></label>
        <label>Date <input type="date" #dateInput (change)="date.set(dateInput.value); page.set(1)" /></label>
      </div>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="filtered().length === 0" emptyTitle="No bookings found" (retry)="load()">
        <div class="booking-table-wrap" role="region" aria-label="Bookings" tabindex="0">
          <table class="booking-table">
            <caption class="sr-only">Bookings with customer, company, guests, total, status, and actions</caption>
            <colgroup><col class="col-booking" /><col class="col-people" /><col class="col-guests" /><col class="col-total" /><col class="col-status" /><col class="col-actions" /></colgroup>
            <thead><tr><th scope="col">Booking</th><th scope="col">Customer / company</th><th scope="col">Guests</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              @for (booking of visible(); track booking.id) {
                <tr>
                  <th scope="row"><strong>{{ booking.refName }}</strong><small>{{ booking.bookingNo }}</small><span class="booking-kind">{{ booking.kind }}</span></th>
                  <td data-label="Customer / company"><span class="customer-id" [title]="booking.userId">{{ booking.userId }}</span><small>{{ booking.companyName || booking.companyId }}</small></td>
                  <td data-label="Guests">{{ booking.guests }}</td>
                  <td data-label="Total" class="booking-price">{{ booking.price.total | currency:booking.price.currency:'code' }}</td>
                  <td data-label="Status"><app-status-badge [status]="booking.status" /></td>
                  <td data-label="Actions"><div class="booking-actions">
                    <button type="button" aria-haspopup="dialog" [attr.aria-label]="'Details for ' + booking.bookingNo" (click)="openDetails(booking)">Details</button>
                    <button class="primary" type="button" aria-haspopup="dialog" [attr.aria-label]="'Track booking ' + booking.bookingNo" (click)="track(booking)" [disabled]="isSaving()">Track</button>
                  </div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [total]="filtered().length" [pageSize]="10" [(page)]="page" />
      </app-data-state>
      <dialog #detailsDialog class="booking-details" aria-labelledby="booking-details-title" (close)="selected.set(null)">
        @if (selected(); as booking) {
          <header class="details-heading">
            <div><p class="eyebrow">Booking details · {{ booking.bookingNo }}</p><h2 id="booking-details-title">{{ booking.refName }}</h2></div>
            <button type="button" autofocus (click)="detailsDialog.close()">Close</button>
          </header>
          <app-status-badge [status]="booking.status" />
          <dl class="details-grid">
            <div><dt>Booking type</dt><dd>{{ booking.kind }}</dd></div>
            <div><dt>Event type</dt><dd>{{ booking.eventType }}</dd></div>
            <div><dt>Date</dt><dd>{{ booking.date }}</dd></div>
            <div><dt>Guests</dt><dd>{{ booking.guests }}</dd></div>
            <div><dt>Customer ID</dt><dd>{{ booking.userId }}</dd></div>
            <div><dt>Company</dt><dd>{{ booking.companyName || booking.companyId }}</dd></div>
            @if (booking.startTime) { <div><dt>Time</dt><dd>{{ booking.startTime }}@if (booking.endTime) { – {{ booking.endTime }} }</dd></div> }
            @if (booking.location; as location) { <div><dt>Location</dt><dd>{{ location.address }} · {{ location.city }}</dd></div> }
            <div><dt>Total</dt><dd>{{ booking.price.total }} {{ booking.price.currency }}</dd></div>
            @if (booking.price.depositAmount != null) { <div><dt>Deposit</dt><dd>{{ booking.price.depositAmount }} {{ booking.price.currency }}</dd></div> }
          </dl>
          <h3>Booking timeline</h3>
          <ol class="booking-timeline"><li><strong>Created</strong><span>{{ booking.createdAt | date:'medium' }}</span></li>
          @for (entry of booking.statusHistory ?? []; track $index) { <li><app-status-badge [status]="entry.status" /><span>{{ entry.at | date:'medium' }}</span></li> }
          @empty { <li>No status history recorded yet.</li> }</ol>
          <h3>Notes</h3><p class="booking-notes">{{ booking.notes || 'No notes provided.' }}</p>
          @if (booking.rejectionReason) { <h3>Rejection reason</h3><p>{{ booking.rejectionReason }}</p> }
        }
      </dialog>
      @if (actionError()) { <p role="alert">{{ actionError() }}</p> }

    </section>
  `,
})
export class AdminBookingsPage {
  readonly serviceGroups = ADMIN_SERVICE_GROUPS;
  private readonly servicesRepository = inject(ServicesRepository);
  readonly services = signal<Service[]>([]);
  private readonly repository = inject(BookingsRepository);
  readonly items = signal<Booking[]>([]);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly actionError = signal('');
  readonly search = signal('');
  readonly kind = signal('');
  readonly status = signal('');
  readonly date = signal('');
  readonly page = signal(1);
  readonly selected = signal<Booking | null>(null);
  readonly statuses: Booking['status'][] = ['pending', 'accepted', 'rejected', 'cancelled', 'completed'];
  readonly filtered = computed(() => newestFirst(this.items()).filter(item =>
    (!this.kind() || item.kind === this.kind() || (item.kind === 'service' && this.services().some(service => service.id === item.refId && service.kind === this.kind()))) && (!this.status() || item.status === this.status()) &&
    (!this.date() || item.date.slice(0, 10) === this.date()) &&
    (item.refName + ' ' + item.bookingNo).toLowerCase().includes(this.search().trim().toLowerCase())));
  readonly visible = computed(() => pageSlice(this.filtered(), this.page(), 10));
  private readonly detailsDialog = viewChild.required<ElementRef<HTMLDialogElement>>('detailsDialog');
  constructor() { void this.load(); }
  openDetails(booking: Booking): void {
    this.selected.set(booking);
    this.detailsDialog().nativeElement.showModal();
  }
  async track(booking: Booking): Promise<void> {
    if (this.isSaving()) return;
    this.isSaving.set(true); this.actionError.set('');
    try {
      const latest = await firstValueFrom(this.repository.get(booking.id));
      this.items.update(items => items.map(item => item.id === latest.id ? latest : item));
      this.openDetails(latest);
    } catch { this.actionError.set('Could not refresh booking tracking. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try { const [bookings, services] = await Promise.all([firstValueFrom(this.repository.list()), firstValueFrom(this.servicesRepository.list())]); this.items.set(bookings); this.services.set(services); }
    catch { this.error.set('Could not load bookings. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
}
