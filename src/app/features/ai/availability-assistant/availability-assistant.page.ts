// Module #8   |   Owner: Wadea   |   URL: /ai/availability-assistant[?product=<id>&start=<date>&end=<date>&quantity=<n>]
// Is the product free on these dates? If not: other dates, similar products or a split between companies.
// The rental engine decides what is free; the AI only phrases the answer.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AiError, AiGateway } from '@core/ai';
import { dateRange, futureDate, quantity as quantityValidator } from '@core/validation/validators';
import type { Product } from '@data/models/product.model';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { analyse, fallbackMessage, rentalLinkQuery, type AvailabilityResult } from './availability-assistant.logic';
import { availabilityPrompt, type AvailabilityPromptInput } from './availability-assistant.prompt';
import { AvailabilityAssistantService } from './availability-assistant.service';

const LOAD_ERROR = 'We could not load the products. Please try again.';
const CHECK_ERROR = 'We could not check the availability. Please try again.';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

@Component({
  selector: 'app-availability-assistant-page',
  imports: [DecimalPipe, ReactiveFormsModule, RouterLink, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header title="AI Availability Assistant" subtitle="Check if equipment is free on your dates, or find an alternative." />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="products().length === 0"
        emptyTitle="No equipment for rent"
        emptyMessage="There is nothing to check yet."
        (retry)="load()"
      >
        <form [formGroup]="form" (ngSubmit)="check()" novalidate>
          <app-form-field label="Product" [control]="form.controls.productId" [required]="true">
            <select [formControl]="form.controls.productId">
              <option value="">Choose a product…</option>
              @for (product of products(); track product.id) {
                <option [value]="product.id">{{ product.name }}</option>
              }
            </select>
          </app-form-field>
          <app-form-field label="Pick-up date" [control]="form.controls.startDate" [required]="true">
            <input type="date" [min]="today" [formControl]="form.controls.startDate" />
          </app-form-field>
          <app-form-field label="Return date" [control]="form.controls.endDate" [required]="true">
            <input type="date" [min]="today" [formControl]="form.controls.endDate" />
          </app-form-field>
          @if (form.errors?.['dateRange']) { <p class="problem" role="alert">The return date must be after the pick-up date.</p> }
          <app-form-field label="Quantity" [control]="form.controls.quantity" [required]="true">
            <input type="number" min="1" [formControl]="form.controls.quantity" />
          </app-form-field>
          @if (checkError()) { <p class="problem" role="alert">{{ checkError() }}</p> }
          <button type="submit" [disabled]="isChecking()">{{ isChecking() ? 'Checking…' : 'Check availability' }}</button>
        </form>

        @if (result(); as answer) {
          <section class="verdict" [class.free]="answer.isAvailable" aria-live="polite">
            <h2>{{ answer.isAvailable ? 'Available' : 'Not available' }}</h2>
            @if (answer.isAvailable) {
              <p>{{ answer.check.availableUnits }} unit(s) are free for these dates.</p>
            } @else {
              @for (problem of answer.check.problems; track problem) { <p>{{ problem }}</p> }
            }
            <p class="message" role="status">{{ message() }}</p>
            @if (isAsking()) { <p class="small" role="status">The AI is writing the explanation…</p> }
            @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }
            <p class="small">AI suggestion — check before you rely on it. What is free is decided by the shop's rental rules, not by the AI.</p>
          </section>

          @if (answer.isAvailable) {
            <a class="primary" [routerLink]="['/rentals/details', checkedProduct()?.id]" [queryParams]="rentalQuery(checkedStart(), checkedEnd(), checkedQuantity())">Rent it now</a>
          }

          @if (answer.dateOptions.length > 0) {
            <h3>Other dates for {{ checkedProduct()?.name }}</h3>
            @for (option of answer.dateOptions; track option.startDate) {
              <p class="option">
                <span>{{ option.startDate }} to {{ option.endDate }} ({{ option.availableUnits }} free)</span>
                <a [routerLink]="['/rentals/details', checkedProduct()?.id]" [queryParams]="rentalQuery(option.startDate, option.endDate, checkedQuantity())">Rent on these dates</a>
              </p>
            }
          }

          @if (answer.similarOptions.length > 0) {
            <h3>Similar products for your dates</h3>
            @for (option of answer.similarOptions; track option.product.id) {
              <p class="option">
                <span>{{ option.product.name }} ({{ option.product.company.name }})@if (option.rentCost !== null) { · {{ option.rentCost | number: '1.2-3' }} {{ option.product.currency }} }</span>
                <a [routerLink]="['/rentals/details', option.product.id]" [queryParams]="rentalQuery(checkedStart(), checkedEnd(), checkedQuantity())">Rent this instead</a>
              </p>
            }
          }

          @if (answer.splitOption; as split) {
            <h3>Split the order</h3>
            <p class="option">
              <span>{{ split.firstUnits }} from {{ checkedProduct()?.name }} and {{ split.secondUnits }} from {{ split.second.product.name }} ({{ split.second.product.company.name }})</span>
              <span>
                <a [routerLink]="['/rentals/details', checkedProduct()?.id]" [queryParams]="rentalQuery(checkedStart(), checkedEnd(), split.firstUnits)">Rent the first part</a>
                ·
                <a [routerLink]="['/rentals/details', split.second.product.id]" [queryParams]="rentalQuery(checkedStart(), checkedEnd(), split.secondUnits)">Rent the second part</a>
              </span>
            </p>
          }
          @if (!answer.isAvailable) { <p class="small">You can also change the dates above and check again.</p> }
        }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    form { display: grid; gap: var(--space-2); max-width: 24rem; margin-block-end: var(--space-4); }
    .verdict { border: 1px solid var(--c-danger); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-3); margin-block-end: var(--space-3); }
    .verdict.free { border-color: var(--c-success); }
    .verdict h2 { margin: 0 0 var(--space-2); font-size: var(--fs-lg); }
    .verdict p { margin: 0 0 var(--space-1); }
    .message { font-weight: 600; }
    .option { display: flex; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; border: 1px solid var(--c-border); border-radius: var(--radius); padding: var(--space-2) var(--space-3); }
    .small { color: var(--c-muted); font-size: var(--fs-md); }
    .problem { color: var(--c-danger); }
  `,
})
export class AvailabilityAssistantPage {
  private readonly route = inject(ActivatedRoute);
  private readonly gateway = inject(AiGateway);
  private readonly assistant = inject(AvailabilityAssistantService);

  readonly today = new Date().toISOString().slice(0, 10);
  // The template calls this plain function directly.
  readonly rentalQuery = rentalLinkQuery;

  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isChecking = signal(false);
  readonly checkError = signal('');
  readonly isAsking = signal(false);
  readonly aiError = signal('');
  readonly result = signal<AvailabilityResult | null>(null);
  readonly aiMessage = signal('');

  /** What was checked (the form can change afterwards without changing the shown result). */
  readonly checkedProduct = signal<Product | null>(null);
  readonly checkedStart = signal('');
  readonly checkedEnd = signal('');
  readonly checkedQuantity = signal(1);

  readonly form = new FormGroup(
    {
      productId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      startDate: new FormControl('', { nonNullable: true, validators: [Validators.required, futureDate] }),
      endDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      quantity: new FormControl(1, { nonNullable: true, validators: [Validators.required, quantityValidator(1)] }),
    },
    { validators: [dateRange('startDate', 'endDate')] },
  );

  /** The AI sentence, or the one written by code when the AI has not answered. */
  readonly message = computed(() => {
    const answer = this.result();
    const product = this.checkedProduct();
    if (!answer || !product) return '';
    return this.aiMessage() || fallbackMessage(answer, product.name);
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      this.products.set(await this.assistant.loadRentableProducts());
      await this.fillFromQuery();
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Other pages link here with ?product=&start=&end=&quantity=. With all of them the check starts at once. */
  private async fillFromQuery(): Promise<void> {
    const query = this.route.snapshot.queryParamMap;
    const productId = query.get('product') ?? '';
    const startDate = query.get('start') ?? '';
    const endDate = query.get('end') ?? '';
    const quantity = Number(query.get('quantity'));
    this.form.patchValue({
      productId: this.products().some((product) => product.id === productId) ? productId : '',
      ...(DATE_PATTERN.test(startDate) ? { startDate } : {}),
      ...(DATE_PATTERN.test(endDate) ? { endDate } : {}),
      ...(Number.isInteger(quantity) && quantity >= 1 ? { quantity } : {}),
    });
    if (this.form.valid) await this.check();
  }

  async check(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.isChecking()) return;

    const { productId, startDate, endDate, quantity } = this.form.getRawValue();
    const product = this.products().find((item) => item.id === productId);
    if (!product) return;

    this.isChecking.set(true);
    this.checkError.set('');
    this.aiError.set('');
    this.aiMessage.set('');
    try {
      const { requested, others } = await this.assistant.loadCandidates(product, this.products());
      const answer = analyse(requested, others, { startDate, endDate, quantity, today: this.today });
      this.checkedProduct.set(product);
      this.checkedStart.set(startDate);
      this.checkedEnd.set(endDate);
      this.checkedQuantity.set(quantity);
      this.result.set(answer);
    } catch {
      this.checkError.set(CHECK_ERROR);
      return;
    } finally {
      this.isChecking.set(false);
    }
    // A free product needs no explanation: the sentence written by code is enough, and no AI call is spent.
    if (this.result()?.isAvailable === false) await this.askAi();
  }

  /** Asks the AI to phrase the facts. A failure keeps the sentence written by code. */
  private async askAi(): Promise<void> {
    const answer = this.result();
    const product = this.checkedProduct();
    if (!answer || !product) return;

    this.isAsking.set(true);
    try {
      const input: AvailabilityPromptInput = {
        productName: product.name,
        startDate: this.checkedStart(),
        endDate: this.checkedEnd(),
        quantity: this.checkedQuantity(),
        isAvailable: answer.isAvailable,
        problems: answer.check.problems,
        alternatives: this.describeAlternatives(answer),
      };
      this.aiMessage.set((await this.gateway.runJson(availabilityPrompt, input)).data.message);
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.isAsking.set(false);
    }
  }

  private describeAlternatives(answer: AvailabilityResult): string[] {
    const dates = answer.dateOptions.map((option) => `same product from ${option.startDate} to ${option.endDate}`);
    const similar = answer.similarOptions.map((option) => `${option.product.name} for the same dates`);
    const split = answer.splitOption
      ? [`${answer.splitOption.firstUnits} from this product and ${answer.splitOption.secondUnits} from ${answer.splitOption.second.product.name}`]
      : [];
    return [...dates, ...similar, ...split];
  }
}
