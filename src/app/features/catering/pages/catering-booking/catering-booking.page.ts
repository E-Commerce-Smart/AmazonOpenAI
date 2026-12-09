import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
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
      <app-page-header title="Request catering" subtitle="Choose a menu and share your event details." />
      <app-data-state [loading]="loading()" [error]="error()" [empty]="!offer()" emptyTitle="Catering offer not found" (retry)="loadOffer()">
        @if (offer(); as currentOffer) {
          <section class="offer-summary">
            <h2>{{ currentOffer.name }}</h2>
            <p>{{ currentOffer.company.name }}</p>
            <p>From {{ currentOffer.pricePerPerson }} per person · {{ currentOffer.minimumOrderGuests }}–{{ currentOffer.maxGuests }} guests</p>
          </section>

          <form class="booking-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <app-form-field label="Event type" [control]="form.controls.eventType" [required]="true">
              <input type="text" formControlName="eventType" maxlength="80" required />
            </app-form-field>
            <div class="form-row">
              <app-form-field label="Event date" [control]="form.controls.date" [required]="true">
                <input type="date" formControlName="date" [min]="today" required />
              </app-form-field>
              <app-form-field label="Guest count" [control]="form.controls.guests" [required]="true" [hint]="'Order between ' + currentOffer.minimumOrderGuests + ' and ' + currentOffer.maxGuests + ' guests.'">
                <input type="number" formControlName="guests" [min]="currentOffer.minimumOrderGuests" [max]="currentOffer.maxGuests" step="1" required />
              </app-form-field>
            </div>

            @if (currentOffer.packages.length > 0) {
              <app-form-field label="Package" [control]="form.controls.packageId" [required]="true">
                <select formControlName="packageId" required>
                  @for (offerPackage of currentOffer.packages; track offerPackage.id) {
                    <option [value]="offerPackage.id">{{ offerPackage.name }} — {{ offerPackage.pricePerPerson }} per person</option>
                  }
                </select>
              </app-form-field>
            }

            <app-form-field label="Delivery address" [control]="form.controls.address" [required]="true">
              <input type="text" formControlName="address" maxlength="200" autocomplete="street-address" required />
            </app-form-field>
            <app-form-field label="City" [control]="form.controls.city" [required]="true">
              <input type="text" formControlName="city" maxlength="100" autocomplete="address-level2" required />
            </app-form-field>
            <app-form-field label="Dietary requirements" [control]="form.controls.dietaryRequirements" hint="Optional, up to 500 characters.">
              <textarea formControlName="dietaryRequirements" rows="3" maxlength="500"></textarea>
            </app-form-field>
            <app-form-field label="Additional notes" [control]="form.controls.notes" hint="Optional, up to 500 characters.">
              <textarea formControlName="notes" rows="3" maxlength="500"></textarea>
            </app-form-field>

            <section class="price-summary" aria-live="polite">
              <h3>Estimated total</h3>
              <p>{{ estimatedTotal(currentOffer) }} JOD</p>
              <small>{{ form.controls.guests.value }} guests × {{ pricePerPerson(currentOffer) }} per person</small>
            </section>
            @if (submitError()) { <p class="error-message" role="alert">{{ submitError() }}</p> }
            <button class="submit-button" type="submit" [disabled]="saving()">{{ saving() ? 'Sending request…' : 'Send catering request' }}</button>
          </form>
        }
      </app-data-state>
    </main>
  `,
  styles: `
    :host { display: block; }
    .booking-page { width: min(100% - 2rem, 52rem); margin-inline: auto; padding-block: var(--space-5); }
    .offer-summary, .price-summary { padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .offer-summary h2, .offer-summary p, .price-summary h3 { margin-block: var(--space-1); }
    .booking-form { display: grid; gap: var(--space-2); margin-block-start: var(--space-4); }
    .form-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
    input, select, textarea { width: 100%; box-sizing: border-box; padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; }
    .price-summary p { font-size: 1.3rem; font-weight: 700; }
    .price-summary small { color: var(--c-muted); }
    .submit-button { justify-self: start; padding: var(--space-3) var(--space-5); border: 0; border-radius: var(--radius); background: var(--c-accent); color: white; font: inherit; font-weight: 700; cursor: pointer; }
    .submit-button:disabled { opacity: .6; cursor: wait; }
    .error-message { color: var(--c-danger); }
    @media (max-width: 36rem) { .form-row { grid-template-columns: 1fr; } }
  `,
})
export class CateringBookingPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cateringRepository = inject(CateringRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly auth = inject(AuthService);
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
      const offer = await firstValueFrom(this.cateringRepository.get(offerId));
      this.offer.set(offer);
      this.form.controls.guests.setValidators([Validators.required, Validators.min(offer.minimumOrderGuests), Validators.max(offer.maxGuests), wholeGuestCount()]);
      if (offer.packages.length) {
        this.form.controls.packageId.setValidators(Validators.required);
        this.form.controls.packageId.setValue(offer.packages[0].id);
      }
      this.form.controls.guests.updateValueAndValidity();
      this.form.controls.packageId.updateValueAndValidity();
    } catch { this.error.set('Could not load this catering offer. Please try again.'); }
    finally { this.loading.set(false); }
  }

  pricePerPerson(offer: CateringOffer): number {
    const selectedPackage = offer.packages.find((item) => item.id === this.form.controls.packageId.value);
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

    this.saving.set(true);
    try {
      await this.auth.whenReady();
      const profile = this.auth.profile();
      if (!profile) { this.submitError.set('Your account details are not ready. Please sign in again.'); return; }
      const createdAt = new Date().toISOString();
      const notes = [formValue.dietaryRequirements.trim() ? `Dietary requirements: ${formValue.dietaryRequirements.trim()}` : '', formValue.notes.trim()].filter(Boolean).join('\n');
      await firstValueFrom(this.bookingsRepository.create({
        bookingNo: `CATERING-${Date.now()}`,
        kind: 'catering',
        refId: offer.id,
        refName: offer.name,
        companyId: offer.companyId,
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
      }));
      await this.router.navigate(['/bookings'], { queryParams: { message: 'catering-booking-created' } });
    } catch { this.submitError.set('Could not send your catering request. Please try again.'); }
    finally { this.saving.set(false); }
  }

  private formatDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
