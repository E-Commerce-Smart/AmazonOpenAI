import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom, from, timeout } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import type { CateringOffer } from '@data/models/catering-offer.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { FormFieldComponent } from '@shared/ui/form-field.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';

function futureDate(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const dateValue = String(control.value ?? '');
    if (!dateValue) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const chosenDate = new Date(`${dateValue}T00:00:00`);
    if (Number.isNaN(chosenDate.getTime())) return { date: true };
    return chosenDate < today ? { pastDate: true } : null;
  };
}

function wholeGuestCount(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => Number.isInteger(Number(control.value)) ? null : { integer: true };
}

@Component({
  selector: 'app-catering-booking-page',
  imports: [ReactiveFormsModule, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <main class="booking-page">
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!offer()" emptyTitle="Catering offer not found" (retry)="loadOffer()">
        @if (offer(); as currentOffer) {
          <section class="booking-shell">
            <header class="booking-heading">
              <span class="heading-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M5 35h38M9 35a15 15 0 0 1 30 0M5 40h38M24 11V6m0 5h5"/></svg></span>
              <app-page-header title="Request catering" subtitle="Choose a menu and share your event details." />
            </header>
            <section class="offer-summary" aria-label="Selected catering offer">
              <div class="offer-name"><h2>{{ currentOffer.name }}</h2><p>{{ currentOffer.company?.name || 'Catering provider' }}</p></div>
              <p class="offer-fact"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="12" cy="10" r="4"/><path d="M4 25v-2a8 8 0 0 1 16 0v2zM22 8a4 4 0 0 1 0 8m2 2a6 6 0 0 1 4 6v1h-5"/></svg><strong>From {{ pricePerPerson(currentOffer) }} JOD per person</strong></p>
              <p class="offer-fact"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="12" cy="10" r="4"/><path d="M4 25v-2a8 8 0 0 1 16 0v2zM22 8a4 4 0 0 1 0 8m2 2a6 6 0 0 1 4 6v1h-5"/></svg><strong>{{ currentOffer.minimumOrderGuests }}–{{ currentOffer.maxGuests }} guests</strong></p>
            </section>

            <form class="booking-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
              <section class="form-section">
                <h2><span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="4" y="7" width="24" height="21" rx="2"/><path d="M10 3v8m12-8v8M4 13h24M10 18h3m5 0h3m-11 5h3m5 0h3"/></svg></span>Event Details</h2>
                <div class="form-row">
                  <app-form-field label="Event type" [control]="form.controls.eventType" [required]="true">
                    <input type="text" formControlName="eventType" maxlength="80" placeholder="e.g. wedding, birthday, conference" required />
                  </app-form-field>
                  <app-form-field label="Event date" [control]="form.controls.date" [required]="true">
                    <input type="date" formControlName="date" [min]="today" required />
                  </app-form-field>
                </div>
                <div class="form-row guest-row">
                  <app-form-field label="Guest count" [control]="form.controls.guests" [required]="true">
                    <input type="number" formControlName="guests" [min]="currentOffer.minimumOrderGuests" [max]="currentOffer.maxGuests" step="1" required />
                  </app-form-field>
                  <p class="guest-note">Order between {{ currentOffer.minimumOrderGuests }} and {{ currentOffer.maxGuests }} guests.</p>
                </div>
              </section>

              <section class="form-section">
                <h2><span aria-hidden="true"><svg viewBox="0 0 32 32"><path d="m16 3 12 7-12 7L4 10zm-12 13 12 7 12-7M4 23l12 7 12-7"/></svg></span>Package &amp; Delivery</h2>
                @if ((currentOffer.packages ?? []).length > 0) {
                  <app-form-field label="Package" [control]="form.controls.packageId" [required]="true">
                    <select formControlName="packageId" required>
                      @for (offerPackage of (currentOffer.packages ?? []); track offerPackage.id) {
                        <option [value]="offerPackage.id">{{ offerPackage.name }} — {{ offerPackage.pricePerPerson }} per person</option>
                      }
                    </select>
                  </app-form-field>
                }
                <app-form-field label="Delivery address" [control]="form.controls.address" [required]="true">
                  <input type="text" formControlName="address" maxlength="200" autocomplete="street-address" placeholder="Enter delivery address" required />
                </app-form-field>
                <app-form-field label="City" [control]="form.controls.city" [required]="true">
                  <input type="text" formControlName="city" maxlength="100" autocomplete="address-level2" placeholder="Enter city" required />
                </app-form-field>
              </section>

              <section class="form-section">
                <h2><span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="7" y="5" width="18" height="24" rx="2"/><path d="M12 3h8v5h-8zm-1 12h10m-10 5h10m-10 5h7"/></svg></span>Additional Information</h2>
                <div class="form-row">
                  <app-form-field label="Dietary requirements" [control]="form.controls.dietaryRequirements" hint="Optional, up to 500 characters.">
                    <textarea formControlName="dietaryRequirements" rows="3" maxlength="500" placeholder="e.g. vegetarian, allergies, etc."></textarea>
                  </app-form-field>
                  <app-form-field label="Additional notes" [control]="form.controls.notes" hint="Optional, up to 500 characters.">
                    <textarea formControlName="notes" rows="3" maxlength="500" placeholder="Any special requests or details..."></textarea>
                  </app-form-field>
                </div>
              </section>

              @if (submitError()) { <p class="error-message" role="alert">{{ submitError() }}</p> }
              <section class="price-summary" aria-live="polite">
                <h2><span class="total-icon" aria-hidden="true"><svg viewBox="0 0 40 40"><ellipse cx="14" cy="11" rx="9" ry="4"/><path d="M5 11v7c0 2 4 4 9 4 2 0 4-.3 5-.9M5 18v7c0 2 4 4 9 4 2 0 4-.3 5-.9m2-12c0-2 4-4 9-4s9 2 9 4-4 4-9 4-9-2-9-4zm0 0v7c0 2 4 4 9 4s9-2 9-4v-7m-18 7v7c0 2 4 4 9 4s9-2 9-4v-7"/></svg></span>Estimated total</h2>
                <div><strong>{{ estimatedTotal(currentOffer) }} JOD</strong><small>{{ form.controls.guests.value }} guests × {{ pricePerPerson(currentOffer) }} per person</small></div>
                <button class="submit-button" type="submit" [disabled]="saving()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 18-8-7 18-3-8zm8 2 10-10"/></svg>{{ saving() ? 'Sending request…' : 'Send catering request' }}</button>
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
    .booking-shell { padding:var(--space-4); border:1px solid var(--border); border-radius:1.5rem; background:linear-gradient(145deg,#fffaf4,#faf5ee); box-shadow:0 8px 28px rgb(36 27 36 / .1); }
    .booking-heading { display:flex; align-items:center; gap:var(--space-3); margin-block-end:var(--space-4); }
    .booking-heading app-page-header { display:block; flex:1; min-width:0; --space-4:0; }
    .heading-icon { display:grid; flex:0 0 4rem; place-items:center; width:4rem; height:4rem; border-radius:1rem; background:#fae7da; color:var(--mauve); }
    .heading-icon svg { width:1.8rem; height:1.8rem; }
    .heading-icon svg,.form-section h2 svg,.total-icon svg,.submit-button svg,.offer-fact svg { width:1.6rem; height:1.6rem; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
    .offer-fact { display:flex; align-items:center; gap:var(--space-2); padding-inline-start:var(--space-3); border-inline-start:1px solid var(--border); }
    .offer-fact svg { flex:none; color:var(--mauve); }
    :host :is(h1,h2,h3) { color:var(--plum); font-family:Georgia,'Times New Roman',serif; }
    .offer-summary { display:grid; grid-template-columns:minmax(0,1.5fr) repeat(2,minmax(8rem,.7fr)); align-items:center; gap:var(--space-3); margin-block-end:var(--space-4); padding:var(--space-3); border:1px solid var(--border); border-radius:1rem; background:var(--surface); }
    .offer-summary h2,.offer-summary p { margin:0; }
    .offer-name h2 { margin-block-end:.25rem; }
    .offer-name p,.offer-summary p span { color:var(--muted); }
    .offer-summary>p { display:grid; gap:.2rem; padding-inline-start:var(--space-3); border-inline-start:1px solid var(--border); }
    .offer-summary>p.offer-fact { display:flex; }
    .offer-summary>p strong { color:var(--mauve); font-size:1.15rem; }
    .booking-form { display:grid; gap:var(--space-4); }
    .form-section h2 { display:flex; align-items:center; gap:var(--space-2); padding-block-end:var(--space-2); border-block-end:1px solid #d7aebc; }
    .form-section h2 span { display:grid; place-items:center; color:var(--mauve); }
    .form-row { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--space-3); }
    .guest-row { align-items:center; }
    .guest-note { margin:0; padding:var(--space-3); border-radius:.9rem; background:#faeee8; color:#4f3c47; }
    :host :is(input,select,textarea) { width:100%; box-sizing:border-box; padding:var(--space-3); border:1px solid #d8c0ad; border-radius:.75rem; background:var(--surface); color:#261b23; font:inherit; }
    :host :is(input,textarea)::placeholder { color:#62525d; opacity:1; }
    :host textarea { min-height:6rem; resize:vertical; }
    :host input:focus,:host select:focus,:host textarea:focus { outline:2px solid var(--gold); outline-offset:1px; }
    .price-summary { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; gap:var(--space-3); padding:var(--space-4); border-radius:1rem; background:linear-gradient(110deg,#faeee8,#f7e4df); }
    .price-summary h2 { margin:0; padding-inline-end:var(--space-3); border-inline-end:1px solid #d7aebc; }
    .price-summary>div { display:grid; gap:.2rem; }
    .price-summary strong { color:var(--mauve); font-size:1.8rem; }
    .price-summary small { color:var(--muted); }
    .submit-button { display:flex; align-items:center; justify-content:center; gap:var(--space-2); min-height:3.5rem; padding:var(--space-3) var(--space-4); border:0; border-radius:.8rem; background:var(--mauve); color:#fffaf4; font:700 1rem system-ui,sans-serif; cursor:pointer; }
    .submit-button svg { flex:none; }
    .submit-button:hover { background:var(--gold); color:var(--plum); }
    .submit-button:disabled { opacity:.65; cursor:wait; }
    .error-message { color:#8a3042; }
    @media (max-width:48rem) { .offer-summary { grid-template-columns:1fr 1fr; } .offer-name { grid-column:1/-1; } .price-summary { grid-template-columns:1fr; } .price-summary h2 { padding:0; border:0; } }
    @media (max-width:36rem) { .booking-shell { padding:var(--space-3); } .booking-heading { align-items:flex-start; } .heading-icon { flex-basis:3rem; width:3rem; height:3rem; } .offer-summary,.form-row { grid-template-columns:1fr; } .offer-name { grid-column:auto; } .offer-summary>p,.offer-fact { padding:var(--space-2) 0 0; border:0; border-block-start:1px solid var(--border); } .price-summary { align-items:stretch; } }
    /* VELORA look (design layer): later rules win over the older ones above */
    .booking-page { width: min(100% - 2 * var(--gutter), 62rem); }
    :host .booking-shell { border: 1px solid var(--c-card-border); border-radius: var(--radius-xl); background: var(--c-surface); box-shadow: none; }
    :host :is(h1, h2, h3) { color: var(--c-heading); font-weight: 400; }
    :host .form-section h2 { border-block-end: 1px solid var(--c-card-border); }
    :host :is(input, select, textarea) { border: 1px solid var(--c-card-border); border-radius: var(--radius); background: var(--c-bg); }
    :host .price-summary { border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-neutral-bg); }
    :host .price-summary h2 { border-inline-end-color: var(--c-card-border); }
    :host .price-summary strong { color: var(--c-accent); font-family: var(--font-heading); font-weight: 400; }
    :host .submit-button { border-radius: var(--radius); background: var(--c-accent); color: var(--c-on-accent); font-weight: 700; }
    :host .submit-button:hover:not(:disabled) { background: var(--c-gold); color: var(--c-on-gold); }
  `,
})
export class CateringBookingPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cateringRepository = inject(CateringRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly companies = inject(CompaniesRepository);
  private readonly formBuilder = inject(FormBuilder);

  readonly offer = signal<CateringOffer | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly saving = signal(false);
  readonly submitError = signal('');
  readonly today = this.formatDate(new Date());
  readonly form = this.formBuilder.nonNullable.group({
    eventType: ['', [Validators.required, Validators.maxLength(80)]],
    date: ['', [Validators.required, futureDate()]],
    guests: [1, [Validators.required, Validators.min(1), Validators.max(100000), wholeGuestCount()]],
    packageId: [''],
    address: ['', [Validators.required, Validators.maxLength(200)]],
    city: ['', [Validators.required, Validators.maxLength(100)]],
    dietaryRequirements: ['', Validators.maxLength(500)],
    notes: ['', Validators.maxLength(500)],
  });

  constructor() { void this.loadOffer(); }

  async loadOffer(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    const offerId = this.route.snapshot.paramMap.get('id');
    if (!offerId) {
      this.error.set('A catering offer was not specified.');
      this.loading.set(false);
      return;
    }
    try {
      const offer = await firstValueFrom(this.cateringRepository.get(offerId).pipe(timeout({ first: 10000 })));
      this.offer.set(offer);
      this.form.controls.guests.setValidators([Validators.required, Validators.min(offer.minimumOrderGuests), Validators.max(offer.maxGuests), wholeGuestCount()]);
      if ((offer.packages ?? []).length) {
        this.form.controls.packageId.setValidators(Validators.required);
        this.form.controls.packageId.setValue(offer.packages[0].id);
      } else {
        this.form.controls.packageId.clearValidators();
        this.form.controls.packageId.setValue('');
      }
      this.form.controls.guests.updateValueAndValidity();
      this.form.controls.packageId.updateValueAndValidity();
    } catch { this.error.set('Could not load this catering offer. Please try again.'); }
    finally { this.loading.set(false); }
  }

  pricePerPerson(offer: CateringOffer): number {
    const selectedPackage = (offer.packages ?? []).find((item) => item.id === this.form.controls.packageId.value);
    return selectedPackage?.pricePerPerson ?? offer.pricePerPerson;
  }

  estimatedTotal(offer: CateringOffer): number {
    return this.form.controls.guests.value * this.pricePerPerson(offer);
  }

  async submit(): Promise<void> {
    this.submitError.set('');
    if (this.saving()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const offer = this.offer();
    if (!offer) return;
    if (offer.status !== 'published') {
      this.submitError.set('This catering offer is not available for booking.');
      return;
    }
    const formValue = this.form.getRawValue();
    if (offer.availability.blockedDates?.includes(formValue.date) || formValue.date < offer.availability.from || formValue.date > offer.availability.to) {
      this.submitError.set('This caterer is unavailable on the selected date.');
      return;
    }
    if (formValue.guests < offer.minimumOrderGuests || formValue.guests > offer.maxGuests) {
      this.submitError.set(`Order between ${offer.minimumOrderGuests} and ${offer.maxGuests} guests.`);
      return;
    }
    if ((offer.packages ?? []).length && !(offer.packages ?? []).some((item) => item.id === formValue.packageId)) {
      this.submitError.set('Choose an available catering package.');
      return;
    }

    this.saving.set(true);
    try {
      const acceptedBookings = await firstValueFrom(this.bookingsRepository.list({ kind: 'catering', refId: offer.id, date: formValue.date, status: 'accepted' }).pipe(timeout({ first: 10000 })));
      if (acceptedBookings.length > 0) {
        this.submitError.set('This catering offer is already booked on that date. Choose another date.');
        return;
      }
      await firstValueFrom(from(this.auth.whenReady()).pipe(timeout({ first: 10000 })));
      const profile = this.auth.profile();
      if (!profile) { this.submitError.set('Your account details are not ready. Please sign in again.'); return; }
      const createdAt = new Date().toISOString();
      const notes = [formValue.dietaryRequirements.trim() ? `Dietary requirements: ${formValue.dietaryRequirements.trim()}` : '', formValue.notes.trim()].filter(Boolean).join('\n');
      const createdBooking = await firstValueFrom(this.bookingsRepository.create({
        bookingNo: `CATERING-${Date.now()}`,
        kind: 'catering',
        refId: offer.id,
        refName: offer.name,
        companyId: offer.companyId,
        companyName: offer.company?.name,
        userId: profile.uid,
        packageId: formValue.packageId || undefined,
        eventType: formValue.eventType,
        date: formValue.date,
        guests: formValue.guests,
        location: { address: formValue.address.trim(), city: formValue.city.trim() },
        notes,
        price: { total: this.estimatedTotal(offer), currency: 'JOD' },
        status: 'pending',
        statusHistory: [{ status: 'pending', at: createdAt, byUserId: profile.uid }],
      }).pipe(timeout({ first: 10000 })));
      await this.notifications.notify(profile.uid, 'booking', 'Booking request sent', `Your catering booking ${createdBooking.bookingNo} was requested.`, '/bookings');
      const company = await firstValueFrom(this.companies.get(offer.companyId)).catch(() => null);
      if (company?.ownerUserId && company.ownerUserId !== profile.uid) {
        await this.notifications.notify(company.ownerUserId, 'booking', 'New booking', `A new catering booking ${createdBooking.bookingNo} needs your review.`, '/seller/bookings');
      }
      await this.router.navigate(['/bookings'], { queryParams: { message: 'catering-booking-created' } });
    } catch { this.submitError.set('Could not send your catering request. Please try again.'); }
    finally { this.saving.set(false); }
  }

  private formatDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
