// Page #58   |   Owner: Raghad   |   URL: /admin/bookings
// Monitor venue and service bookings.
// Data used: bookings
// YOUR PROMPT: run  npm run task -- 58  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Booking } from '@data/models/booking.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';

@Component({
  selector: 'app-admin-bookings-page',
  imports: [ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <app-page-header title="Manage bookings" />
      <label>Search <input #searchInput (input)="search.set(searchInput.value); page.set(1)" /></label>
      <label>Kind <select #kindInput (change)="kind.set(kindInput.value); page.set(1)"><option value="">All</option><option value="service">Service</option><option value="venue">Venue</option><option value="catering">Catering</option></select></label>
      <label>Status <select #statusInput (change)="status.set(statusInput.value); page.set(1)"><option value="">All</option>@for (value of statuses; track value) { <option [value]="value">{{ value }}</option> }</select></label>
      <label>Date <input type="date" #dateInput (change)="date.set(dateInput.value); page.set(1)" /></label>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="filtered().length === 0" emptyTitle="No bookings found" (retry)="load()">
        @for (booking of visible(); track booking.id) {
          <article><h2>{{ booking.bookingNo }} · {{ booking.refName }}</h2>
            <p>{{ booking.kind }} · customer {{ booking.userId }} · company {{ booking.companyId }} · {{ booking.date }} · {{ booking.guests }} guests</p>
            <app-status-badge [status]="booking.status" />
            <button type="button" (click)="selected.set(booking)">Details</button>
            @if (canCancel(booking)) { <button type="button" (click)="requestCancel(booking)" [disabled]="isSaving()">Cancel booking</button> }
          </article>
        }
        <app-pagination [total]="filtered().length" [pageSize]="10" [(page)]="page" />
      </app-data-state>
      @if (selected(); as booking) {
        <section aria-label="Booking details"><h2>{{ booking.refName }}</h2><p>{{ booking.notes }}</p><p>{{ booking.price.total }} {{ booking.price.currency }}</p><button type="button" (click)="selected.set(null)">Close</button></section>
      }
      @if (cancelling(); as booking) {
        <section aria-label="Cancel booking"><h2>Cancel {{ booking.bookingNo }}</h2>
          <app-form-field label="Cancellation reason" [control]="reason"><textarea [formControl]="reason"></textarea></app-form-field>
          <button type="button" (click)="confirmCancel()" [disabled]="isSaving()">Continue</button>
          <button type="button" (click)="cancelling.set(null)" [disabled]="isSaving()">Keep booking</button>
        </section>
      }
      @if (actionError()) { <p role="alert">{{ actionError() }}</p> }
      <app-confirm-dialog [open]="askConfirmation()" title="Confirm cancellation?" confirmLabel="Cancel booking" [danger]="true" (confirmed)="cancel()" (cancelled)="askConfirmation.set(false)" />

    </section>
  `,
})
export class AdminBookingsPage {
  private readonly repository = inject(BookingsRepository);
  private readonly auth = inject(AuthService);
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
  readonly cancelling = signal<Booking | null>(null);
  readonly askConfirmation = signal(false);
  readonly reason = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(500), Validators.pattern(/\S/)] });
  readonly statuses: Booking['status'][] = ['pending', 'accepted', 'rejected', 'cancelled', 'completed'];
  readonly filtered = computed(() => this.items().filter(item =>
    (!this.kind() || item.kind === this.kind()) && (!this.status() || item.status === this.status()) &&
    (!this.date() || item.date.slice(0, 10) === this.date()) &&
    (item.refName + ' ' + item.bookingNo).toLowerCase().includes(this.search().trim().toLowerCase())));
  readonly visible = computed(() => pageSlice(this.filtered(), this.page(), 10));
  constructor() { void this.load(); }
  canCancel(booking: Booking): boolean { return booking.status === 'pending' || booking.status === 'accepted'; }
  requestCancel(booking: Booking): void { this.cancelling.set(booking); this.reason.reset(); this.actionError.set(''); }
  confirmCancel(): void { this.reason.markAsTouched(); if (this.reason.valid) this.askConfirmation.set(true); }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try { this.items.set(await firstValueFrom(this.repository.list())); }
    catch { this.error.set('Could not load bookings. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
  async cancel(): Promise<void> {
    const booking = this.cancelling();
    const userId = this.auth.profile()?.id;
    if (!booking || !userId || this.reason.invalid || !this.canCancel(booking) || this.isSaving() || !this.askConfirmation()) return;
    this.askConfirmation.set(false); this.isSaving.set(true); this.actionError.set('');
    try {
      const latest = await firstValueFrom(this.repository.get(booking.id));
      if (!this.canCancel(latest)) { this.actionError.set('This booking can no longer be cancelled. Reload its status.'); return; }
      const updated = await firstValueFrom(this.repository.update(booking.id, {
        status: 'cancelled', notes: [latest.notes, 'Admin cancellation: ' + this.reason.value.trim()].filter(Boolean).join('\n'),
        statusHistory: [...(latest.statusHistory ?? []), { status: 'cancelled', at: new Date().toISOString(), byUserId: userId }],
      }));
      this.items.update(items => items.map(item => item.id === updated.id ? updated : item));
      if (this.selected()?.id === updated.id) this.selected.set(updated);
      this.cancelling.set(null);
    } catch { this.actionError.set('Could not cancel booking. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
}
