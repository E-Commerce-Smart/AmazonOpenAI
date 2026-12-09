import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import type { Venue } from '@data/models/venue.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { FormFieldComponent } from '@shared/ui/form-field.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';

function notPastDate(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const dateValue = String(control.value ?? '');
    if (!dateValue) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(`${dateValue}T00:00:00`) < today ? { pastDate: true } : null;
  };
}

function endAfterStart(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const startTime = String(control.parent?.get('startTime')?.value ?? '');
    const endTime = String(control.value ?? '');
    if (!startTime || !endTime) return null;
    return endTime > startTime ? null : { dateRange: true };
  };
}

function wholeGuestCount(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => Number.isInteger(Number(control.value)) ? null : { integer: true };
}

@Component({
  selector: 'app-venue-booking-page',
  imports: [ReactiveFormsModule, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <main class="booking-page">
      <app-page-header title="Request a venue" subtitle="Choose a date and tell the venue about your event." />
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!venue()" emptyTitle="Venue not found" (retry)="loadVenue()">
        @if (venue(); as currentVenue) {
          <section class="venue-summary">
            <h2>{{ currentVenue.name }}</h2>
            <p>{{ currentVenue.location.address }}, {{ currentVenue.location.city }}</p>
            <p>Capacity {{ currentVenue.capacity.min }}–{{ currentVenue.capacity.max }} guests</p>
          </section>

          <form class="booking-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <app-form-field label="Event type" [control]="form.controls.eventType" [required]="true">
              <select formControlName="eventType" required>
                <option value="">Choose an event type</option>
                @for (eventType of currentVenue.eventTypes; track eventType) { <option [value]="eventType">{{ eventType }}</option> }
              </select>
            </app-form-field>
            <div class="form-row">
              <app-form-field label="Event date" [control]="form.controls.date" [required]="true">
                <input type="date" formControlName="date" [min]="today" required />
              </app-form-field>
              <app-form-field label="Attendees" [control]="form.controls.guests" [required]="true" [hint]="'Maximum ' + currentVenue.capacity.max + ' guests.'">
                <input type="number" formControlName="guests" [min]="currentVenue.capacity.min" [max]="currentVenue.capacity.max" step="1" required />
              </app-form-field>
            </div>
            <div class="form-row">
              <app-form-field label="Start time" [control]="form.controls.startTime" [required]="true">
                <input type="time" formControlName="startTime" required />
              </app-form-field>
              <app-form-field label="End time" [control]="form.controls.endTime" [required]="true">
                <input type="time" formControlName="endTime" required />
              </app-form-field>
            </div>
            <app-form-field label="Requirements" [control]="form.controls.notes" hint="Optional, up to 500 characters.">
              <textarea formControlName="notes" rows="4" maxlength="500"></textarea>
            </app-form-field>
            <section class="price-summary" aria-live="polite">
              <h3>Estimated price</h3>
              <p>{{ estimatedPrice(currentVenue) }} {{ currentVenue.pricing.currency }}</p>
              <small>Based on {{ currentVenue.pricing.model }} pricing. The provider will confirm your request.</small>
            </section>
            @if (submitError()) { <p class="error-message" role="alert">{{ submitError() }}</p> }
            <button class="submit-button" type="submit" [disabled]="saving()">{{ saving() ? 'Sending request…' : 'Send venue request' }}</button>
          </form>
        }
      </app-data-state>
    </main>
  `,
  styles: `
    :host { display: block; }
    .booking-page { width: min(100% - 2rem, 52rem); margin-inline: auto; padding-block: var(--space-5); }
    .venue-summary, .price-summary { padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .venue-summary h2, .venue-summary p, .price-summary h3, .price-summary p { margin-block: var(--space-1); }
    .booking-form { display: grid; gap: var(--space-2); margin-block-start: var(--space-4); }
    .form-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
    input, select, textarea { width: 100%; box-sizing: border-box; padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; }
    .price-summary p { font-size: 1.25rem; font-weight: 700; }
    .price-summary small { color: var(--c-muted); }
    .submit-button { justify-self: start; padding: var(--space-3) var(--space-5); border: 0; border-radius: var(--radius); background: var(--c-accent); color: white; font: inherit; font-weight: 700; cursor: pointer; }
    .submit-button:disabled { opacity: .6; cursor: wait; }
    .error-message { color: var(--c-danger); }
    @media (max-width: 36rem) { .form-row { grid-template-columns: 1fr; } }
  `,
})
export class VenueBookingPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly venueRepository = inject(VenuesRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly auth = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);

  readonly venue = signal<Venue | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly saving = signal(false);
  readonly submitError = signal('');
  readonly today = this.formatDate(new Date());
  readonly form = this.formBuilder.nonNullable.group({
    eventType: ['', Validators.required],
    date: ['', [Validators.required, notPastDate()]],
    guests: [1, [Validators.required, Validators.min(1), Validators.max(10000), wholeGuestCount()]],
    startTime: ['', Validators.required],
    endTime: ['', [Validators.required, endAfterStart()]],
    notes: ['', Validators.maxLength(500)],
  });

  constructor() {
    this.form.controls.startTime.valueChanges.subscribe(() => this.form.controls.endTime.updateValueAndValidity({ emitEvent: false }));
    void this.loadVenue();
  }

  async loadVenue(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    const venueId = this.route.snapshot.paramMap.get('id');
    if (!venueId) {
      this.error.set('A venue was not specified.');
      this.loading.set(false);
      return;
    }
    try {
      const venue = await firstValueFrom(this.venueRepository.get(venueId));
      this.venue.set(venue);
      this.form.controls.guests.setValidators([Validators.required, Validators.min(venue.capacity.min), Validators.max(venue.capacity.max), wholeGuestCount()]);
      if (venue.eventTypes.length) this.form.controls.eventType.setValue(venue.eventTypes[0]);
      this.form.controls.guests.updateValueAndValidity();
    } catch { this.error.set('Could not load this venue. Please try again.'); }
    finally { this.loading.set(false); }
  }

  estimatedPrice(venue: Venue): number {
    if (venue.pricing.model === 'per-day') return venue.pricing.price;
    const startMinutes = this.timeInMinutes(this.form.controls.startTime.value);
    const endMinutes = this.timeInMinutes(this.form.controls.endTime.value);
    if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return 0;
    return Math.ceil((endMinutes - startMinutes) / 60) * venue.pricing.price;
  }

  async submit(): Promise<void> {
    this.submitError.set('');
    if (this.saving()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const venue = this.venue();
    const venueId = venue?.id;
    if (!venue || !venueId) return;

    const formValue = this.form.getRawValue();
    if (venue.status !== 'published') {
      this.submitError.set('This venue is not available for booking.');
      return;
    }
    if (formValue.date < venue.availability.from || formValue.date > venue.availability.to) {
      this.submitError.set('This venue is not available on the selected date.');
      return;
    }
    if (venue.availability.blockedDates?.includes(formValue.date)) {
      this.submitError.set('This venue is unavailable on the selected date.');
      return;
    }

    this.saving.set(true);
    try {
      const acceptedBookings = await firstValueFrom(this.bookingsRepository.list({ kind: 'venue', refId: venueId, date: formValue.date, status: 'accepted' }));
      const overlappingBooking = acceptedBookings.some((booking) => {
        if (!booking.startTime || !booking.endTime) return true;
        return formValue.startTime < booking.endTime && formValue.endTime > booking.startTime;
      });
      if (overlappingBooking) {
        this.submitError.set('This venue is already booked during that time. Choose another time.');
        return;
      }

      await this.auth.whenReady();
      const profile = this.auth.profile();
      if (!profile) { this.submitError.set('Your account details are not ready. Please sign in again.'); return; }
      const createdAt = new Date().toISOString();
      await firstValueFrom(this.bookingsRepository.create({
        bookingNo: `VENUE-${Date.now()}`,
        kind: 'venue',
        refId: venue.id,
        refName: venue.name,
        companyId: venue.companyId,
        userId: profile.uid,
        eventType: formValue.eventType,
        date: formValue.date,
        startTime: formValue.startTime,
        endTime: formValue.endTime,
        guests: formValue.guests,
        location: { address: venue.location.address, city: venue.location.city },
        notes: formValue.notes.trim(),
        price: { total: this.estimatedPrice(venue), currency: venue.pricing.currency },
        status: 'pending',
        statusHistory: [{ status: 'pending', at: createdAt, byUserId: profile.uid }],
      }));
      await this.router.navigate(['/bookings'], { queryParams: { message: 'venue-booking-created' } });
    } catch { this.submitError.set('Could not send your venue request. Please try again.'); }
    finally { this.saving.set(false); }
  }

  private timeInMinutes(time: string): number | null {
    if (!time) return null;
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private formatDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
