import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom, from, timeout } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import type { Venue } from '@data/models/venue.model';
import type { EventPlan } from '@data/models/event-plan.model';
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

const EVENT_TYPE_OPTIONS: Array<{ value: EventPlan['type']; label: string }> = [
  { value: 'wedding', label: 'Wedding' },
  { value: 'conference', label: 'Conference' },
  { value: 'exhibition', label: 'Exhibition' },
  { value: 'birthday', label: 'Birthday' },
  { value: 'graduation', label: 'Graduation' },
  { value: 'corporate', label: 'Corporate event' },
  { value: 'other', label: 'Other' },
];

@Component({
  selector: 'app-venue-booking-page',
  imports: [ReactiveFormsModule, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <main class="booking-page">
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!venue()" emptyTitle="Venue not found" (retry)="loadVenue()">
        @if (venue(); as currentVenue) {
          <section class="booking-shell">
            <header class="booking-heading">
              <span class="heading-icon" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M7 35V8h26v27M4 35h32M12 14h3m7 0h3M12 21h3m7 0h3M12 28h3m7 0h3M17 35v-4h6v4"/></svg></span>
              <app-page-header title="Request a venue" subtitle="Choose a date and tell the venue about your event." />
            </header>
            <section class="venue-summary" aria-label="Selected venue">
              <div class="venue-name"><h2>{{ currentVenue.name }}</h2><p>{{ currentVenue.location.address }}, {{ currentVenue.location.city }}</p></div>
              <p class="venue-fact"><svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="8" rx="11" ry="4"/><path d="M5 8v7c0 2 5 4 11 4s11-2 11-4V8m-22 7v7c0 2 5 4 11 4 3 0 6-.6 8-1.5m3-8v7"/></svg><strong>{{ currentVenue.pricing.price }} {{ currentVenue.pricing.currency }} / {{ currentVenue.pricing.model }}</strong></p>
              <p class="venue-fact"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="12" cy="10" r="4"/><path d="M4 25v-2a8 8 0 0 1 16 0v2zM22 8a4 4 0 0 1 0 8m2 2a6 6 0 0 1 4 6v1h-5"/></svg><strong>{{ currentVenue.capacity.min }}–{{ currentVenue.capacity.max }} guests</strong></p>
            </section>

            <form class="booking-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
              <section class="form-section">
                <h2><span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="4" y="7" width="24" height="21" rx="2"/><path d="M10 3v8m12-8v8M4 13h24M10 18h3m5 0h3m-11 5h3m5 0h3"/></svg></span>Event Details</h2>
                <div class="form-row">
                  <app-form-field label="Event type" [control]="form.controls.eventType" [required]="true">
                    <select formControlName="eventType" required>
                      <option value="">Choose an event type</option>
                      @for (eventType of getEventTypeOptions(currentVenue); track eventType.value) { <option [value]="eventType.value">{{ eventType.label }}</option> }
                    </select>
                  </app-form-field>
                  <app-form-field label="Event date" [control]="form.controls.date" [required]="true">
                    <input type="date" formControlName="date" [min]="today" required />
                  </app-form-field>
                </div>
                <app-form-field label="Link to an event" [control]="form.controls.eventId" hint="Optional. Select one of your events to link this venue booking.">
                  <select formControlName="eventId" (change)="selectEventFromChange($event)"><option value="">No event</option>@for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }</select>
                </app-form-field>
                @if (events().length === 0) { <p class="event-empty-hint">No events are available for your account. You can still book without linking an event.</p> }
                <div class="form-row guest-row">
                  <app-form-field label="Guest count" [control]="form.controls.guests" [required]="true">
                    <input type="number" formControlName="guests" [min]="currentVenue.capacity.min" [max]="currentVenue.capacity.max" step="1" placeholder="Enter guest count" required />
                  </app-form-field>
                  <p class="guest-note">Venue capacity: {{ currentVenue.capacity.min }}–{{ currentVenue.capacity.max }} guests.</p>
                </div>
              </section>
              <section class="form-section">
                <h2><span aria-hidden="true"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12"/><path d="M16 8v8l6 4"/></svg></span>Event Time</h2>
                <div class="form-row">
                  <app-form-field label="Start time" [control]="form.controls.startTime" [required]="true">
                    <input type="time" formControlName="startTime" required />
                  </app-form-field>
                  <app-form-field label="End time" [control]="form.controls.endTime" [required]="true">
                    <input type="time" formControlName="endTime" required />
                  </app-form-field>
                </div>
              </section>
              <section class="form-section">
                <h2><span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="7" y="5" width="18" height="24" rx="2"/><path d="M12 3h8v5h-8zm-1 12h10m-10 5h10m-10 5h7"/></svg></span>Additional Information</h2>
                <app-form-field label="Requirements" [control]="form.controls.notes" hint="Optional, up to 500 characters.">
                  <textarea formControlName="notes" rows="4" maxlength="500" placeholder="Any special requests or details..."></textarea>
                </app-form-field>
              </section>
              @if (submitError()) { <p class="error-message" role="alert">{{ submitError() }}</p> }
              <section class="price-summary" aria-live="polite">
                <h2><span class="total-icon" aria-hidden="true"><svg viewBox="0 0 40 40"><ellipse cx="14" cy="11" rx="9" ry="4"/><path d="M5 11v7c0 2 4 4 9 4 2 0 4-.3 5-.9M5 18v7c0 2 4 4 9 4 2 0 4-.3 5-.9m2-12c0-2 4-4 9-4s9 2 9 4-4 4-9 4-9-2-9-4zm0 0v7c0 2 4 4 9 4s9-2 9-4v-7m-18 7v7c0 2 4 4 9 4s9-2 9-4v-7"/></svg></span>Estimated total</h2>
                <div><strong>{{ estimatedPrice(currentVenue) }} {{ currentVenue.pricing.currency }}</strong><small>Based on {{ currentVenue.pricing.model }} pricing. The provider will confirm your request.</small></div>
                <button class="submit-button" type="submit" [disabled]="saving()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 18-8-7 18-3-8zm8 2 10-10"/></svg>{{ saving() ? 'Sending request…' : 'Send venue request' }}</button>
              </section>
            </form>
          </section>
        }
      </app-data-state>
    </main>
  `,
  styles: `
    :host { display:block; background:#faf5ee; color:#261b23; --surface:#fffaf4; --border:#e3d8d0; --muted:#62525d; --plum:#241b24; --mauve:#60344e; --gold:#f4be82; --c-heading:#60344e; --c-text:#261b23; --c-muted:#62525d; --c-border:#e3d8d0; --c-accent:#60344e; }
    .booking-page { width:min(100% - 2rem,62rem); margin-inline:auto; padding-block:var(--space-5); }
    .booking-shell { padding:var(--space-4); border:1px solid var(--border); border-radius:1.4rem; background:var(--surface); box-shadow:var(--shadow); }
    .booking-heading { display:flex; align-items:center; gap:var(--space-3); margin-block-end:var(--space-4); }
    .booking-heading app-page-header { display:block; flex:1; min-width:0; --space-4:0; }
    .heading-icon { display:grid; flex:0 0 4rem; place-items:center; width:4rem; height:4rem; border-radius:1rem; background:var(--c-surface-2); color:var(--mauve); }
    .heading-icon svg { width:1.8rem; height:1.8rem; }
    .heading-icon svg,.form-section h2 svg,.total-icon svg,.submit-button svg,.venue-fact svg { width:1.6rem; height:1.6rem; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
    :host :is(h1,h2,h3) { color:var(--plum); font-family:var(--font-heading); }
    .venue-summary { display:grid; grid-template-columns:minmax(0,1.5fr) repeat(2,minmax(8rem,.7fr)); align-items:center; gap:var(--space-3); margin-block-end:var(--space-4); padding:var(--space-3); border:1px solid var(--border); border-radius:1rem; background:var(--surface); }
    .venue-summary h2,.venue-summary p { margin:0; }
    .venue-name p { color:var(--muted); }
    .venue-fact { display:flex; align-items:center; gap:var(--space-2); padding-inline-start:var(--space-3); border-inline-start:1px solid var(--border); }
    .venue-fact svg { flex:none; color:var(--mauve); }
    .venue-fact strong { color:var(--mauve); }
    .booking-form { display:grid; gap:var(--space-4); }
    .form-section h2 { display:flex; align-items:center; gap:var(--space-2); padding-block-end:var(--space-2); border-block-end:1px solid var(--border); }
    .form-section h2 span { display:grid; place-items:center; color:var(--mauve); }
    .form-row { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--space-3); }
    .guest-row { align-items:center; }
    .guest-note { margin:0; padding:var(--space-3); border-radius:.9rem; background:#faeee8; color:#4f3c47; }
    .event-empty-hint { margin:0; color:var(--muted); font-size:.875rem; }
    :host :is(input,select,textarea) { width:100%; box-sizing:border-box; padding:var(--space-3); border:1px solid #d8c0ad; border-radius:.75rem; background:var(--surface); color:#261b23; font:inherit; }
    :host :is(input,textarea)::placeholder { color:#62525d; opacity:1; }
    :host textarea { min-height:6rem; resize:vertical; }
    :host input:focus,:host select:focus,:host textarea:focus { outline:2px solid var(--gold); outline-offset:1px; }
    .price-summary { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; gap:var(--space-3); padding:var(--space-4); border-radius:1rem; background:var(--c-surface-2); }
    .price-summary h2 { display:flex; align-items:center; gap:var(--space-2); margin:0; padding-inline-end:var(--space-3); border-inline-end:1px solid #d7aebc; }
    .total-icon { display:grid; place-items:center; width:3rem; aspect-ratio:1; border-radius:.7rem; background:#fae7da; color:var(--mauve); }
    .price-summary>div { display:grid; gap:.2rem; }
    .price-summary strong { color:var(--mauve); font-size:1.8rem; }
    .price-summary small { color:var(--muted); }
    .submit-button { display:flex; align-items:center; justify-content:center; gap:var(--space-2); min-height:3.5rem; padding:var(--space-3) var(--space-4); border:0; border-radius:.8rem; background:var(--mauve); color:#fffaf4; font:700 1rem system-ui,sans-serif; cursor:pointer; }
    .submit-button:hover { background:var(--gold); color:var(--plum); }
    .submit-button:disabled { opacity:.65; cursor:wait; }
    .error-message { color:#8a3042; }
    @media (max-width:48rem) { .venue-summary { grid-template-columns:1fr 1fr; } .venue-name { grid-column:1/-1; } .price-summary { grid-template-columns:1fr; } .price-summary h2 { padding:0; border:0; } }
    @media (max-width:36rem) { .booking-shell { padding:var(--space-3); } .booking-heading { align-items:flex-start; } .heading-icon { flex-basis:3rem; width:3rem; height:3rem; } .venue-summary,.form-row { grid-template-columns:1fr; } .venue-name { grid-column:auto; } .venue-fact { padding:var(--space-2) 0 0; border:0; border-block-start:1px solid var(--border); } }
  `,
})
export class VenueBookingPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly venueRepository = inject(VenuesRepository);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly companies = inject(CompaniesRepository);
  private readonly formBuilder = inject(FormBuilder);

  readonly venue = signal<Venue | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly saving = signal(false);
  readonly submitError = signal('');
  readonly events = signal<EventPlan[]>([]);
  readonly today = this.formatDate(new Date());
  readonly form = this.formBuilder.nonNullable.group({
    eventId: [''],
    eventType: ['', Validators.required],
    date: ['', [Validators.required, notPastDate()]],
    guests: [1, [Validators.required, Validators.min(1), Validators.max(10000), wholeGuestCount()]],
    startTime: ['', Validators.required],
    endTime: ['', [Validators.required, endAfterStart()]],
    notes: ['', Validators.maxLength(500)],
  });

  constructor() {
    this.form.controls.startTime.valueChanges.subscribe(() => this.form.controls.endTime.updateValueAndValidity({ emitEvent: false }));
    void this.loadEvents();
    void this.loadVenue();
  }

  selectEvent(eventId: string): void {
    const isOwnedEvent = this.events().some((event) => event.id === eventId && event.userId === this.auth.profile()?.id);
    this.form.controls.eventId.setValue(isOwnedEvent ? eventId : '');
  }

  selectEventFromChange(change: Event): void {
    this.selectEvent((change.target as HTMLSelectElement).value);
  }

  async loadEvents(): Promise<void> {
    try {
      await firstValueFrom(from(this.auth.whenReady()).pipe(timeout({ first: 10000 })));
      const userId = this.auth.profile()?.id;
      if (!userId) { this.events.set([]); return; }
      const events = await firstValueFrom(this.eventsRepository.list({ userId }).pipe(timeout({ first: 10000 })));
      this.events.set(events.filter((event) => event.userId === userId));
      const requestedEventId = this.route.snapshot.queryParamMap.get('eventId');
      if (requestedEventId && this.events().some((event) => event.id === requestedEventId)) {
        this.form.controls.eventId.setValue(requestedEventId);
      }
    } catch {
      this.events.set([]);
    }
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
      const venue = await firstValueFrom(this.venueRepository.get(venueId).pipe(timeout({ first: 10000 })));
      this.venue.set(venue);
      this.form.controls.guests.setValidators([Validators.required, Validators.min(venue.capacity.min), Validators.max(venue.capacity.max), wholeGuestCount()]);
      const availableEventTypes = this.getEventTypeOptions(venue);
      if (availableEventTypes.length === 1) this.form.controls.eventType.setValue(availableEventTypes[0].value);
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
    if (!this.getEventTypeOptions(venue).some((eventType) => eventType.value === formValue.eventType)) {
      this.submitError.set('Choose an event type supported by this venue.');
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
      const acceptedBookings = await firstValueFrom(this.bookingsRepository.list({ kind: 'venue', refId: venueId, date: formValue.date, status: 'accepted' }).pipe(timeout({ first: 10000 })));
      if (acceptedBookings.length > 0) {
        this.submitError.set('This venue is already booked on that date. Choose another date.');
        return;
      }

      await firstValueFrom(from(this.auth.whenReady()).pipe(timeout({ first: 10000 })));
      const profile = this.auth.profile();
      if (!profile) { this.submitError.set('Your account details are not ready. Please sign in again.'); return; }
      const createdAt = new Date().toISOString();
      const createdBooking = await firstValueFrom(this.bookingsRepository.create({
        bookingNo: `VENUE-${Date.now()}`,
        kind: 'venue',
        refId: venue.id,
        refName: venue.name,
        companyId: venue.companyId,
        companyName: venue.company?.name,
        userId: profile.uid,
        ...(this.events().some((event) => event.id === formValue.eventId && event.userId === profile.id) ? { eventId: formValue.eventId } : {}),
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
      }).pipe(timeout({ first: 10000 })));
      await this.notifications.notify(profile.uid, 'booking', 'Booking request sent', `Your venue booking ${createdBooking.bookingNo} was requested.`, '/bookings');
      const company = await firstValueFrom(this.companies.get(venue.companyId)).catch(() => null);
      if (company?.ownerUserId && company.ownerUserId !== profile.uid) {
        await this.notifications.notify(company.ownerUserId, 'booking', 'New booking', `A new venue booking ${createdBooking.bookingNo} needs your review.`, '/seller/bookings');
      }
      await this.router.navigate(['/bookings'], { queryParams: { message: 'venue-booking-created' } });
    } catch { this.submitError.set('Could not send your venue request. Please try again.'); }
    finally { this.saving.set(false); }
  }

  private timeInMinutes(time: string): number | null {
    if (!time) return null;
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  getEventTypeOptions(venue: Venue): Array<{ value: EventPlan['type']; label: string }> {
    const supportedEventTypes = new Set((venue.eventTypes ?? []).map((eventType) => eventType.trim().toLowerCase().replace(/\s+event$/, '')));
    const venueTypes = EVENT_TYPE_OPTIONS.filter((eventType) => supportedEventTypes.has(eventType.value) || supportedEventTypes.has(eventType.label.toLowerCase()));
    return venueTypes.length ? venueTypes : EVENT_TYPE_OPTIONS;
  }

  private formatDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
