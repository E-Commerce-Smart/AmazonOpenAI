// Page #11   |   Owner: Wadea   |   URL: /rentals/details/:productId
// The customer picks dates and quantity, sees the price and the terms, and puts the rental in the cart.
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
  imports: [ReactiveFormsModule, AiSlot, DataStateComponent, FormFieldComponent, PageHeaderComponent, RentalCostBoxComponent],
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
            <div>
              <h2>{{ item.name }}</h2>
              @if (item.images && item.images[0]) {
                <img class="photo" [src]="item.images[0]" [alt]="item.name" />
              }
              <p>{{ item.description }}</p>
              <p><strong>{{ item.rentPriceDaily }} {{ item.currency }}</strong> per day</p>
              @if (lastDay()) {
                <p class="window">
                  Available to rent from <strong>{{ firstDay() }}</strong> to <strong>{{ lastDay() }}</strong>.
                  @if (blockedDays().length > 0) { Not available on: {{ blockedDays().join(', ') }}. }
                </p>
              }

              <form [formGroup]="form" (ngSubmit)="continueToCheckout()" novalidate>
                <app-form-field label="Start date" [control]="form.controls.startDate" [required]="true">
                  <input type="date" [formControl]="form.controls.startDate" [min]="firstDay()" [max]="lastDay()" />
                </app-form-field>
                <app-form-field label="Return date" [control]="form.controls.endDate" [required]="true" hint="The return day is not billed.">
                  <input type="date" [formControl]="form.controls.endDate" [min]="firstDay()" [max]="lastReturnDay()" />
                </app-form-field>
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
                @if (cartError()) {
                  <p class="problem" role="alert">{{ cartError() }}</p>
                }

                <button type="submit" [disabled]="!canContinue()">
                  {{ isSaving() ? 'Adding…' : 'Continue to checkout' }}
                </button>
              </form>
            </div>

            <aside>
              <app-rental-cost-box
                [quote]="check().quote"
                [quantity]="quantityValue()"
                [unitPriceDaily]="item.rentPriceDaily ?? 0"
                [currency]="item.currency"
              />
              <!-- AI SLOT: Next to the cost box. The AI owner builds /ai/rental-advisor. -->
              <app-ai-slot feature="rental-advisor" label="Buy or rent?" />

              @if (item.rentalTerms; as terms) {
                <section class="terms" aria-label="Terms">
                  <h2>Terms</h2>
                  <ul>
                    <li>Rental length: {{ terms.minDays }} to {{ terms.maxDays }} days.</li>
                    <li>Cancellation: {{ terms.cancellationPolicy }}</li>
                    <li>Late return: {{ terms.lateFeePerDay }} {{ item.currency }} per unit for each late day.</li>
                    <li>Early return: {{ earlyReturnText(terms.earlyReturnPolicy) }}</li>
                  </ul>
                </section>
              }
            </aside>
          </div>
        }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 60rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .layout { display: grid; grid-template-columns: 2fr 1fr; gap: var(--space-4); }
    @media (max-width: 48rem) { .layout { grid-template-columns: 1fr; } }
    .photo { max-width: 100%; border-radius: var(--radius); }
    form { display: grid; gap: var(--space-3); max-width: 24rem; }
    .problem { color: var(--c-danger); margin: 0; }
    .ok { color: var(--c-success); margin: 0; }
    .window { padding: var(--space-2) var(--space-3); border-radius: var(--radius); background: var(--c-surface); border: 1px solid var(--c-border); }
    aside { display: grid; gap: var(--space-3); align-content: start; }
    .terms h2 { font-size: 1.1rem; }
    .terms ul { padding-inline-start: var(--space-4); margin: 0; }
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
    // A link may bring the dates and the quantity (for example from the AI Availability Assistant).
    const query = this.route.snapshot.queryParamMap;
    this.form.patchValue(choiceFromQuery(query));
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
    if (policy === 'no-refund') return 'no money is paid back.';
    if (policy === 'prorated') return 'the unused days are paid back.';
    return 'the whole rent cost is paid back.';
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
