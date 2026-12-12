// Page #31   |   Owner: Wadea   |   URL: /shop/checkout
// Order summary, customer details, delivery address or pick-up, final costs. Creates the pending orders and opens payment.
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { phone } from '@core/validation/validators';
import type { Address } from '@data/models/address.model';
import type { Cart } from '@data/models/cart.model';
import { AddressesRepository } from '@data/repositories/addresses.repository';
import { DeliveryChoiceComponent, orderWeightKg, type DeliveryChoice } from '@shared/delivery';
import { DataStateComponent, FormFieldComponent, StepperComponent } from '@shared/ui';
import { SHOP_STEPS } from '../../shop-steps';
import { deliveriesFor } from '../../services/delivery.logic';
import { OrderSummaryComponent } from '../../components/order-summary.component';
import {
  checkoutTotals,
  groupByCompany,
  problemsOf,
  type CheckoutItem,
  type DeliveryMethod,
} from '../../services/checkout.logic';
import { OrderUnavailableError, ShopCheckoutService } from '../../services/shop-checkout.service';
import { ShopCartService } from '../../services/shop-cart.service';

const LOAD_ERROR = 'We could not load your checkout. Please try again.';
const PLACE_ERROR = 'We could not create your order. Please try again.';
const DEFAULT_COUNTRY = 'Jordan';
const NEW_ADDRESS = '';
const MAX_NOTES_LENGTH = 300;

@Component({
  selector: 'app-checkout-page',
  imports: [ReactiveFormsModule, RouterLink, DataStateComponent, DeliveryChoiceComponent, FormFieldComponent, OrderSummaryComponent, StepperComponent],
  template: `
    <section class="page">
      <app-stepper [steps]="steps" [current]="2" />
      <h1 class="page-title">Checkout</h1>

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="items().length === 0"
        emptyTitle="Nothing to check out"
        emptyMessage="Add products to your cart first."
        (retry)="load()"
      >
        <div class="layout">
        <form [formGroup]="form" (ngSubmit)="placeOrder()" novalidate>
          <section class="card">
          <h2>Your details</h2>
          <app-form-field label="Full name" [control]="form.controls.recipientName" [required]="true">
            <input type="text" [formControl]="form.controls.recipientName" autocomplete="name" />
          </app-form-field>
          <app-form-field label="Phone" [control]="form.controls.phone" [required]="true">
            <input type="tel" [formControl]="form.controls.phone" autocomplete="tel" />
          </app-form-field>
          <app-form-field label="Email" [control]="form.controls.email" [required]="true">
            <input type="email" [formControl]="form.controls.email" autocomplete="email" />
          </app-form-field>

          </section>

          <section class="card">
          <h2>Delivery</h2>
          <app-delivery-choice [city]="cityText()" [weightKg]="totalWeightKg()" (chosen)="onDeliveryChosen($event)" />

          @if (method() === 'delivery') {
            @if (addresses().length > 0) {
              <app-form-field label="Saved address">
                <select [formControl]="form.controls.addressId" (change)="useSavedAddress()">
                  <option value="">New address</option>
                  @for (address of addresses(); track address.id) {
                    <option [value]="address.id">{{ address.label }} — {{ address.line1 }}, {{ address.city }}</option>
                  }
                </select>
              </app-form-field>
            }
            <app-form-field label="Address" [control]="form.controls.line1" [required]="true">
              <input type="text" [formControl]="form.controls.line1" autocomplete="street-address" />
            </app-form-field>
            <app-form-field label="City" [control]="form.controls.city" [required]="true">
              <input type="text" [formControl]="form.controls.city" autocomplete="address-level2" />
            </app-form-field>
            @if (form.controls.addressId.value === '') {
              <label class="check"><input type="checkbox" [formControl]="form.controls.saveAddress" /> Save this address for next time</label>
            }
          }

          <app-form-field label="Note for the seller (optional)" [control]="form.controls.notes">
            <textarea rows="3" [formControl]="form.controls.notes"></textarea>
          </app-form-field>
          </section>

          @if (placeError()) { <p class="problem" role="alert">{{ placeError() }}</p> }
          <button type="submit" class="submit" [disabled]="!canPlaceOrder()">{{ isSaving() ? 'Creating your order…' : 'Continue to payment' }}</button>
          <a routerLink="/shop/cart">Back to cart</a>
        </form>

        <aside class="summary-card" aria-label="Your order">
          <h2>Your order</h2>
          <app-order-summary [groups]="groups()" [totals]="totals()" [currency]="currency()" />
          @if (hasProblems()) {
            <p class="problem" role="alert">Some items cannot be bought as they are. <a routerLink="/shop/cart">Fix them in your cart.</a></p>
          }
        </aside>
        </div>
      </app-data-state>
    </section>
  `,
  styles: `
    :host { display: block; }
    .page { inline-size: min(100%, 66rem); margin: var(--space-4) auto var(--space-6); padding-inline: var(--space-3); }
    .page-title { margin: 0 0 1.75rem; font-size: var(--fs-3xl); line-height: 1.1; }
    h2 { margin-block: 0 var(--space-3); font-size: var(--fs-xl); }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 24.5rem; gap: 2rem; align-items: start; }
    form { display: grid; gap: 1.25rem; }
    .card { display: grid; gap: var(--space-2); padding: 1.6rem; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); }
    .summary-card { position: sticky; inset-block-start: 8rem; padding: 1.7rem; border-radius: var(--radius-xl); background: var(--c-plum); color: #efe3ea; }
    .summary-card h2 { color: var(--c-gold); }
    .summary-card a { color: var(--c-gold); }
    @media (max-width: 52rem) { .layout { grid-template-columns: 1fr; } .summary-card { position: static; order: -1; } }
    .check { display: flex; gap: var(--space-2); align-items: center; }
    .submit { padding: .95rem 1rem; border: 0; border-radius: var(--radius); background: var(--c-accent); color: var(--c-on-accent); font: 800 1rem var(--font); cursor: pointer; }
    .submit:disabled { opacity: .5; cursor: not-allowed; }
    .problem { color: var(--c-danger); }
    .summary-card .problem { color: #ffb4a8; }
  `,
})
export class CheckoutPage {
  protected readonly steps = SHOP_STEPS;
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly addressesRepository = inject(AddressesRepository);
  private readonly cartService = inject(ShopCartService);
  private readonly checkout = inject(ShopCheckoutService);

  readonly cart = signal<Cart | null>(null);
  readonly items = signal<CheckoutItem[]>([]);
  readonly addresses = signal<Address[]>([]);
  readonly method = signal<DeliveryMethod>('delivery');
  // What the delivery choice (Aramex or pick-up) told us last: it sets the delivery fee and the shipment of every order.
  private readonly deliveryChoice = signal<DeliveryChoice | null>(null);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly placeError = signal<string | null>(null);

  readonly groups = computed(() => groupByCompany(this.items()));
  readonly groupWeightsKg = computed(() => this.groups().map((group) => orderWeightKg(group.items.map((item) => ({ quantity: item.entry.line.quantity })))));
  readonly totalWeightKg = computed(() => this.groupWeightsKg().reduce((sum, weight) => sum + weight, 0));
  // Until the delivery choice has spoken (the first moment of the page), the orders use the flat fee.
  readonly deliveries = computed(() => {
    const choice = this.deliveryChoice();
    return choice ? deliveriesFor(choice, this.groupWeightsKg()) : undefined;
  });
  readonly totals = computed(() => checkoutTotals(this.groups(), this.method(), this.deliveries()));
  readonly hasProblems = computed(() => problemsOf(this.items()).length > 0);
  readonly canPlaceOrder = computed(() => this.items().length > 0 && !this.hasProblems() && !this.isSaving());
  // The shop sells in the currency of its products (JOD by default).
  readonly currency = computed(() => this.items()[0]?.entry.product?.currency ?? 'JOD');

  readonly form = new FormGroup({
    recipientName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2)] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required, phone] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    addressId: new FormControl(NEW_ADDRESS, { nonNullable: true }),
    line1: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3)] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    saveAddress: new FormControl(true, { nonNullable: true }),
    notes: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(MAX_NOTES_LENGTH)] }),
  });

  /** The city typed in the form, so the delivery choice can price it. */
  readonly cityText = toSignal(this.form.controls.city.valueChanges, { initialValue: '' });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id ?? '';
      const [cart, addresses] = await Promise.all([
        this.cartService.loadCart(userId),
        firstValueFrom(this.addressesRepository.list({ userId })),
      ]);
      this.cart.set(cart);
      this.addresses.set(addresses ?? []);
      this.items.set(await this.checkout.loadItems(cart));
      this.fillFromProfile();
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** The account gives the starting values; the default saved address replaces name and phone. */
  private fillFromProfile(): void {
    const profile = this.auth.profile();
    this.form.patchValue({ recipientName: profile?.displayName ?? '', phone: profile?.phone ?? '', email: profile?.email ?? '' });
    const defaultAddress = this.addresses().find((address) => address.isDefault);
    if (!defaultAddress) return;
    this.form.controls.addressId.setValue(defaultAddress.id);
    this.useSavedAddress();
  }

  useSavedAddress(): void {
    const chosen = this.addresses().find((address) => address.id === this.form.controls.addressId.value);
    if (!chosen) return;
    this.form.patchValue({ recipientName: chosen.recipientName, phone: chosen.phone, line1: chosen.line1, city: chosen.city });
  }

  /** The delivery choice tells us again whenever the city or the weight changes. Only a new method touches the form. */
  onDeliveryChosen(choice: DeliveryChoice): void {
    this.deliveryChoice.set(choice);
    if (choice.method !== this.method()) this.chooseMethod(choice.method);
  }

  /** Pick-up needs no address, so the address fields are only required for delivery. */
  private chooseMethod(method: DeliveryMethod): void {
    this.method.set(method);
    const addressControls = [this.form.controls.line1, this.form.controls.city];
    for (const control of addressControls) {
      if (method === 'delivery') control.enable();
      else control.disable();
    }
  }

  async placeOrder(): Promise<void> {
    this.form.markAllAsTouched();
    const cart = this.cart();
    const userId = this.auth.profile()?.id;
    if (this.form.invalid || !cart || !userId || !this.canPlaceOrder()) return;

    this.isSaving.set(true);
    this.placeError.set(null);
    try {
      const formValue = this.form.getRawValue();
      const orders = await this.checkout.placeOrders({ cart, userId, method: this.method(), details: formValue, deliveries: this.deliveries() });
      await this.saveNewAddress(userId);
      // One payment can settle several orders (one per company), so the ids go in one list.
      const orderIds = orders.map((order) => order.id).join(',');
      await this.router.navigate(['/shop/payment'], { queryParams: { order: orderIds } });
    } catch (error) {
      await this.showPlaceError(error);
    } finally {
      this.isSaving.set(false);
    }
  }

  /** A typed address is kept for next time when the customer wants it. A failure here must not stop the order. */
  private async saveNewAddress(userId: string): Promise<void> {
    const { addressId, saveAddress, recipientName, phone: phoneNumber, line1, city } = this.form.getRawValue();
    const isNewDeliveryAddress = this.method() === 'delivery' && addressId === NEW_ADDRESS;
    if (!isNewDeliveryAddress || !saveAddress) return;
    try {
      await firstValueFrom(
        this.addressesRepository.create({
          userId,
          label: 'Delivery',
          kind: 'delivery',
          recipientName,
          phone: phoneNumber,
          line1,
          city,
          country: DEFAULT_COUNTRY,
          isDefault: this.addresses().length === 0,
        }),
      );
    } catch {
      console.warn('The delivery address could not be saved for next time.');
    }
  }

  private async showPlaceError(error: unknown): Promise<void> {
    if (!(error instanceof OrderUnavailableError)) {
      this.placeError.set(PLACE_ERROR);
      return;
    }
    this.placeError.set(error.message);
    // Show what changed, so the customer sees the problem on the page.
    this.items.set(await this.checkout.loadItems(this.cart()));
  }
}
