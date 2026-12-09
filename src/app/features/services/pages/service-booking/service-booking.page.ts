import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, type AbstractControl, type ValidationErrors, type ValidatorFn } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { FormFieldComponent } from '@shared/ui/form-field.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import type { Service } from '@data/models/service.model';

const EVENT_TYPES = ['Wedding', 'Birthday', 'Corporate event', 'Graduation', 'Other'];

function validBookingDate(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const selectedDate = String(control.value ?? '');
    if (!selectedDate) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const date = new Date(`${selectedDate}T00:00:00`);
    if (Number.isNaN(date.getTime())) return { date: true };
    return date < today ? { pastDate: true } : null;
  };
}

function wholeNumber(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = Number(control.value);
    return Number.isInteger(value) ? null : { integer: true };
  };
}

@Component({
  selector: 'app-service-booking-page',
  imports: [ReactiveFormsModule, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <main class="booking-page">
      <app-page-header title="Book a service" subtitle="Send a booking request to the service provider." />

      <app-data-state
        [loading]="loading()"
        [error]="error()"
        [empty]="!service()"
        emptyTitle="Service not found"
        emptyMessage="This service may have been removed or is no longer available."
        (retry)="loadService()">
        @if (service(); as currentService) {
          <section class="service-summary" aria-label="Selected service">
            <div>
              <p class="eyebrow">{{ currentService.kind }}</p>
              <h2>{{ currentService.name }}</h2>
              <p>{{ currentService.company.name }}</p>
            </div>
            <p class="starting-price">From {{ currentService.pricing.basePrice }} {{ currentService.pricing.currency }}</p>
          </section>

          @if (successMessage()) {
            <p class="success-message" role="status">{{ successMessage() }}</p>
          }

          <form class="booking-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <app-form-field label="Event type" [control]="form.controls.eventType" [required]="true">
              <select formControlName="eventType" required>
                <option value="">Choose an event type</option>
                @for (eventType of eventTypes; track eventType) {
                  <option [value]="eventType">{{ eventType }}</option>
                }
              </select>
            </app-form-field>

            <div class="form-row">
              <app-form-field label="Event date" [control]="form.controls.date" [required]="true">
                <input type="date" formControlName="date" [min]="today" required />
              </app-form-field>

              <app-form-field label="Number of guests" [control]="form.controls.guests" [required]="true">
                <input type="number" formControlName="guests" min="1" max="10000" step="1" required />
              </app-form-field>
            </div>

            <app-form-field label="Event location" [control]="form.controls.address" [required]="true">
              <input type="text" formControlName="address" maxlength="200" autocomplete="street-address" required />
            </app-form-field>

            <app-form-field label="City" [control]="form.controls.city" [required]="true">
              <input type="text" formControlName="city" maxlength="100" autocomplete="address-level2" required />
            </app-form-field>

            @if (currentService.packages.length > 0) {
              <app-form-field label="Package" [control]="form.controls.packageId" [required]="true">
                <select formControlName="packageId" required>
                  <option value="">Choose a package</option>
                  @for (servicePackage of currentService.packages; track servicePackage.id) {
                    <option [value]="servicePackage.id">{{ servicePackage.name }} — {{ servicePackage.price }} {{ currentService.pricing.currency }}</option>
                  }
                </select>
              </app-form-field>
            }

            <app-form-field label="Notes" [control]="form.controls.notes" hint="Optional, up to 500 characters.">
              <textarea formControlName="notes" rows="4" maxlength="500"></textarea>
            </app-form-field>

            <section class="price-summary" aria-live="polite">
              <h3>Price estimate</h3>
              <p>{{ estimatedPrice(currentService) }} {{ currentService.pricing.currency }}</p>
              <small>The provider will confirm the final details and price.</small>
            </section>

            @if (submitError()) {
              <p class="error-message" role="alert">{{ submitError() }}</p>
            }

            <button class="submit-button" type="submit" [disabled]="saving()">
              {{ saving() ? 'Sending request…' : 'Send booking request' }}
            </button>
          </form>
        }
      </app-data-state>
    </main>
  `,
  styles: `
    :host { display: block; }
    .booking-page { width: min(100% - 2rem, 52rem); margin: 0 auto; padding-block: var(--space-5); }
    .service-summary, .price-summary { padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .service-summary { display: flex; justify-content: space-between; align-items: center; gap: var(--space-4); margin-block: var(--space-4); }
    .service-summary h2, .service-summary p, .price-summary h3, .price-summary p { margin: 0; }
    .eyebrow { color: var(--c-muted); text-transform: capitalize; }
    .starting-price { font-weight: 700; white-space: nowrap; }
    .booking-form { display: grid; gap: var(--space-2); margin-block-start: var(--space-4); }
    .form-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
    input, select, textarea { width: 100%; box-sizing: border-box; padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; }
    .price-summary p { margin-block: var(--space-2); font-size: 1.25rem; font-weight: 700; }
    .price-summary small { color: var(--c-muted); }
    .submit-button { justify-self: start; padding: var(--space-3) var(--space-5); border: 0; border-radius: var(--radius); background: var(--c-accent); color: white; font: inherit; font-weight: 700; cursor: pointer; }
    .submit-button:disabled { opacity: .65; cursor: wait; }
    .error-message { color: var(--c-danger); }
    .success-message { color: var(--c-success); }
    @media (max-width: 36rem) { .service-summary, .form-row { grid-template-columns: 1fr; } .service-summary { align-items: start; flex-direction: column; } }
  `,
})
export class ServiceBookingPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly services = inject(ServicesRepository);
  private readonly bookings = inject(BookingsRepository);
  private readonly auth = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);

  readonly eventTypes = EVENT_TYPES;
  readonly today = this.formatDate(new Date());
  readonly service = signal<Service | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly saving = signal(false);
  readonly submitError = signal('');
  readonly successMessage = signal('');

  readonly form = this.formBuilder.nonNullable.group({
    eventType: ['', Validators.required],
    date: ['', [Validators.required, validBookingDate()]],
    guests: [1, [Validators.required, Validators.min(1), Validators.max(10000), wholeNumber()]],
    address: ['', [Validators.required, Validators.maxLength(200)]],
    city: ['', [Validators.required, Validators.maxLength(100)]],
    packageId: [''],
    notes: ['', Validators.maxLength(500)],
  });

  constructor() {
    void this.loadService();
    this.form.controls.guests.valueChanges.subscribe(() => this.form.controls.guests.updateValueAndValidity({ emitEvent: false }));
  }

  async loadService(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.service.set(null);
    const serviceId = this.route.snapshot.paramMap.get('id');
    if (!serviceId) {
      this.error.set('A service was not specified.');
      this.loading.set(false);
      return;
    }

    try {
      const service = await firstValueFrom(this.services.get(serviceId));
      this.service.set(service);
      if (service.packages.length > 0) {
        this.form.controls.packageId.setValidators(Validators.required);
        this.form.controls.packageId.setValue(service.packages[0].id);
      }
      this.form.controls.packageId.updateValueAndValidity();
    } catch {
      this.error.set('Could not load this service. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  estimatedPrice(service: Service): number {
    const packageId = this.form.controls.packageId.value;
    const selectedPackage = service.packages.find((item) => item.id === packageId);
    if (selectedPackage) return selectedPackage.price;
    if (service.pricing.model === 'per-person') return service.pricing.basePrice * this.form.controls.guests.value;
    return service.pricing.basePrice;
  }

  async submit(): Promise<void> {
    this.submitError.set('');
    this.successMessage.set('');
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const service = this.service();
    if (!service) return;
    if (service.status !== 'published') {
      this.submitError.set('This service is not available for booking.');
      return;
    }

    const selectedDate = this.form.controls.date.value;
    if (service.availability.blockedDates?.includes(selectedDate) || selectedDate < service.availability.from || selectedDate > service.availability.to) {
      this.submitError.set('This service is unavailable on the selected date.');
      return;
    }

    this.saving.set(true);
    try {
      await this.auth.whenReady();
      const profile = this.auth.profile();
      if (!profile) {
        this.submitError.set('Your account details are not ready. Please sign in again.');
        return;
      }

      const formValue = this.form.getRawValue();
      const createdAt = new Date().toISOString();
      await firstValueFrom(this.bookings.create({
        bookingNo: `SERVICE-${Date.now()}`,
        kind: 'service',
        refId: service.id,
        refName: service.name,
        companyId: service.companyId,
        userId: profile.uid,
        packageId: formValue.packageId || undefined,
        eventType: formValue.eventType,
        date: formValue.date,
        guests: formValue.guests,
        location: { address: formValue.address.trim(), city: formValue.city.trim() },
        notes: formValue.notes.trim(),
        price: { total: this.estimatedPrice(service), currency: service.pricing.currency },
        status: 'pending',
        statusHistory: [{ status: 'pending', at: createdAt, byUserId: profile.uid }],
      }));

      this.successMessage.set('Your booking request was sent.');
      await this.router.navigate(['/bookings'], { queryParams: { message: 'service-booking-created' } });
    } catch {
      this.submitError.set('Could not send your booking request. Please try again.');
    } finally {
      this.saving.set(false);
    }
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
