import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators, type AbstractControl, type ValidationErrors, type ValidatorFn } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom, from, timeout } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { FormFieldComponent } from '@shared/ui/form-field.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import type { Service } from '@data/models/service.model';
import { estimateServicePrice, isServiceAvailable, serviceQuantityUnit } from './service-booking.logic';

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
      <app-data-state
        [loading]="loading()"
        [error]="error()"
        [empty]="!service()"
        emptyTitle="Service not found"
        emptyMessage="This service may have been removed or is no longer available."
        (retry)="loadService()">
        @if (service(); as currentService) {
          <section class="booking-shell">
            <header class="booking-heading">
              <span class="heading-icon" aria-hidden="true"><svg viewBox="0 0 40 40"><rect x="5" y="13" width="30" height="22" rx="3"/><path d="M14 13V8h12v5M5 21h30m-18-1v5h6v-5"/></svg></span>
              <app-page-header title="Book a service" subtitle="Send a booking request to the service provider." />
            </header>
            <section class="service-summary" aria-label="Selected service">
              <div class="service-name"><p class="eyebrow">{{ currentService.kind }}</p><h2>{{ currentService.name }}</h2><p>{{ currentService.company?.name || 'Service provider' }}</p></div>
              <p class="starting-price"><strong>From {{ currentService.pricing.basePrice }} {{ currentService.pricing.currency }}</strong><span>{{ currentService.pricing.model }}</span></p>
            </section>

            @if (successMessage()) { <p class="success-message" role="status">{{ successMessage() }}</p> }

            @if (currentService.status === 'published') {
            <form class="booking-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
              <section class="form-section">
                <h2><span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="4" y="7" width="24" height="21" rx="2"/><path d="M10 3v8m12-8v8M4 13h24M10 18h3m5 0h3m-11 5h3m5 0h3"/></svg></span>Event Details</h2>
                <div class="form-row">
                  <app-form-field label="Event type" [control]="form.controls.eventType" [required]="true">
                    <select formControlName="eventType" required>
                      <option value="">Choose an event type</option>
                      @for (eventType of eventTypes; track eventType) { <option [value]="eventType">{{ eventType }}</option> }
                    </select>
                  </app-form-field>
                  <app-form-field label="Event date" [control]="form.controls.date" [required]="true">
                    <input type="date" formControlName="date" [min]="today" required />
                  </app-form-field>
                </div>
                <app-form-field label="Event start time" [control]="form.controls.startTime" [required]="true">
                  <input type="time" formControlName="startTime" required />
                </app-form-field>
                <app-form-field label="Number of guests" [control]="form.controls.guests" [required]="true">
                  <input type="number" formControlName="guests" min="1" max="10000" step="1" placeholder="Enter guest count" required />
                </app-form-field>
                @if (quantityUnit(currentService); as unit) {
                  <app-form-field [label]="'Duration (' + unit + ')'" [control]="form.controls.quantity" [required]="true">
                    <input type="number" formControlName="quantity" min="1" max="10000" step="1" required />
                  </app-form-field>
                }
              </section>

              <section class="form-section">
                <h2><span aria-hidden="true"><svg viewBox="0 0 32 32"><path d="m16 3 12 7-12 7L4 10zm-12 13 12 7 12-7M4 23l12 7 12-7"/></svg></span>Package &amp; Location</h2>
                @if ((currentService.packages ?? []).length > 0) {
                  <app-form-field label="Package" [control]="form.controls.packageId" [required]="true">
                    <select formControlName="packageId" required>
                      <option value="">Choose a package</option>
                      @for (servicePackage of currentService.packages; track servicePackage.id) { <option [value]="servicePackage.id">{{ servicePackage.name }} — {{ servicePackage.price }} {{ currentService.pricing.currency }}</option> }
                    </select>
                  </app-form-field>
                }
                <app-form-field label="Event location" [control]="form.controls.address" [required]="true">
                  <input type="text" formControlName="address" maxlength="200" autocomplete="street-address" placeholder="Enter event address" required />
                </app-form-field>
                <app-form-field label="City" [control]="form.controls.city" [required]="true">
                  <input type="text" formControlName="city" maxlength="100" autocomplete="address-level2" placeholder="Enter city" required />
                </app-form-field>
              </section>

              <section class="form-section">
                <h2><span aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="7" y="5" width="18" height="24" rx="2"/><path d="M12 3h8v5h-8zm-1 12h10m-10 5h10m-10 5h7"/></svg></span>Additional Information</h2>
                <app-form-field label="Notes" [control]="form.controls.notes" hint="Optional, up to 500 characters.">
                  <textarea formControlName="notes" rows="4" maxlength="500" placeholder="Any special requests or details..."></textarea>
                </app-form-field>
              </section>

              @if (submitError()) { <p class="error-message" role="alert">{{ submitError() }}</p> }
              <section class="price-summary" aria-live="polite">
                <h2><span class="total-icon" aria-hidden="true"><svg viewBox="0 0 40 40"><ellipse cx="14" cy="11" rx="9" ry="4"/><path d="M5 11v7c0 2 4 4 9 4 2 0 4-.3 5-.9M5 18v7c0 2 4 4 9 4 2 0 4-.3 5-.9m2-12c0-2 4-4 9-4s9 2 9 4-4 4-9 4-9-2-9-4zm0 0v7c0 2 4 4 9 4s9-2 9-4v-7m-18 7v7c0 2 4 4 9 4s9-2 9-4v-7"/></svg></span>Price estimate</h2>
                <div><strong>{{ estimatedPrice(currentService) }} {{ currentService.pricing.currency }}</strong><small>The provider will confirm the final details and price.</small></div>
                <button class="submit-button" type="submit" [disabled]="saving()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 18-8-7 18-3-8zm8 2 10-10"/></svg>{{ saving() ? 'Sending request…' : 'Send booking request' }}</button>
              </section>
            </form>
            } @else {
              <p class="error-message" role="status">This service is not available for booking.</p>
            }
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
    .heading-icon svg,.form-section h2 svg,.total-icon svg,.submit-button svg { width:1.6rem; height:1.6rem; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
    :host :is(h1,h2,h3) { color:var(--plum); font-family:Georgia,'Times New Roman',serif; }
    .service-summary { display:grid; grid-template-columns:minmax(0,1.5fr) minmax(10rem,.8fr); align-items:center; gap:var(--space-3); margin-block-end:var(--space-4); padding:var(--space-3); border:1px solid var(--border); border-radius:1rem; background:var(--surface); }
    .service-name h2,.service-name p,.service-name .eyebrow { margin:0; }
    .service-name .eyebrow,.starting-price span { color:var(--muted); }
    .starting-price { display:grid; gap:.2rem; padding-inline-start:var(--space-3); border-inline-start:1px solid var(--border); }
    .starting-price strong { color:var(--mauve); font-size:1.15rem; }
    .booking-form { display:grid; gap:var(--space-4); }
    .form-section h2 { display:flex; align-items:center; gap:var(--space-2); padding-block-end:var(--space-2); border-block-end:1px solid #d7aebc; }
    .form-section h2 span { display:grid; place-items:center; color:var(--mauve); }
    .form-row { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--space-3); }
    :host :is(input,select,textarea) { width:100%; box-sizing:border-box; padding:var(--space-3); border:1px solid #d8c0ad; border-radius:.75rem; background:var(--surface); color:#261b23; font:inherit; }
    :host :is(input,textarea)::placeholder { color:#62525d; opacity:1; }
    :host textarea { min-height:6rem; resize:vertical; }
    :host input:focus,:host select:focus,:host textarea:focus { outline:2px solid var(--gold); outline-offset:1px; }
    .price-summary { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; gap:var(--space-3); padding:var(--space-4); border-radius:1rem; background:linear-gradient(110deg,#faeee8,#f7e4df); }
    .price-summary h2 { display:flex; align-items:center; gap:var(--space-2); margin:0; padding-inline-end:var(--space-3); border-inline-end:1px solid #d7aebc; }
    .price-summary>div { display:grid; gap:.2rem; }
    .price-summary strong { color:var(--mauve); font-size:1.8rem; }
    .price-summary small { color:var(--muted); }
    .submit-button { display:flex; align-items:center; justify-content:center; gap:var(--space-2); min-height:3.5rem; padding:var(--space-3) var(--space-4); border:0; border-radius:.8rem; background:var(--mauve); color:#fffaf4; font:700 1rem system-ui,sans-serif; cursor:pointer; }
    .total-icon { display:grid; place-items:center; width:3rem; aspect-ratio:1; border-radius:.7rem; background:#fae7da; color:var(--mauve); }
    .submit-button:hover { background:var(--gold); color:var(--plum); }
    .submit-button:disabled { opacity:.65; cursor:wait; }
    .error-message { color:#8a3042; }
    .success-message { color:#376548; }
    @media (max-width:48rem) { .price-summary { grid-template-columns:1fr; } .price-summary h2 { padding:0; border:0; } }
    @media (max-width:36rem) { .booking-shell { padding:var(--space-3); } .booking-heading { align-items:flex-start; } .heading-icon { flex-basis:3rem; width:3rem; height:3rem; } .service-summary,.form-row { grid-template-columns:1fr; } .starting-price { padding:var(--space-2) 0 0; border:0; border-block-start:1px solid var(--border); } }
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
export class ServiceBookingPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly services = inject(ServicesRepository);
  private readonly bookings = inject(BookingsRepository);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly companies = inject(CompaniesRepository);
  private readonly formBuilder = inject(FormBuilder);

  readonly eventTypes = EVENT_TYPES;
  readonly today = this.formatDate(new Date());
  readonly service = signal<Service | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly saving = signal(false);
  readonly submitError = signal('');
  readonly successMessage = signal('');
  private requestNumber = 0;

  readonly form = this.formBuilder.nonNullable.group({
    eventType: ['', Validators.required],
    date: ['', [Validators.required, validBookingDate()]],
    startTime: ['', Validators.required],
    guests: [1, [Validators.required, Validators.min(1), Validators.max(10000), wholeNumber()]],
    quantity: [1, [Validators.required, Validators.min(1), Validators.max(10000), wholeNumber()]],
    address: ['', [Validators.required, Validators.maxLength(200)]],
    city: ['', [Validators.required, Validators.maxLength(100)]],
    packageId: [''],
    notes: ['', Validators.maxLength(500)],
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      void this.loadService(params.get('id'));
    });
    this.form.controls.guests.valueChanges.subscribe(() => this.form.controls.guests.updateValueAndValidity({ emitEvent: false }));
  }

  async loadService(serviceId = this.route.snapshot.paramMap.get('id')): Promise<void> {
    const request = ++this.requestNumber;
    this.loading.set(true);
    this.error.set('');
    this.service.set(null);
    this.submitError.set('');
    if (!serviceId) {
      this.error.set('A service was not specified.');
      this.loading.set(false);
      return;
    }

    try {
      const service = await this.getService(serviceId);
      if (request !== this.requestNumber) return;
      this.service.set(service);
      if ((service.packages ?? []).length > 0) {
        this.form.controls.packageId.setValidators(Validators.required);
        this.form.controls.packageId.setValue(service.packages[0].id);
      } else {
        this.form.controls.packageId.clearValidators();
        this.form.controls.packageId.setValue('');
      }
      this.form.controls.packageId.updateValueAndValidity();
      if (serviceQuantityUnit(service)) {
        this.form.controls.quantity.setValidators([Validators.required, Validators.min(1), Validators.max(10000), wholeNumber()]);
      } else {
        this.form.controls.quantity.clearValidators();
      }
      this.form.controls.quantity.updateValueAndValidity();
    } catch {
      if (request !== this.requestNumber) return;
      this.error.set('Could not load this service. Please try again.');
    } finally {
      if (request === this.requestNumber) this.loading.set(false);
    }
  }

  private async getService(serviceId: string): Promise<Service> {
    try {
      return await firstValueFrom(this.services.get(serviceId).pipe(timeout({ first: 10000 })));
    } catch {
      const services = await firstValueFrom(this.services.list({ id: serviceId }).pipe(timeout({ first: 10000 })));
      const service = services.find((item) => item.id === serviceId);
      if (!service) throw new Error('Service not found');
      return service;
    }
  }

  estimatedPrice(service: Service): number {
    return estimateServicePrice(
      service,
      this.form.controls.guests.value,
      this.form.controls.quantity.value,
      this.form.controls.packageId.value,
    );
  }

  quantityUnit(service: Service): string | null {
    return serviceQuantityUnit(service);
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
    const quantityUnit = serviceQuantityUnit(service);
    const quantity = this.form.controls.quantity.value;
    if (!isServiceAvailable(service, selectedDate, quantity, quantityUnit)) {
      this.submitError.set('This service is unavailable on the selected date.');
      return;
    }

    this.saving.set(true);
    try {
      await firstValueFrom(from(this.auth.whenReady()).pipe(timeout({ first: 10000 })));
      const profile = this.auth.profile();
      if (!profile) {
        this.submitError.set('Your account details are not ready. Please sign in again.');
        return;
      }

      const formValue = this.form.getRawValue();
      const createdAt = new Date().toISOString();
      const createdBooking = await firstValueFrom(this.bookings.create({
        bookingNo: `SERVICE-${Date.now()}`,
        kind: 'service',
        refId: service.id,
        refName: service.name,
        companyId: service.companyId,
        companyName: service.company?.name,
        userId: profile.uid,
        packageId: formValue.packageId || undefined,
        eventType: formValue.eventType,
        date: formValue.date,
        startTime: formValue.startTime,
        quantity: quantityUnit ? formValue.quantity : undefined,
        quantityUnit: quantityUnit ?? undefined,
        guests: formValue.guests,
        location: { address: formValue.address.trim(), city: formValue.city.trim() },
        notes: formValue.notes.trim(),
        price: { total: this.estimatedPrice(service), currency: service.pricing.currency },
        status: 'pending',
        statusHistory: [{ status: 'pending', at: createdAt, byUserId: profile.uid }],
      }).pipe(timeout({ first: 10000 })));
      await this.notifications.notify(profile.uid, 'booking', 'Booking request sent', `Your service booking ${createdBooking.bookingNo} was requested.`, '/bookings');
      const company = await firstValueFrom(this.companies.get(service.companyId)).catch(() => null);
      if (company?.ownerUserId && company.ownerUserId !== profile.uid) {
        await this.notifications.notify(company.ownerUserId, 'booking', 'New booking', `A new service booking ${createdBooking.bookingNo} needs your review.`, '/seller/bookings');
      }

      this.successMessage.set('Your booking request was sent.');
      await this.router.navigate(['/bookings'], { queryParams: { message: 'service-booking-created' } });
    } catch {
      this.submitError.set('Could not confirm your account or send the booking request. Check your connection and try again.');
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
