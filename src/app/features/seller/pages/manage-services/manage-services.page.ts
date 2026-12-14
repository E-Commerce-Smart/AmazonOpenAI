// URL: /seller/services
import { CurrencyPipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators, type ValidatorFn } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { firstValueFrom, map } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { quantity } from '@core/validation/validators';
import type { Booking } from '@data/models/booking.model';
import type { CateringOffer } from '@data/models/catering-offer.model';
import type { EventPackage } from '@data/models/event-package.model';
import type { Product } from '@data/models/product.model';
import type { Service } from '@data/models/service.model';
import type { Venue } from '@data/models/venue.model';
import { CateringRepository } from '@data/repositories/catering.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { PackagesRepository } from '@data/repositories/packages.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { addDays, todayKey } from '../../seller.logic';

type OfferCollection = 'services' | 'venues' | 'catering' | 'packages';
type OfferCategory = Service['kind'] | Exclude<OfferCollection, 'services'>;
type SavedAvailability = Service['availability'] & { fromTime?: string; toTime?: string };

const OFFER_CATEGORIES: ReadonlyArray<{ value: OfferCategory; label: string }> = [
  { value: 'venues', label: 'Venue & Space Booking' },
  { value: 'catering', label: 'Food & Catering' },
  { value: 'planning', label: 'Event Planning & Organization' },
  { value: 'decoration', label: 'Decoration & Design' },
  { value: 'photography', label: 'Photography & Media Production' },
  { value: 'technical', label: 'Sound, Lighting & Technical Setup' },
  { value: 'transport', label: 'Transport, Delivery & Setup' },
  { value: 'packages', label: 'Packages' },
  { value: 'other', label: 'Other Services' },
];

const availabilityRange: ValidatorFn = (form) => {
  const fromDate = form.get('availableFrom')?.value;
  const toDate = form.get('availableTo')?.value;
  if (!fromDate || !toDate) return null;
  const start = Date.parse(fromDate + 'T' + (form.get('fromTime')?.value || '00:00') + 'Z');
  const end = Date.parse(toDate + 'T' + (form.get('toTime')?.value || '23:59') + 'Z');
  return end > start ? null : { availabilityRange: true };
};
type ManagedItem = Service | Venue | CateringOffer | EventPackage;
interface PackageOption { id: string; name: string; type: 'product' | 'service' | 'venue' | 'catering'; price: number; }

import { SELLER_IMAGE_SOURCE, SellerImagePickerComponent } from '../../seller-image-picker.component';
import { SellerBlockedDatesComponent } from '../../seller-blocked-dates.component';
import { SellerSuccessDialogComponent } from '../../seller-success-dialog.component';

@Component({
  selector: 'app-manage-services-page',
  styleUrls: ['../../seller-theme.scss', '../../seller-theme-polish.scss', '../../seller-compact-forms.scss'],
  imports: [SellerBlockedDatesComponent, SellerSuccessDialogComponent, SellerImagePickerComponent, CurrencyPipe, NgTemplateOutlet, ReactiveFormsModule, AiSlot, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Services" subtitle="Manage every offer customers can book from your company.">
        <button class="primary" type="button" (click)="openCreate()">Add service</button>
      </app-page-header>
      <div class="toolbar offer-filter">
        <label for="seller-offer-filter">Service category</label>
        <select id="seller-offer-filter" #filterSelect [value]="filter()" (change)="setFilter(filterSelect.value)">
          <option value="all">All categories</option>
          @for (category of categories; track category.value) {
            <option [value]="category.value">{{ category.label }}</option>
          }
        </select>
        <span class="filter-count" aria-live="polite">{{ currentItems().length }} offers</span>
      </div>
      <app-seller-success-dialog [message]="message()" (dismissed)="message.set(null)" /> @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="currentItems().length === 0" emptyTitle="No offers in this category" [emptyMessage]="filter() === 'all' ? 'Add a service to get started.' : 'Choose another category or add an offer in this category.'" (retry)="load()">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Availability</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              @for (row of currentItems(); track row.key) {
                <tr>
                  <td><strong>{{ row.item.name }}</strong><small>{{ row.item.description }}</small></td>
                  <td>{{ categoryLabel(row.category) }}</td>
                  <td class="offer-price">{{ priceOf(row.item) | currency:currencyOf(row.item):'symbol':'1.3-3' }}</td>
                  <td>{{ availabilityOf(row.item) }}</td>
                  <td class="offer-status"><app-status-badge [status]="row.item.status" /></td>
                  <td class="action-cell">
                    <div class="row-actions">
                      <button type="button" (click)="openEdit(row.item)">Edit</button>
                      <button class="danger-text" type="button" [disabled]="isCheckingDelete() || isDeleting()" (click)="requestDelete(row.item)">{{ isCheckingDelete() ? 'Checking…' : 'Delete' }}</button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </app-data-state>
      @if (formOpen()) {
        <div class="backdrop"><div class="modal listing-form">
          <div class="head">
            <h2>{{ editingItem() ? 'Edit' : 'Add' }} {{ singular(formType()) }}</h2>
            <button type="button" aria-label="Close" (click)="closeForm()">×</button>
          </div>
          <div class="offer-category">
            <label for="seller-offer-category">Service category *</label>
            <select id="seller-offer-category" #categorySelect [value]="formCategory()" [disabled]="isSaving()"
              (change)="setFormCategory(categorySelect.value)">
              @for (category of categories; track category.value) {
                @if (!editingItem() || collectionOf(category.value) === formType()) {
                  <option [value]="category.value" [selected]="category.value === formCategory()">{{ category.label }}</option>
                }
              }
            </select>
          </div>
          @if (saveError()) { <p class="error form-error" role="alert">{{ saveError() }}</p> }
          @switch (formType()) {
            @case ('services') {
              <form [formGroup]="serviceForm" (ngSubmit)="saveService()" novalidate>
                <app-form-field label="Name" [control]="serviceForm.controls.name" [required]="true">
                  <input type="text" [formControl]="serviceForm.controls.name" />
                </app-form-field>
                <app-form-field label="Description" [control]="serviceForm.controls.description" [required]="true">
                  <textarea rows="4" [formControl]="serviceForm.controls.description"></textarea>
                </app-form-field>
                <div class="two">
                  <app-form-field label="Price model" [control]="serviceForm.controls.priceModel" [required]="true">
                    <select [formControl]="serviceForm.controls.priceModel">
                      <option value="fixed">Fixed</option><option value="per-hour">Per hour</option>
                      <option value="per-day">Per day</option><option value="per-person">Per person</option>
                    </select>
                  </app-form-field>
                  <app-form-field label="Base price" [control]="serviceForm.controls.basePrice" [required]="true">
                    <input type="number" min="0" step="0.001" [formControl]="serviceForm.controls.basePrice" />
                  </app-form-field>
                </div>
                <app-form-field label="Covered locations" [control]="serviceForm.controls.locations" [required]="true" hint="Comma-separated cities">
                  <input type="text" [formControl]="serviceForm.controls.locations" />
                </app-form-field>
                <app-seller-image-picker label="Photo" [control]="serviceForm.controls.imageUrl" [disabled]="isSaving()" />
                <ng-container *ngTemplateOutlet="availabilityFields; context: { form: serviceForm }" />
                <div class="modal-actions">
                  <button type="button" (click)="closeForm()">Cancel</button>
                  <button class="primary" type="submit" [disabled]="isSaving() || serviceForm.pending">{{ isSaving() ? 'Saving…' : 'Save service' }}</button>
                </div>
              </form>
            }
          @case ('venues') { <form [formGroup]="venueForm" (ngSubmit)="saveVenue()" novalidate><div class="two"><app-form-field label="Venue name" [control]="venueForm.controls.name" [required]="true"><input type="text" [formControl]="venueForm.controls.name" /></app-form-field><app-form-field label="City" [control]="venueForm.controls.city" [required]="true"><input type="text" [formControl]="venueForm.controls.city" /></app-form-field></div><app-form-field label="Description" [control]="venueForm.controls.description" [required]="true"><textarea rows="4" [formControl]="venueForm.controls.description"></textarea></app-form-field><app-form-field label="Address" [control]="venueForm.controls.address" [required]="true"><input type="text" [formControl]="venueForm.controls.address" /></app-form-field><div class="three"><app-form-field label="Minimum capacity" [control]="venueForm.controls.capacityMin" [required]="true"><input type="number" min="1" [formControl]="venueForm.controls.capacityMin" /></app-form-field><app-form-field label="Maximum capacity" [control]="venueForm.controls.capacityMax" [required]="true"><input type="number" min="1" [formControl]="venueForm.controls.capacityMax" /></app-form-field><app-form-field label="Area (m²)" [control]="venueForm.controls.areaSqm" [required]="true"><input type="number" min="1" [formControl]="venueForm.controls.areaSqm" /></app-form-field></div><div class="two"><app-form-field label="Price" [control]="venueForm.controls.price" [required]="true"><input type="number" min="0" step="0.001" [formControl]="venueForm.controls.price" /></app-form-field><app-form-field label="Price model" [control]="venueForm.controls.priceModel" [required]="true"><select [formControl]="venueForm.controls.priceModel"><option value="per-hour">Per hour</option><option value="per-day">Per day</option></select></app-form-field></div><app-form-field label="Amenities" [control]="venueForm.controls.amenities" [required]="true" hint="Comma-separated"><input type="text" [formControl]="venueForm.controls.amenities" /></app-form-field><app-form-field label="Booking terms" [control]="venueForm.controls.bookingTerms" [required]="true"><textarea rows="3" [formControl]="venueForm.controls.bookingTerms"></textarea></app-form-field><app-seller-image-picker label="Photo" [control]="venueForm.controls.imageUrl" [disabled]="isSaving()" /><ng-container *ngTemplateOutlet="availabilityFields; context: { form: venueForm }" /><div class="modal-actions"><button type="button" (click)="closeForm()">Cancel</button><button class="primary" type="submit" [disabled]="isSaving() || venueForm.pending">{{ isSaving() ? 'Saving…' : 'Save venue' }}</button></div></form> }
          @case ('catering') { <form [formGroup]="cateringForm" (ngSubmit)="saveCatering()" novalidate><div class="two"><app-form-field label="Offer name" [control]="cateringForm.controls.name" [required]="true"><input type="text" [formControl]="cateringForm.controls.name" /></app-form-field><app-form-field label="Kind" [control]="cateringForm.controls.kind" [required]="true"><select [formControl]="cateringForm.controls.kind"><option value="buffet">Buffet</option><option value="meal">Meal</option><option value="dessert">Dessert</option><option value="beverage">Beverage</option><option value="coffee">Coffee</option><option value="live-station">Live station</option><option value="staff">Staff</option></select></app-form-field></div><app-form-field label="Description" [control]="cateringForm.controls.description" [required]="true"><textarea rows="4" [formControl]="cateringForm.controls.description"></textarea></app-form-field><div class="three"><app-form-field label="Price per person" [control]="cateringForm.controls.pricePerPerson" [required]="true"><input type="number" min="0" step="0.001" [formControl]="cateringForm.controls.pricePerPerson" /></app-form-field><app-form-field label="Minimum guests" [control]="cateringForm.controls.minimumGuests" [required]="true"><input type="number" min="1" [formControl]="cateringForm.controls.minimumGuests" /></app-form-field><app-form-field label="Maximum guests" [control]="cateringForm.controls.maximumGuests" [required]="true"><input type="number" min="1" [formControl]="cateringForm.controls.maximumGuests" /></app-form-field></div><app-form-field label="Menu items" [control]="cateringForm.controls.menu" [required]="true" hint="One item per line"><textarea rows="4" [formControl]="cateringForm.controls.menu"></textarea></app-form-field><app-form-field label="Lead time (hours)" [control]="cateringForm.controls.leadTimeHours" [required]="true"><input type="number" min="0" [formControl]="cateringForm.controls.leadTimeHours" /></app-form-field><app-seller-image-picker label="Photo" [control]="cateringForm.controls.imageUrl" [disabled]="isSaving()" /><ng-container *ngTemplateOutlet="availabilityFields; context: { form: cateringForm }" /><div class="modal-actions"><button type="button" (click)="closeForm()">Cancel</button><button class="primary" type="submit" [disabled]="isSaving() || cateringForm.pending">{{ isSaving() ? 'Saving…' : 'Save catering' }}</button></div></form> }
          @case ('packages') { <form [formGroup]="packageForm" (ngSubmit)="savePackage()" novalidate><app-ai-slot feature="package-builder" label="Build a package with AI" /><div class="two"><app-form-field label="Package name" [control]="packageForm.controls.name" [required]="true"><input type="text" [formControl]="packageForm.controls.name" /></app-form-field><app-form-field label="Event type" [control]="packageForm.controls.eventType" [required]="true"><input type="text" [formControl]="packageForm.controls.eventType" /></app-form-field></div><app-form-field label="Description" [control]="packageForm.controls.description" [required]="true"><textarea rows="4" [formControl]="packageForm.controls.description"></textarea></app-form-field><div class="three"><app-form-field label="Minimum guests" [control]="packageForm.controls.guestMin" [required]="true"><input type="number" min="1" [formControl]="packageForm.controls.guestMin" /></app-form-field><app-form-field label="Maximum guests" [control]="packageForm.controls.guestMax" [required]="true"><input type="number" min="1" [formControl]="packageForm.controls.guestMax" /></app-form-field><app-form-field label="Status" [control]="packageForm.controls.status" [required]="true"><select [formControl]="packageForm.controls.status"><option value="draft">Draft</option><option value="published">Published</option><option value="hidden">Hidden</option></select></app-form-field></div><div class="section-head"><h3>Included items *</h3><button class="form-add" type="button" (click)="addPackageItem()">Add item</button></div><div formArrayName="items">@for (group of packageItems.controls; track group) { <div class="package-row" [formGroupName]="$index"><select aria-label="Included item" formControlName="optionKey" (change)="applyPackageOption($index)"><option value="">Choose an item</option>@for (option of packageOptions(); track option.type + option.id) { <option [value]="option.type + ':' + option.id">{{ option.type }} · {{ option.name }}</option> }</select><input aria-label="Quantity" type="number" min="1" formControlName="quantity" /><input aria-label="Unit price" type="number" min="0" step="0.001" formControlName="unitPrice" /><button class="form-remove" type="button" (click)="packageItems.removeAt($index)">Remove</button></div> }</div><div class="package-total"><span>Calculated total</span><strong>{{ packageTotal() | currency:'JOD':'symbol':'1.3-3' }}</strong></div><div class="modal-actions"><button type="button" (click)="closeForm()">Cancel</button><button class="primary" type="submit" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Save package' }}</button></div></form> }
        }
          <ng-template #availabilityFields let-form="form">
            <div [formGroup]="form">
              <div class="two">
                <div class="availability-boundary">
                  <app-form-field label="Available from" [control]="form.controls.availableFrom" [required]="true">
                    <input type="date" formControlName="availableFrom" />
                  </app-form-field>
                  <app-form-field label="Start time" [control]="form.controls.fromTime">
                    <input type="time" formControlName="fromTime" />
                  </app-form-field>
                </div>
                <div class="availability-boundary">
                  <app-form-field label="Available to" [control]="form.controls.availableTo" [required]="true">
                    <input type="date" formControlName="availableTo" />
                  </app-form-field>
                  <app-form-field label="End time" [control]="form.controls.toTime">
                    <input type="time" formControlName="toTime" />
                  </app-form-field>
                </div>
              </div>
              @if (form.hasError('availabilityRange') && form.touched) {
                <p class="error">The end date and time must be after the start.</p>
              }
              <app-seller-blocked-dates [control]="form.controls.blockedDates" [from]="form.controls.availableFrom.value"
                [to]="form.controls.availableTo.value" [disabled]="isSaving()" />
            </div>
          </ng-template>
      </div></div> }
      @if (isCheckingDelete()) { <p class="notice" role="status">Checking for active bookings…</p> }
      <app-confirm-dialog [open]="itemToDelete() !== null" title="Delete this offer?" [message]="deleteMessage()" [confirmLabel]="deleteBlocked() ? 'Close' : 'Delete offer'" [cancelLabel]="deleteBlocked() ? 'Close' : 'Cancel'" [danger]="!deleteBlocked()" (confirmed)="deleteItem()" (cancelled)="cancelDelete()" />
    </section>
  `,
  styles: `
    .page { max-width: 80rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .primary { color: var(--c-on-accent); background: var(--c-accent); border-color: transparent; }
    .offer-filter { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); margin-block-end: var(--space-3); }
    .offer-filter label, .offer-category label { font-weight: 600; }
    .offer-filter select { width: min(24rem, 100%); }
    .filter-count { margin-inline-start: auto; color: var(--c-muted); }
    :host .table-wrap tbody td.offer-price, :host .table-wrap tbody td.offer-status {
      white-space: nowrap;
      overflow-wrap: normal;
      width: 1%;
    }
    .offer-status app-status-badge { display: inline-block; white-space: nowrap; }
    .offer-category { display: grid; gap: .3rem; margin-block-end: var(--space-3); }
    .availability-boundary { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 0 var(--space-2); }
    @media (max-width: 32rem) { .availability-boundary { grid-template-columns: 1fr; } }
    .notice, .error { padding: var(--space-2) var(--space-3); border-radius: var(--radius); background: var(--c-accent-soft); } .notice { color: var(--c-success); } .error, .danger-text { color: var(--c-danger); } .form-error { margin-block: var(--space-3); border: 1px solid color-mix(in srgb, var(--c-danger) 35%, transparent); } .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } table { width: 100%; border-collapse: collapse; } th, td { padding: .85rem; border-block-end: 1px solid var(--c-border); text-align: start; vertical-align: top; } th { color: var(--c-muted); font-size: .72rem; text-transform: uppercase; } td small { display: block; max-width: 28rem; margin-block-start: .25rem; color: var(--c-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .actions { display: flex; gap: var(--space-1); }
    .backdrop { position: fixed; inset: 0; z-index: 30; overflow: auto; padding: var(--space-3); background: rgb(0 0 0 / .5); } .modal { width: min(64rem, 100%); margin: auto; padding: var(--space-4); border-radius: var(--radius); background: var(--c-surface); box-shadow: var(--shadow); } .head, .section-head, .modal-actions, .package-total { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); } .head h2, .head p, h3 { margin: 0; } .eyebrow { color: var(--c-muted); font-size: .72rem; letter-spacing: .08em; text-transform: uppercase; } .two, .three { display: grid; gap: 0 var(--space-3); } .two { grid-template-columns: repeat(2, 1fr); } .three { grid-template-columns: repeat(3, 1fr); } input, select, textarea { width: 100%; box-sizing: border-box; } .modal-actions { justify-content: flex-end; margin-block-start: var(--space-3); }
    .package-row { display: grid; grid-template-columns: 2fr .7fr 1fr auto; gap: var(--space-2); margin-block-start: var(--space-2); } .package-total { padding: var(--space-3); margin-block-start: var(--space-3); border-radius: var(--radius); background: var(--c-bg); } .package-total strong { font-size: 1.25rem; }
    @media (max-width: 46rem) { .two, .three, .package-row { grid-template-columns: 1fr; } }
  `,
})
export class ManageServicesPage {
  private readonly auth = inject(AuthService); private readonly servicesRepository = inject(ServicesRepository); private readonly venuesRepository = inject(VenuesRepository); private readonly cateringRepository = inject(CateringRepository); private readonly packagesRepository = inject(PackagesRepository); private readonly productsRepository = inject(ProductsRepository); private readonly bookingsRepository = inject(BookingsRepository);
  readonly services = signal<Service[]>([]); readonly venues = signal<Venue[]>([]); readonly catering = signal<CateringOffer[]>([]); readonly packages = signal<EventPackage[]>([]); readonly products = signal<Product[]>([]); readonly isLoading = signal(true); readonly loadError = signal<string | null>(null); readonly actionError = signal<string | null>(null); readonly message = signal<string | null>(null); readonly saveError = signal<string | null>(null); readonly isSaving = signal(false); readonly formOpen = signal(false); readonly editingItem = signal<ManagedItem | null>(null); readonly itemToDelete = signal<ManagedItem | null>(null);
  readonly isCheckingDelete = signal(false); readonly isDeleting = signal(false); readonly deleteBlocked = signal(false); readonly deleteMessage = signal('Check for active bookings before deleting this offer.');
  readonly categories = OFFER_CATEGORIES;
  readonly filter = signal<OfferCategory | 'all'>('all');
  readonly formCategory = signal<OfferCategory>('planning');
  readonly formType = computed(() => this.collectionOf(this.formCategory()));

  readonly serviceForm = new FormGroup({ name: this.text(2, 120), description: this.text(20, 1800), priceModel: new FormControl<Service['pricing']['model']>('fixed', { nonNullable: true }), basePrice: this.money(), locations: this.text(2, 300), imageUrl: new FormControl('', { nonNullable: true, validators: [Validators.pattern(SELLER_IMAGE_SOURCE)] }), ...this.availabilityControls() }, { validators: [availabilityRange] });
  readonly venueForm = new FormGroup({ name: this.text(2, 120), description: this.text(20, 1800), city: this.text(2, 80), address: this.text(4, 200), capacityMin: new FormControl(1, { nonNullable: true, validators: [Validators.required, quantity(1)] }), capacityMax: new FormControl(100, { nonNullable: true, validators: [Validators.required, quantity(1)] }), areaSqm: new FormControl(100, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }), priceModel: new FormControl<Venue['pricing']['model']>('per-day', { nonNullable: true }), price: this.money(), amenities: this.text(2, 500), bookingTerms: this.text(10, 1000), imageUrl: new FormControl('', { nonNullable: true, validators: [Validators.pattern(SELLER_IMAGE_SOURCE)] }), ...this.availabilityControls() }, { validators: [availabilityRange] });
  readonly cateringForm = new FormGroup({ name: this.text(2, 120), kind: new FormControl<CateringOffer['kind']>('buffet', { nonNullable: true }), description: this.text(20, 1800), pricePerPerson: this.money(), minimumGuests: new FormControl(10, { nonNullable: true, validators: [Validators.required, quantity(1)] }), maximumGuests: new FormControl(200, { nonNullable: true, validators: [Validators.required, quantity(1)] }), leadTimeHours: new FormControl(24, { nonNullable: true, validators: [Validators.required, quantity(0)] }), menu: this.text(2, 2000), imageUrl: new FormControl('', { nonNullable: true, validators: [Validators.pattern(SELLER_IMAGE_SOURCE)] }), ...this.availabilityControls() }, { validators: [availabilityRange] });
  readonly packageForm = new FormGroup({ name: this.text(2, 120), description: this.text(20, 1800), eventType: this.text(2, 100), guestMin: new FormControl(1, { nonNullable: true, validators: [Validators.required, quantity(1)] }), guestMax: new FormControl(100, { nonNullable: true, validators: [Validators.required, quantity(1)] }), status: new FormControl<EventPackage['status']>('draft', { nonNullable: true }), items: new FormArray<FormGroup<{ optionKey: FormControl<string>; quantity: FormControl<number>; unitPrice: FormControl<number> }>>([]) });
  get packageItems(): FormArray<FormGroup<{ optionKey: FormControl<string>; quantity: FormControl<number>; unitPrice: FormControl<number> }>> { return this.packageForm.controls.items; }
  readonly allOffers = computed(() => {
    const items: ManagedItem[] = [...this.services(), ...this.venues(), ...this.catering(), ...this.packages()];
    return items.sort((first, second) => (second.createdAt ?? '').localeCompare(first.createdAt ?? '')).map((item) => {
      const category = this.categoryOf(item);
      return { key: this.collectionOf(category) + ':' + item.id, category, item };
    });
  });
  readonly currentItems = computed(() => {
    const category = this.filter();
    return category === 'all' ? this.allOffers() : this.allOffers().filter((row) => row.category === category);
  });
  readonly packageOptions = computed<PackageOption[]>(() => [...this.products().map((row) => ({ id: row.id, name: row.name, type: 'product' as const, price: row.salePrice ?? row.rentPriceDaily ?? 0 })), ...this.services().map((row) => ({ id: row.id, name: row.name, type: 'service' as const, price: row.pricing.basePrice })), ...this.venues().map((row) => ({ id: row.id, name: row.name, type: 'venue' as const, price: row.pricing.price })), ...this.catering().map((row) => ({ id: row.id, name: row.name, type: 'catering' as const, price: row.pricePerPerson }))]);
  readonly packageTotal = toSignal(
    this.packageItems.valueChanges.pipe(map(() => this.totalOf(this.packageItems.getRawValue().filter((row) => row.optionKey)))),
    { initialValue: 0 },
  );

  private totalOf(items: { quantity: number; unitPrice: number }[]): number {
    return Math.round(items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0) * 1000) / 1000;
  }
  constructor() { void this.load(); }
  private text(min: number, max: number): FormControl<string> { return new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(min), Validators.maxLength(max)] }); } private money(): FormControl<number> { return new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }); } private date(add = 0): FormControl<string> { return new FormControl(addDays(todayKey(), add), { nonNullable: true, validators: [Validators.required] }); }
  async load(): Promise<void> { this.isLoading.set(true); this.loadError.set(null); try { await this.auth.whenReady(); const companyId = this.auth.profile()?.companyId; if (!companyId) throw new Error('Missing company'); const newestFirst = { companyId, sortBy: 'createdAt', order: 'desc' }; const [services, venues, catering, packages, products] = await Promise.all([firstValueFrom(this.servicesRepository.list(newestFirst)), firstValueFrom(this.venuesRepository.list(newestFirst)), firstValueFrom(this.cateringRepository.list(newestFirst)), firstValueFrom(this.packagesRepository.list(newestFirst)), firstValueFrom(this.productsRepository.list(newestFirst))]); this.services.set(services); this.venues.set(venues); this.catering.set(catering); this.packages.set(packages); this.products.set(products); } catch { this.loadError.set('We could not load your services and packages. Please try again.'); } finally { this.isLoading.set(false); } }
  setFilter(value: string): void {
    this.filter.set(this.categories.find((category) => category.value === value)?.value ?? 'all');
  }

  setFormCategory(value: string): void {
    const category = this.categories.find((option) => option.value === value)?.value;
    if (!category || this.isSaving()) return;
    if (this.editingItem() && this.collectionOf(category) !== this.formType()) return;
    this.formCategory.set(category);
    this.saveError.set(null);
  }

  collectionOf(category: OfferCategory): OfferCollection {
    switch (category) {
      case 'venues':
      case 'catering':
      case 'packages':
        return category;
      default:
        return 'services';
    }
  }

  private categoryOf(item: ManagedItem): OfferCategory {
    if ('eventType' in item) return 'packages';
    if ('pricePerPerson' in item) return 'catering';
    if ('kind' in item) return item.kind;
    return 'venues';
  }

  categoryLabel(category: OfferCategory): string {
    return this.categories.find((option) => option.value === category)?.label ?? 'Other Services';
  }

  singular(collection: OfferCollection): string {
    return { services: 'service', venues: 'venue', catering: 'catering offer', packages: 'package' }[collection];
  }
  priceOf(item: ManagedItem): number { if ('totalPrice' in item) return item.totalPrice; if ('pricePerPerson' in item) return item.pricePerPerson; return 'pricing' in item ? ('basePrice' in item.pricing ? item.pricing.basePrice : item.pricing.price) : 0; } currencyOf(item: ManagedItem): string { if ('currency' in item) return item.currency; if ('pricing' in item) return item.pricing.currency; return 'JOD'; }
  availabilityOf(item: ManagedItem): string {
    if (!('availability' in item)) return item.guestRange.min + '–' + item.guestRange.max + ' guests';
    const { from, to, fromTime, toTime }: SavedAvailability = item.availability;
    const start = fromTime ? from + ' ' + fromTime : from;
    const end = toTime ? to + ' ' + toTime : to;
    return start + ' → ' + end;
  }
  openCreate(): void {
    this.editingItem.set(null);
    const category = this.filter();
    this.formCategory.set(category === 'all' ? 'planning' : category);
    this.resetForms();
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingItem.set(null);
    this.saveError.set(null);
  }
  openEdit(item: ManagedItem): void {
    this.editingItem.set(item);
    this.formCategory.set(this.categoryOf(item));
    this.resetForms();
    if ('eventType' in item) {
      this.packageForm.patchValue({
        name: item.name, description: item.description, eventType: item.eventType,
        guestMin: item.guestRange.min, guestMax: item.guestRange.max, status: item.status,
      });
      for (const entry of item.items ?? []) {
        this.packageItems.push(this.packageItemGroup(entry.itemType + ':' + entry.itemId, entry.quantity, entry.unitPrice));
      }
    } else if ('pricePerPerson' in item) {
      this.cateringForm.patchValue({
        name: item.name, kind: item.kind, description: item.description, pricePerPerson: item.pricePerPerson,
        minimumGuests: item.minimumOrderGuests, maximumGuests: item.maxGuests, leadTimeHours: item.leadTimeHours,
        menu: (item.menu ?? []).map((entry) => entry.name).join('\n'), ...this.listingFields(item),
      });
    } else if ('kind' in item) {
      this.serviceForm.patchValue({
        name: item.name, description: item.description, priceModel: item.pricing.model, basePrice: item.pricing.basePrice,
        locations: (item.coveredLocations ?? []).join(', '), ...this.listingFields(item),
      });
    } else {
      this.venueForm.patchValue({
        name: item.name, description: item.description, city: item.location.city, address: item.location.address,
        capacityMin: item.capacity.min, capacityMax: item.capacity.max, areaSqm: item.areaSqm,
        priceModel: item.pricing.model, price: item.pricing.price, amenities: (item.amenities ?? []).join(', '),
        bookingTerms: item.bookingTerms, ...this.listingFields(item),
      });
    }
    this.formOpen.set(true);
  }

  private listingFields(item: Service | Venue | CateringOffer) {
    const availability: SavedAvailability = item.availability;
    return {
      imageUrl: item.images?.[0] ?? '',
      availableFrom: availability.from,
      availableTo: availability.to,
      fromTime: availability.fromTime ?? '',
      toTime: availability.toTime ?? '',
      blockedDates: (availability.blockedDates ?? []).join(', '),
    };
  }
  addPackageItem(): void { this.packageItems.push(this.packageItemGroup('', 1, 0)); } applyPackageOption(index: number): void { const group = this.packageItems.at(index); const option = this.packageOptions().find((row) => `${row.type}:${row.id}` === group.controls.optionKey.value); if (option) group.controls.unitPrice.setValue(option.price); }
  async saveService(): Promise<void> {
    const category = this.formCategory();
    if (category === 'venues' || category === 'catering' || category === 'packages' || !this.valid(this.serviceForm)) return;
    const value = this.serviceForm.getRawValue();
    const old = this.editingItem() as Service | null;
    await this.persist('services', {
      companyId: this.companyId(), company: old?.company ?? this.companySnapshot(),
      categoryId: old?.categoryId ?? 'service-general', kind: category,
      name: value.name.trim(), description: value.description.trim(), images: value.imageUrl ? [value.imageUrl.trim()] : [],
      pricing: { model: value.priceModel, basePrice: value.basePrice, currency: old?.pricing.currency ?? 'JOD' },
      packages: old?.packages ?? [], scope: old?.scope ?? '', coveredLocations: this.comma(value.locations),
      availability: this.availability(value), rating: old?.rating ?? { average: 0, count: 0 }, status: old?.status ?? 'draft',
    });
  }
  async saveVenue(): Promise<void> { if (!this.valid(this.venueForm)) return; const value = this.venueForm.getRawValue(); if (value.capacityMax < value.capacityMin) { this.venueForm.controls.capacityMax.setErrors({ min: { min: value.capacityMin, actual: value.capacityMax } }); this.venueForm.controls.capacityMax.markAsTouched(); this.saveError.set('Maximum capacity must be equal to or greater than minimum capacity.'); return; } const old = this.editingItem() as Venue | null; await this.persist('venues', { companyId: this.companyId(), company: old?.company ?? this.companySnapshot(), name: value.name.trim(), description: value.description.trim(), images: value.imageUrl ? [value.imageUrl.trim()] : [], location: { city: value.city.trim(), address: value.address.trim() }, capacity: { min: value.capacityMin, max: value.capacityMax }, areaSqm: value.areaSqm, eventTypes: old?.eventTypes ?? ['event'], amenities: this.comma(value.amenities), includedEquipment: old?.includedEquipment ?? [], pricing: { model: value.priceModel, price: value.price, currency: old?.pricing.currency ?? 'JOD' }, bookingTerms: value.bookingTerms.trim(), availability: this.availability(value), rating: old?.rating ?? { average: 0, count: 0 }, status: old?.status ?? 'draft' } as Omit<Venue, 'id' | 'createdAt' | 'updatedAt'>); }
  async saveCatering(): Promise<void> { if (!this.valid(this.cateringForm)) return; const value = this.cateringForm.getRawValue(); if (value.maximumGuests < value.minimumGuests) { this.cateringForm.controls.maximumGuests.setErrors({ min: { min: value.minimumGuests, actual: value.maximumGuests } }); this.cateringForm.controls.maximumGuests.markAsTouched(); this.saveError.set('Maximum guests must be equal to or greater than minimum guests.'); return; } const old = this.editingItem() as CateringOffer | null; await this.persist('catering', { companyId: this.companyId(), company: old?.company ?? this.companySnapshot(), categoryId: old?.categoryId ?? 'catering-general', kind: value.kind, name: value.name.trim(), description: value.description.trim(), images: value.imageUrl ? [value.imageUrl.trim()] : [], menu: value.menu.split(/\r?\n/).map((name) => name.trim()).filter(Boolean).map((name) => ({ name, description: '', dietaryTags: [] })), pricePerPerson: value.pricePerPerson, minimumOrderGuests: value.minimumGuests, maxGuests: value.maximumGuests, leadTimeHours: value.leadTimeHours, packages: old?.packages ?? [], availability: this.availability(value), rating: old?.rating ?? { average: 0, count: 0 }, status: old?.status ?? 'draft' } as Omit<CateringOffer, 'id' | 'createdAt' | 'updatedAt'>); }
  async savePackage(): Promise<void> { if (!this.valid(this.packageForm) || this.packageItems.length === 0) { if (this.packageItems.length === 0) this.saveError.set('Add at least one item to the package.'); return; } const value = this.packageForm.getRawValue(); if (value.guestMax < value.guestMin) { this.packageForm.controls.guestMax.setErrors({ min: { min: value.guestMin, actual: value.guestMax } }); this.packageForm.controls.guestMax.markAsTouched(); this.saveError.set('Maximum guests must be equal to or greater than minimum guests.'); return; } const old = this.editingItem() as EventPackage | null; const items = value.items.map((item) => { const option = this.packageOptions().find((row) => `${row.type}:${row.id}` === item.optionKey); if (!option) throw new Error('Invalid package item'); return { itemType: option.type, itemId: option.id, name: option.name, quantity: item.quantity, unitPrice: item.unitPrice }; }); await this.persist('packages', { companyId: this.companyId(), company: old?.company ?? this.companySnapshot(), name: value.name.trim(), description: value.description.trim(), eventType: value.eventType.trim(), guestRange: { min: value.guestMin, max: value.guestMax }, items, totalPrice: this.totalOf(items), currency: old?.currency ?? 'JOD', isAiGenerated: old?.isAiGenerated ?? false, status: value.status } as Omit<EventPackage, 'id' | 'createdAt' | 'updatedAt'>); }
  async requestDelete(item: ManagedItem): Promise<void> {
    if (this.isCheckingDelete() || this.isDeleting()) return;
    this.actionError.set(null);
    this.deleteBlocked.set(false);
    this.isCheckingDelete.set(true);
    try {
      const activeBookings = await this.activeBookingsFor(item);
      this.deleteBlocked.set(activeBookings.length > 0);
      this.deleteMessage.set(this.bookingDeleteMessage(item, activeBookings));
      this.itemToDelete.set(item);
    } catch {
      this.deleteBlocked.set(true);
      this.deleteMessage.set(`Bookings for ${item.name} could not be checked, so this offer was not deleted. Close this message and try again.`);
      this.itemToDelete.set(item);
    } finally {
      this.isCheckingDelete.set(false);
    }
  }

  cancelDelete(): void {
    this.itemToDelete.set(null);
    this.deleteBlocked.set(false);
  }

  async deleteItem(): Promise<void> {
    const item = this.itemToDelete();
    if (!item) return;
    if (this.deleteBlocked()) { this.cancelDelete(); return; }
    if (this.isDeleting()) return;
    this.actionError.set(null);
    this.isDeleting.set(true);
    try {
      let activeBookings: Booking[];
      try {
        activeBookings = await this.activeBookingsFor(item);
      } catch {
        this.deleteBlocked.set(true);
        this.deleteMessage.set(`Bookings for ${item.name} could not be rechecked, so this offer was not deleted. Close this message and try again.`);
        return;
      }
      if (activeBookings.length > 0) {
        this.deleteBlocked.set(true);
        this.deleteMessage.set(this.bookingDeleteMessage(item, activeBookings));
        return;
      }

      this.cancelDelete();
      if ('eventType' in item) {
        await firstValueFrom(this.packagesRepository.delete(item.id));
        this.packages.update((rows) => rows.filter((row) => row.id !== item.id));
      } else if ('pricePerPerson' in item) {
        await firstValueFrom(this.cateringRepository.delete(item.id));
        this.catering.update((rows) => rows.filter((row) => row.id !== item.id));
      } else if ('kind' in item) {
        await firstValueFrom(this.servicesRepository.delete(item.id));
        this.services.update((rows) => rows.filter((row) => row.id !== item.id));
      } else {
        await firstValueFrom(this.venuesRepository.delete(item.id));
        this.venues.update((rows) => rows.filter((row) => row.id !== item.id));
      }
      this.message.set(item.name + ' was deleted.');
    } catch {
      this.actionError.set('The item could not be deleted. Please try again.');
    } finally {
      this.isDeleting.set(false);
    }
  }

  private async activeBookingsFor(item: ManagedItem): Promise<Booking[]> {
    const companyId = this.companyId();
    if (!companyId) throw new Error('Missing company');
    const bookings = await firstValueFrom(this.bookingsRepository.list({ companyId }));
    return bookings.filter((booking) => {
      if (booking.companyId !== companyId || !['pending', 'accepted'].includes(booking.status)) return false;
      if ('eventType' in item) return booking.packageId === item.id;
      const kind: Booking['kind'] = 'pricePerPerson' in item ? 'catering' : 'kind' in item ? 'service' : 'venue';
      return booking.kind === kind && booking.refId === item.id;
    });
  }

  private bookingDeleteMessage(item: ManagedItem, activeBookings: Booking[]): string {
    if (activeBookings.length === 0) return `No active bookings are linked to ${item.name}. Are you sure you want to delete this offer?`;
    const pending = activeBookings.filter((booking) => booking.status === 'pending').length;
    const accepted = activeBookings.filter((booking) => booking.status === 'accepted').length;
    const states = [
      pending > 0 ? `${pending} pending` : '',
      accepted > 0 ? `${accepted} accepted` : '',
    ].filter(Boolean).join(' and ');
    return `${item.name} cannot be deleted because it has ${activeBookings.length} active booking${activeBookings.length === 1 ? '' : 's'} (${states}). Reject or complete the booking${activeBookings.length === 1 ? '' : 's'} first.`;
  }
  private async persist(tab: OfferCollection, payload: Omit<Service, 'id' | 'createdAt' | 'updatedAt'> | Omit<Venue, 'id' | 'createdAt' | 'updatedAt'> | Omit<CateringOffer, 'id' | 'createdAt' | 'updatedAt'> | Omit<EventPackage, 'id' | 'createdAt' | 'updatedAt'>): Promise<void> {
    this.saveError.set(null);
    this.isSaving.set(true);
    try {
      const old = this.editingItem();
      let saved: ManagedItem;
      if (tab === 'services') {
        const result = old ? await firstValueFrom(this.servicesRepository.update(old.id, payload as Partial<Service>)) : await firstValueFrom(this.servicesRepository.create(payload as Omit<Service, 'id' | 'createdAt' | 'updatedAt'>));
        saved = await firstValueFrom(this.servicesRepository.get(result.id));
      } else if (tab === 'venues') {
        const result = old ? await firstValueFrom(this.venuesRepository.update(old.id, payload as Partial<Venue>)) : await firstValueFrom(this.venuesRepository.create(payload as Omit<Venue, 'id' | 'createdAt' | 'updatedAt'>));
        saved = await firstValueFrom(this.venuesRepository.get(result.id));
      } else if (tab === 'catering') {
        const result = old ? await firstValueFrom(this.cateringRepository.update(old.id, payload as Partial<CateringOffer>)) : await firstValueFrom(this.cateringRepository.create(payload as Omit<CateringOffer, 'id' | 'createdAt' | 'updatedAt'>));
        saved = await firstValueFrom(this.cateringRepository.get(result.id));
      } else {
        const result = old ? await firstValueFrom(this.packagesRepository.update(old.id, payload as Partial<EventPackage>)) : await firstValueFrom(this.packagesRepository.create(payload as Omit<EventPackage, 'id' | 'createdAt' | 'updatedAt'>));
        saved = await firstValueFrom(this.packagesRepository.get(result.id));
      }
      this.upsertLocal(tab, saved, old !== null);
      if (this.filter() !== 'all' && this.filter() !== this.categoryOf(saved)) {
        this.filter.set(this.categoryOf(saved));
      }
      this.closeForm();
      this.message.set(`${saved.name} was saved.`);
    } catch {
      this.saveError.set('The item could not be saved. Check every field and try again.');
    } finally {
      this.isSaving.set(false);
    }
  }
  private valid(form: FormGroup): boolean { if (this.isSaving() || form.pending) return false; this.saveError.set(null); if (!this.companyId()) { this.saveError.set('Your company account is missing a company id. Sign in again and retry.'); return false; } if (form.invalid) { form.markAllAsTouched(); this.saveError.set('Complete every required field marked * and correct the highlighted values.'); return false; } return true; } private companyId(): string { return this.auth.profile()?.companyId ?? ''; } private companySnapshot(): { name: string; logoUrl: string } { const profile = this.auth.profile(); return { name: profile?.displayName ?? 'Company', logoUrl: profile?.avatarUrl ?? '' }; } private comma(value: string): string[] { return value.split(',').map((entry) => entry.trim()).filter(Boolean); }
  private availabilityControls() {
    const time = Validators.pattern(/^([01]\d|2[0-3]):[0-5]\d$/);
    return {
      availableFrom: this.date(),
      availableTo: this.date(365),
      fromTime: new FormControl('', { nonNullable: true, validators: [time] }),
      toTime: new FormControl('', { nonNullable: true, validators: [time] }),
      blockedDates: new FormControl('', { nonNullable: true }),
    };
  }

  private availability(value: {
    availableFrom: string; availableTo: string; fromTime: string; toTime: string; blockedDates: string;
  }): SavedAvailability {
    return {
      from: value.availableFrom,
      to: value.availableTo,
      ...(value.fromTime ? { fromTime: value.fromTime } : {}),
      ...(value.toTime ? { toTime: value.toTime } : {}),
      blockedDates: this.comma(value.blockedDates),
    };
  }

  private packageItemGroup(optionKey: string, itemQuantity: number, unitPrice: number): FormGroup<{ optionKey: FormControl<string>; quantity: FormControl<number>; unitPrice: FormControl<number> }> { return new FormGroup({ optionKey: new FormControl(optionKey, { nonNullable: true, validators: [Validators.required] }), quantity: new FormControl(itemQuantity, { nonNullable: true, validators: [Validators.required, quantity(1)] }), unitPrice: new FormControl(unitPrice, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }) }); }
  private resetForms(): void {
    const availableFrom = todayKey();
    const dates = { availableFrom, availableTo: addDays(availableFrom, 365), fromTime: '', toTime: '', blockedDates: '' };
    this.serviceForm.reset({
      name: '', description: '', priceModel: 'fixed', basePrice: 0, locations: '', imageUrl: '', ...dates,
    });
    this.venueForm.reset({
      name: '', description: '', city: '', address: '', capacityMin: 1, capacityMax: 100, areaSqm: 100,
      priceModel: 'per-day', price: 0, amenities: '', bookingTerms: '', imageUrl: '', ...dates,
    });
    this.cateringForm.reset({
      name: '', kind: 'buffet', description: '', pricePerPerson: 0, minimumGuests: 10, maximumGuests: 200,
      leadTimeHours: 24, menu: '', imageUrl: '', ...dates,
    });
    this.packageForm.reset({ name: '', description: '', eventType: '', guestMin: 1, guestMax: 100, status: 'draft', items: [] });
    this.packageItems.clear();
    this.saveError.set(null);
  }
  private upsertLocal(collection: OfferCollection, saved: ManagedItem, editing: boolean): void {
    const apply = <T extends ManagedItem>(rows: T[]): T[] => editing
      ? rows.map((row) => row.id === saved.id ? saved as T : row)
      : [saved as T, ...rows];
    if (collection === 'services') this.services.update(apply);
    else if (collection === 'venues') this.venues.update(apply);
    else if (collection === 'catering') this.catering.update(apply);
    else this.packages.update(apply);
  }
}
