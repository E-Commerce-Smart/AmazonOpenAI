// Module #7   |   Owner: Wadea   |   URL: /ai/rental-advisor[?product=<id>&days=<n>&quantity=<n>]
// Buy or rent? The numbers come from code (rental engine + product prices); the AI only writes one sentence.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError, AiGateway } from '@core/ai';
import { quantity as quantityValidator } from '@core/validation/validators';
import type { Product } from '@data/models/product.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { canCompare, compare, fallbackRecommendation } from './rental-advisor.logic';
import { rentalAdvisorPrompt } from './rental-advisor.prompt';

const LOAD_ERROR = 'We could not load the products. Please try again.';
const DEFAULT_DAYS = 3;
const MAX_DAYS = 365;
const MAX_DISTANCE_KM = 500;

@Component({
  selector: 'app-rental-advisor-page',
  imports: [DecimalPipe, ReactiveFormsModule, RouterLink, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header title="AI Rental Advisor" subtitle="Should you rent or buy? The numbers below are calculated from the real prices." />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="products().length === 0"
        emptyTitle="Nothing to compare yet"
        emptyMessage="No product is offered for both rent and sale."
        (retry)="load()"
      >
        <form [formGroup]="form" novalidate>
          <app-form-field label="Product" [control]="form.controls.productId" [required]="true">
            <select [formControl]="form.controls.productId">
              <option value="">Choose a product…</option>
              @for (product of products(); track product.id) {
                <option [value]="product.id">{{ product.name }}</option>
              }
            </select>
          </app-form-field>
          <app-form-field label="Days" [control]="form.controls.days" [required]="true">
            <input type="number" min="1" [max]="maxDays" [formControl]="form.controls.days" />
          </app-form-field>
          <app-form-field label="Quantity" [control]="form.controls.quantity" [required]="true">
            <input type="number" min="1" [formControl]="form.controls.quantity" />
          </app-form-field>
          <app-form-field label="Delivery distance (km)" [control]="form.controls.distanceKm" [required]="true">
            <input type="number" min="0" [max]="maxDistance" [formControl]="form.controls.distanceKm" />
          </app-form-field>
        </form>

        @if (comparison(); as result) {
          @if (result.daysProblem) { <p class="problem" role="alert">{{ result.daysProblem }} Renting is not possible for these days.</p> }
          <div class="columns">
            <section aria-label="Rent">
              <h2>Rent <span class="badge" [hidden]="result.cheaper !== 'rent'">cheaper</span></h2>
              <dl>
                <dt>Rent</dt><dd>{{ result.rentRent | number: '1.2-3' }}</dd>
                <dt>Delivery fee</dt><dd>{{ result.rentDelivery | number: '1.2-3' }}</dd>
                <dt>Transport</dt><dd>{{ result.rentTransport | number: '1.2-3' }}</dd>
                <dt class="total">Total</dt><dd class="total">{{ result.rentTotal | number: '1.2-3' }} {{ result.currency }}</dd>
              </dl>
              <p class="small">Deposit {{ result.rentDeposit | number: '1.2-3' }} {{ result.currency }} is paid back after the return.</p>
            </section>
            <section aria-label="Buy">
              <h2>Buy <span class="badge" [hidden]="result.cheaper !== 'buy'">cheaper</span></h2>
              <dl>
                <dt>Price</dt><dd>{{ result.buyPrice | number: '1.2-3' }}</dd>
                <dt>Transport</dt><dd>{{ result.buyTransport | number: '1.2-3' }}</dd>
                <dt class="total">Total</dt><dd class="total">{{ result.buyTotal | number: '1.2-3' }} {{ result.currency }}</dd>
              </dl>
            </section>
          </div>
          <p>Break-even: buying is cheaper from <strong>{{ result.breakEvenDays }} day(s)</strong>.</p>

          <button type="button" (click)="askAi()" [disabled]="isAsking()">{{ isAsking() ? 'Thinking…' : 'Explain it to me (AI)' }}</button>
          @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }
          <p class="recommendation" role="status">{{ recommendation() }}</p>
          <p class="small">AI suggestion — check before you rely on it. The numbers above are calculated by the shop, not by the AI.</p>

          <nav class="buttons">
            @if (!result.daysProblem) { <a class="primary" [routerLink]="['/rentals/details', form.controls.productId.value]" [queryParams]="rentLinkParams()">Rent now</a> }
            <a [routerLink]="['/products', form.controls.productId.value]">Buy now</a>
          </nav>
        }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    form { display: grid; gap: var(--space-2); max-width: 24rem; margin-block-end: var(--space-4); }
    .columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--space-3); }
    .columns section { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-3); }
    h2 { margin: 0 0 var(--space-2); font-size: var(--fs-lg); }
    .badge { font-size: var(--fs-sm); color: var(--c-success); }
    dl { display: grid; grid-template-columns: 1fr auto; gap: var(--space-1) var(--space-3); margin: 0; }
    dd { margin: 0; text-align: end; }
    .total { font-weight: 700; }
    .recommendation { font-weight: 600; }
    .small { color: var(--c-muted); font-size: var(--fs-md); }
    .problem { color: var(--c-danger); }
    .buttons { display: flex; gap: var(--space-3); margin-block-start: var(--space-3); }
  `,
})
export class RentalAdvisorPage {
  private readonly route = inject(ActivatedRoute);
  private readonly gateway = inject(AiGateway);
  private readonly productsRepository = inject(ProductsRepository);

  readonly maxDays = MAX_DAYS;
  readonly maxDistance = MAX_DISTANCE_KM;

  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isAsking = signal(false);
  readonly aiError = signal('');
  /** The sentence of the AI, or the one written by code when the AI has not answered. */
  readonly aiSentence = signal('');

  readonly form = new FormGroup({
    productId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    days: new FormControl(DEFAULT_DAYS, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(MAX_DAYS)] }),
    quantity: new FormControl(1, { nonNullable: true, validators: [Validators.required, quantityValidator(1)] }),
    distanceKm: new FormControl(10, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(MAX_DISTANCE_KM)] }),
  });
  // The form is not a signal, so its value is copied into one. The numbers below then update by themselves.
  private readonly formValue = signal(this.form.getRawValue());

  readonly selectedProduct = computed(() => this.products().find((product) => product.id === this.formValue().productId) ?? null);

  /** Only a valid form gives numbers, so a wrong input never shows a wrong price. */
  readonly comparison = computed(() => {
    const product = this.selectedProduct();
    const { days, quantity, distanceKm } = this.formValue();
    const isValid = Number.isInteger(days) && days >= 1 && days <= MAX_DAYS && Number.isInteger(quantity) && quantity >= 1 && distanceKm >= 0 && distanceKm <= MAX_DISTANCE_KM;
    return product && isValid ? compare(product, { days, quantity, distanceKm }) : null;
  });

  /** The days and the quantity travel with the link, so Rental Details does not ask for them again. */
  readonly rentLinkParams = computed(() => ({ days: this.formValue().days, quantity: this.formValue().quantity }));

  readonly recommendation = computed(() => {
    const result = this.comparison();
    if (!result) return '';
    return this.aiSentence() || fallbackRecommendation(result, this.formValue().days);
  });

  constructor() {
    this.form.valueChanges.subscribe(() => {
      this.formValue.set(this.form.getRawValue());
      this.aiSentence.set(''); // the old sentence belongs to the old numbers
    });
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      const published = await firstValueFrom(this.productsRepository.list({ status: 'published' }));
      this.products.set((published ?? []).filter(canCompare));
      this.fillFromQuery();
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Other pages link here with ?product=<id>&days=<n>&quantity=<n>. */
  private fillFromQuery(): void {
    const query = this.route.snapshot.queryParamMap;
    const productId = query.get('product') ?? '';
    const days = Number(query.get('days'));
    const quantity = Number(query.get('quantity'));
    this.form.patchValue({
      productId: this.products().some((product) => product.id === productId) ? productId : '',
      ...(Number.isInteger(days) && days >= 1 ? { days } : {}),
      ...(Number.isInteger(quantity) && quantity >= 1 ? { quantity } : {}),
    });
  }

  /** Asks the AI to put the finished numbers into one sentence. A failure keeps the sentence written by code. */
  async askAi(): Promise<void> {
    const product = this.selectedProduct();
    const result = this.comparison();
    if (!product || !result) return;

    this.isAsking.set(true);
    this.aiError.set('');
    try {
      const { days, quantity, distanceKm } = this.form.getRawValue();
      const answer = await this.gateway.runJson(rentalAdvisorPrompt, { productName: product.name, days, quantity, distanceKm, comparison: result });
      this.aiSentence.set(answer.data.recommendation);
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.isAsking.set(false);
    }
  }
}
