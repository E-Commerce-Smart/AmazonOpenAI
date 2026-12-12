// Module #9 AI Seller Assistant — the editable listing. The company can change every field before it is saved.
import { Component, effect, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators, type AbstractControl, type ValidationErrors } from '@angular/forms';
import { quantity } from '@core/validation/validators';
import type { Category } from '@data/models/category.model';
import { FormFieldComponent } from '@shared/ui';
import { CONDITIONS, LISTING_CURRENCY, OFFER_TYPES, emptyListing, priceNeeds, type Condition, type ListingValues, type OfferType } from '../seller-assistant.logic';

const MAX_PRICE = 1_000_000;
const MAX_QUANTITY = 100_000;

/** The price that matches the offer is needed: a sale price to sell, a daily price to rent. */
function pricesMatchOffer(group: AbstractControl): ValidationErrors | null {
  const needs = priceNeeds(group.get('offerType')?.value as OfferType);
  const salePrice = group.get('salePrice')?.value as number | null;
  const rentPrice = group.get('rentPriceDaily')?.value as number | null;
  const errors: ValidationErrors = {};
  if (needs.sale && !(salePrice !== null && salePrice > 0)) errors['salePriceRequired'] = true;
  if (needs.rent && !(rentPrice !== null && rentPrice > 0)) errors['rentPriceRequired'] = true;
  return Object.keys(errors).length > 0 ? errors : null;
}

@Component({
  selector: 'app-listing-form',
  imports: [ReactiveFormsModule, FormFieldComponent],
  template: `
    <form class="card" [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
      <h2>Review the listing</h2>
      <p class="small">AI suggestion — check every field before you rely on it. Nothing is saved until you confirm.</p>

      <app-form-field label="Name" [control]="form.controls.name" [required]="true">
        <input type="text" formControlName="name" maxlength="80" />
      </app-form-field>

      <app-form-field label="Description" [control]="form.controls.description" [required]="true">
        <textarea formControlName="description" rows="5" maxlength="1000"></textarea>
      </app-form-field>

      <app-form-field label="Category" [control]="form.controls.categoryId" [required]="true">
        <select formControlName="categoryId">
          <option value="">Choose a category…</option>
          @for (category of categories(); track category.id) { <option [value]="category.id">{{ category.name }}</option> }
        </select>
      </app-form-field>
      @if (categoryNotFound()) { <p class="problem" role="status">The AI's category guess is not one of the platform categories. Please choose one.</p> }

      <app-form-field label="Keywords" [control]="form.controls.keywordsText" hint="Separate the words with commas.">
        <input type="text" formControlName="keywordsText" maxlength="300" />
      </app-form-field>

      <app-form-field label="Specifications" [control]="form.controls.specsText" hint="One per line, like “Color: Gold”.">
        <textarea formControlName="specsText" rows="4" maxlength="1000"></textarea>
      </app-form-field>

      <app-form-field label="Offer">
        <select formControlName="offerType">
          @for (offer of offerTypes; track offer) { <option [value]="offer">{{ offer }}</option> }
        </select>
      </app-form-field>

      @if (needsSalePrice()) {
        <app-form-field label="Sale price ({{ currency }})" [control]="form.controls.salePrice" [required]="true" hint="The AI only suggests a starting price. You decide.">
          <input type="number" formControlName="salePrice" min="0" inputmode="decimal" />
        </app-form-field>
        @if (form.touched && form.errors?.['salePriceRequired']) { <p class="problem" role="alert">Enter a sale price.</p> }
      }
      @if (needsRentPrice()) {
        <app-form-field label="Rent price per day ({{ currency }})" [control]="form.controls.rentPriceDaily" [required]="true">
          <input type="number" formControlName="rentPriceDaily" min="0" inputmode="decimal" />
        </app-form-field>
        @if (form.touched && form.errors?.['rentPriceRequired']) { <p class="problem" role="alert">Enter a rent price per day.</p> }
      }

      @if (!isImproving()) {
        <app-form-field label="Units in stock" [control]="form.controls.quantityTotal" [required]="true">
          <input type="number" formControlName="quantityTotal" min="1" inputmode="numeric" />
        </app-form-field>
      }

      <app-form-field label="Condition">
        <select formControlName="condition">
          @for (condition of conditions; track condition) { <option [value]="condition">{{ condition }}</option> }
        </select>
      </app-form-field>

      <app-form-field label="City" [control]="form.controls.city" [required]="true">
        <input type="text" formControlName="city" maxlength="60" />
      </app-form-field>

      @if (!isImproving()) { <p class="small">The product is saved as a <strong>draft</strong>: customers cannot see it until you review it and add pictures in Manage Products.</p> }

      <div class="buttons">
        <button type="submit" class="primary" [disabled]="isBusy()">{{ isBusy() ? 'Saving…' : isImproving() ? 'Save changes' : 'Create draft product' }}</button>
        <button type="button" class="secondary" (click)="onCopyClick()">Copy text</button>
      </div>
    </form>
  `,
  styles: `
    .card { display: grid; gap: var(--space-3); margin-block-start: var(--space-3); padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }
    h2 { margin: 0; font-family: var(--font-heading); font-size: var(--fs-lg); color: var(--c-heading); }
    input[type='text'], textarea, select, input[type='number'] { inline-size: 100%; max-inline-size: 36rem; }
    .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .small { margin: 0; color: var(--c-muted); font-size: var(--fs-md); }
    .problem { color: var(--c-danger); }
  `,
})
export class ListingFormComponent {
  /** The values to show. When this changes (the AI answered) the form is filled again. */
  readonly values = input<ListingValues>(emptyListing());
  readonly categories = input<Category[]>([]);
  readonly isBusy = input(false);
  /** True when an existing product is improved (no stock field, the button says "Save changes"). */
  readonly isImproving = input(false);
  readonly categoryNotFound = input(false);

  readonly submitted = output<ListingValues>();
  readonly copyClicked = output<ListingValues>();

  readonly offerTypes = OFFER_TYPES;
  readonly conditions = CONDITIONS;
  readonly currency = LISTING_CURRENCY;

  readonly form = new FormGroup(
    {
      name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80)] }),
      description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(10), Validators.maxLength(1000)] }),
      categoryId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      keywordsText: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(300)] }),
      specsText: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(1000)] }),
      offerType: new FormControl<OfferType>('sale', { nonNullable: true }),
      salePrice: new FormControl<number | null>(null, [Validators.min(0.001), Validators.max(MAX_PRICE)]),
      rentPriceDaily: new FormControl<number | null>(null, [Validators.min(0.001), Validators.max(MAX_PRICE)]),
      quantityTotal: new FormControl<number | null>(1, [Validators.required, quantity(1, MAX_QUANTITY)]),
      condition: new FormControl<Condition>('new', { nonNullable: true }),
      city: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(60)] }),
    },
    { validators: pricesMatchOffer },
  );

  constructor() {
    effect(() => this.form.reset(this.values()));
  }

  needsSalePrice(): boolean {
    return priceNeeds(this.form.controls.offerType.value).sale;
  }

  needsRentPrice(): boolean {
    return priceNeeds(this.form.controls.offerType.value).rent;
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.isBusy()) return;
    this.submitted.emit(this.form.getRawValue());
  }

  onCopyClick(): void {
    this.copyClicked.emit(this.form.getRawValue());
  }
}
