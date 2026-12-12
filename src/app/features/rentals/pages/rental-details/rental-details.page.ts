// Page #11   |   Owner: Wadea   |   URL: /rentals/details/:productId
// The customer picks dates and quantity, sees the price and the terms, and puts the rental in the cart.
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { addDays, checkRentalRequest } from '@core/rental-engine';
import { dateRange, futureDate, quantity } from '@core/validation/validators';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { RentalCostBoxComponent } from '../../components/rental-cost-box.component';
import { buildRentalLine, RentalCartService } from '../../services/rental-cart.service';
import { choiceFromQuery, daysFromQuery } from '../../services/rental-query';

const LOAD_ERROR = 'We could not load this product. Please try again.';
const CART_ERROR = 'We could not add the rental to your cart. Please try again.';

@Component({
  selector: 'app-rental-details-page',
  imports: [DatePipe, ReactiveFormsModule, AiSlot, DataStateComponent, FormFieldComponent, PageHeaderComponent, RentalCostBoxComponent],
  template: `
    <section class="page">
      <app-page-header title="Rental details" />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="!product()"
        emptyTitle="Product not found"
        emptyMessage="This product does not exist or is no longer offered."
        (retry)="load()"
      >
        @if (product(); as item) {
          <div class="layout">
            <article class="product card">
              @if (item.images && item.images[0]) {
                <img class="photo" [src]="item.images[0]" [alt]="item.name" />
              }
              <div class="product-text">
                <h2>{{ item.name }}</h2>
                <p class="price"><strong>{{ item.rentPriceDaily }} {{ item.currency }}</strong> / day</p>
                @if (item.description) {
                  <p class="description">{{ item.description }}</p>
                }
              </div>

              @if (item.rentalTerms; as terms) {
                <section class="terms" aria-label="Terms">
                  <h3>Rental terms</h3>
                  <dl>
                    <dt>Rental length</dt>
                    <dd>{{ terms.minDays }} to {{ terms.maxDays }} days</dd>
                    <dt>Cancellation</dt>
                    <dd>{{ terms.cancellationPolicy }}</dd>
                    <dt>Late return</dt>
                    <dd>{{ terms.lateFeePerDay }} {{ item.currency }} per unit for each late day</dd>
                    <dt>Early return</dt>
                    <dd>{{ earlyReturnText(terms.earlyReturnPolicy) }}</dd>
                  </dl>
                </section>
              }
            </article>

            <aside class="booking card">
              <h2>Your rental</h2>
              @if (lastDay()) {
                <p class="window">
                  Available from <strong>{{ firstDay() | date: 'mediumDate' }}</strong> to <strong>{{ lastDay() | date: 'mediumDate' }}</strong>.
                  @if (blockedDays().length > 0) { Not available on: {{ blockedDays().join(', ') }}. }
                </p>
              }

              <form [formGroup]="form" (ngSubmit)="continueToCheckout()" novalidate>
                @if (showDateInputs()) {
                  <div class="dates">
                    <app-form-field label="Pick-up date" [control]="form.controls.startDate" [required]="true">
                      <input type="date" [formControl]="form.controls.startDate" [min]="firstDay()" [max]="lastDay()" />
                    </app-form-field>
                    <app-form-field label="Return date" [control]="form.controls.endDate" [required]="true" hint="The return day is not billed.">
                      <input type="date" [formControl]="form.controls.endDate" [min]="firstDay()" [max]="lastReturnDay()" />
                    </app-form-field>
                  </div>
                } @else {
                  <!-- The customer already chose the dates on the product page: show them, do not ask again. -->
                  <div class="chosen-dates">
                    <div>
                      <span class="label">Pick-up</span>
                      <strong>{{ form.controls.startDate.value | date: 'mediumDate' }}</strong>
                    </div>
                    <span class="arrow" aria-hidden="true">→</span>
                    <div>
                      <span class="label">Return</span>
                      <strong>{{ form.controls.endDate.value | date: 'mediumDate' }}</strong>
                    </div>
                    <button type="button" class="link-button" (click)="isChangingDates.set(true)">Change dates</button>
                  </div>
                }

                <app-form-field label="Quantity" [control]="form.controls.quantity" [required]="true">
                  <input type="number" [formControl]="form.controls.quantity" min="1" />
                </app-form-field>

                @for (problem of check().problems; track problem) {
                  <p class="problem" role="alert">{{ problem }}</p>
                }
                @if (check().problems.length > 0) {
                  <!-- AI SLOT: Under the availability message. The AI owner builds /ai/availability-assistant. -->
                  <app-ai-slot feature="availability-assistant" label="Not available? Ask AI for alternatives" />
                }
                @if (check().canRent) {
                  <p class="ok">{{ check().availableUnits }} available on these dates.</p>
                }

                <app-rental-cost-box
                  [quote]="check().quote"
                  [quantity]="quantityValue()"
                  [unitPriceDaily]="item.rentPriceDaily ?? 0"
                  [currency]="item.currency"
                />

                @if (cartError()) {
                  <p class="problem" role="alert">{{ cartError() }}</p>
                }
                <button type="submit" class="primary" [disabled]="!canContinue()">
                  {{ isSaving() ? 'Adding…' : 'Continue to checkout' }}
                </button>
              </form>

              <!-- AI SLOT: Next to the cost box. The AI owner builds /ai/rental-advisor. -->
              <app-ai-slot feature="rental-advisor" label="Buy or rent?" />
            </aside>
          </div>
        }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 72rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .layout { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: var(--space-5); align-items: start; }
    @media (max-width: 56rem) { .layout { grid-template-columns: 1fr; } }
    .card { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }

    .product { overflow: hidden; }
    .photo { display: block; inline-size: 100%; aspect-ratio: 4 / 3; max-block-size: 28rem; object-fit: cover; }
    .product-text { padding: var(--space-4) var(--space-4) 0; }
    .product h2 { margin: 0; font-family: var(--font-heading); font-size: 1.8rem; color: var(--c-heading); }
    .price { margin: var(--space-1) 0 0; color: var(--c-muted); }
    .price strong { color: var(--c-accent); font-size: 1.3rem; }
    .description { margin: var(--space-3) 0 0; line-height: 1.6; }
    .terms { margin: var(--space-4); padding: var(--space-3) var(--space-4); border-radius: var(--radius); background: var(--c-surface-2); }
    .terms h3 { margin: 0 0 var(--space-2); font-size: 1rem; }
    .terms dl { display: grid; grid-template-columns: max-content 1fr; gap: var(--space-2) var(--space-4); margin: 0; }
    .terms dt { font-weight: 600; }
    .terms dd { margin: 0; color: var(--c-muted); }

    .booking { position: sticky; inset-block-start: 7rem; padding: var(--space-4); display: grid; gap: var(--space-3); }
    @media (max-width: 56rem) { .booking { position: static; } }
    .booking h2 { margin: 0; font-family: var(--font-heading); font-size: 1.4rem; color: var(--c-heading); }
    form { display: grid; gap: var(--space-3); }
    .window { margin: 0; padding: var(--space-2) var(--space-3); border-radius: var(--radius); background: var(--c-accent-tint); font-size: 0.92rem; }
    .dates { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
    @media (max-width: 30rem) { .dates { grid-template-columns: 1fr; } }
    .chosen-dates { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: var(--space-2) var(--space-3); padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); }
    .chosen-dates .label { display: block; font-size: 0.8rem; color: var(--c-muted); }
    .chosen-dates strong { white-space: nowrap; }
    @media (max-width: 30rem) { .booking, .chosen-dates { padding: var(--space-2) var(--space-3); } }
    .arrow { color: var(--c-muted); }
    .link-button { grid-column: 1 / -1; justify-self: start; background: none; border: none; padding: 0; color: var(--c-accent); font-weight: 600; text-decoration: underline; cursor: pointer; }
    .problem { color: var(--c-danger); margin: 0; }
    .ok { color: var(--c-success); margin: 0; }
    .primary { inline-size: 100%; padding: var(--space-3); border: none; border-radius: var(--radius-pill); background: var(--c-accent); color: var(--c-on-accent); font-weight: 700; font-size: 1rem; cursor: pointer; }
    .primary:hover:not(:disabled) { background: var(--c-accent-hover); }
    .primary:disabled { opacity: 0.5; cursor: not-allowed; }
  `,
})
export class RentalDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly products = inject(ProductsRepository);
  private readonly rentals = inject(RentalsRepository);
  private readonly cart = inject(RentalCartService);

  readonly today = new Date().toISOString().slice(0, 10);

  readonly product = signal<Product | null>(null);
  private readonly existingRentals = signal<Rental[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isSaving = signal(false);
  readonly cartError = signal<string | null>(null);

  readonly form = new FormGroup(
    {
      startDate: new FormControl('', { nonNullable: true, validators: [futureDate] }),
      endDate: new FormControl('', { nonNullable: true }),
      quantity: new FormControl(1, { nonNullable: true, validators: [quantity(1)] }),
    },
    { validators: [dateRange('startDate', 'endDate')] },
  );
  // The form is not a signal, so we copy its value into one. The checks below then update by themselves.
  private readonly formValue = signal(this.form.getRawValue());
  readonly quantityValue = computed(() => Number(this.formValue().quantity) || 1);

  /** True when the link already brought both dates (the product page): they are shown, not asked again. */
  private readonly hasDatesFromLink: boolean;
  /** The customer pressed "Change dates". */
  readonly isChangingDates = signal(false);
  readonly showDateInputs = computed(() => !this.hasDatesFromLink || this.isChangingDates());

  /** All the rental rules live in the rental engine; the page only shows what it says. */
  readonly check = computed(() => {
    const item = this.product();
    const { startDate, endDate } = this.formValue();
    const noDatesYet = !startDate || !endDate;
    if (!item || noDatesYet) return { canRent: false, problems: [], availableUnits: 0, quote: null };
    return checkRentalRequest(item, this.existingRentals(), {
      startDate,
      endDate,
      quantity: this.quantityValue(),
      today: this.today,
    });
  });
  readonly canContinue = computed(() => this.check().canRent && !this.isSaving());

  // The dates the company allows. The date pickers cannot go outside them.
  /** The first day that can be picked: today, or later when the company starts renting later. */
  readonly firstDay = computed(() => {
    const from = this.product()?.availability?.from ?? '';
    return from > this.today ? from : this.today;
  });
  /** The last day the item can be rented (billed). */
  readonly lastDay = computed(() => this.product()?.availability?.to ?? '');
  /** The return day is not billed, so it may be the day after the last rentable day. */
  readonly lastReturnDay = computed(() => (this.lastDay() ? addDays(this.lastDay(), 1) : ''));
  readonly blockedDays = computed(() => (this.product()?.availability?.blockedDates ?? []).filter((day) => day >= this.today));

  constructor() {
    this.form.valueChanges.subscribe(() => this.formValue.set(this.form.getRawValue()));
    // A link may bring the dates and the quantity (the product page, or the AI Availability Assistant).
    const query = this.route.snapshot.queryParamMap;
    const choice = choiceFromQuery(query);
    this.form.patchValue(choice);
    this.hasDatesFromLink = Boolean(choice.startDate && choice.endDate);
    this.fillReturnDateFromDays(daysFromQuery(query));
    void this.load();
  }

  /** A link with a number of days (the AI Rental Advisor) needs only the start date: the return date follows by itself. */
  private fillReturnDateFromDays(days: number): void {
    if (days === 0) return;
    // The return date follows the start date until the customer changes it by hand.
    const fillReturnDate = () => {
      const startDate = this.form.controls.startDate.value;
      const isReturnDateChosenByHand = this.form.controls.endDate.dirty;
      if (startDate && !isReturnDateChosenByHand) this.form.controls.endDate.setValue(addDays(startDate, days));
    };
    fillReturnDate();
    this.form.controls.startDate.valueChanges.subscribe(fillReturnDate);
  }

  async load(): Promise<void> {
    const productId = this.route.snapshot.paramMap.get('productId') ?? '';
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      const [product, rentals] = await Promise.all([
        firstValueFrom(this.products.get(productId)),
        firstValueFrom(this.rentals.list({ productId })),
      ]);
      this.product.set(product ?? null);
      this.existingRentals.set(rentals ?? []);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  earlyReturnText(policy: 'no-refund' | 'prorated' | 'full-refund'): string {
    if (policy === 'no-refund') return 'No money is paid back.';
    if (policy === 'prorated') return 'The unused days are paid back.';
    return 'The whole rent cost is paid back.';
  }

  async continueToCheckout(): Promise<void> {
    const item = this.product();
    const userId = this.auth.profile()?.id;
    if (!item || !userId || !this.canContinue()) return;

    this.isSaving.set(true);
    this.cartError.set(null);
    try {
      const line = buildRentalLine(item, this.form.getRawValue());
      await this.cart.addToCart(userId, line);
      await this.router.navigateByUrl('/rentals/checkout');
    } catch {
      this.cartError.set(CART_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }
}
