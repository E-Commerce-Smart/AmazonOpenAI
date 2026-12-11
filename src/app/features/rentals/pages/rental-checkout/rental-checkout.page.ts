// Page #12   |   Owner: Wadea   |   URL: /rentals/checkout
// Review the rent lines of the cart, choose the delivery address, accept the terms and send the rental request.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { EmailService } from '@core/email/email.service';
import { StripeService } from '@core/stripe';
import { phone } from '@core/validation/validators';
import type { Address } from '@data/models/address.model';
import type { Cart } from '@data/models/cart.model';
import type { Rental } from '@data/models/rental.model';
import { AddressesRepository } from '@data/repositories/addresses.repository';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent, StepperComponent } from '@shared/ui';
import { RENTAL_STEPS } from '../../rental-steps';
import { depositTargets } from '../../services/rental-deposit.logic';
import {
  RentalCheckoutService,
  RentalUnavailableError,
  rentLinesOf,
  totalOf,
  type CheckoutLine,
  type DeliveryAddress,
} from '../../services/rental-checkout.service';

const LOAD_ERROR = 'We could not load your rental cart. Please try again.';
const CONFIRM_ERROR = 'We could not send your rental request. Please try again.';
const DEFAULT_COUNTRY = 'Jordan';
const NEW_ADDRESS = '';

@Component({
  selector: 'app-rental-checkout-page',
  imports: [DecimalPipe, ReactiveFormsModule, RouterLink, DataStateComponent, FormFieldComponent, PageHeaderComponent, StepperComponent],
  template: `
    <section class="page">
      <app-page-header title="Rental checkout" subtitle="Review your rental and choose where it should be delivered." />
      <app-stepper [steps]="steps" [current]="2" />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="lines().length === 0"
        emptyTitle="No rentals to check out"
        emptyMessage="Pick a product for rent, choose your dates and it will appear here."
        (retry)="load()"
      >
        <div>
            <h2>Your rentals</h2>
            @for (checkoutLine of lines(); track checkoutLine.line.lineId) {
              <article class="line">
                <h3>{{ checkoutLine.line.nameSnapshot }}</h3>
                <p>
                  {{ checkoutLine.line.quantity }} unit(s) · {{ checkoutLine.line.rentStart }} to {{ checkoutLine.line.rentEnd }}
                  @if (checkoutLine.check.quote; as quote) { · {{ quote.days }} day(s) }
                </p>
                @if (checkoutLine.check.quote; as quote) {
                  <p>Rent {{ quote.rentCost | number: '1.2-3' }} + delivery {{ quote.deliveryFee | number: '1.2-3' }} + deposit {{ quote.depositAmount | number: '1.2-3' }} = <strong>{{ quote.totalDue | number: '1.2-3' }}</strong></p>
                }
                @for (problem of checkoutLine.check.problems; track problem) {
                  <p class="problem" role="alert">{{ problem }}</p>
                }
                @if (checkoutLine.product?.rentalTerms?.cancellationPolicy; as policy) {
                  <p class="small">Cancellation: {{ policy }}</p>
                }
              </article>
            }
            <p class="total">Total due: {{ totalDue() | number: '1.2-3' }} (deposit {{ depositTotal() | number: '1.2-3' }} is paid back after the return)</p>

            <h2>Delivery</h2>
            <form [formGroup]="form" (ngSubmit)="confirm()" novalidate>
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
              <app-form-field label="Recipient name" [control]="form.controls.recipientName" [required]="true">
                <input type="text" [formControl]="form.controls.recipientName" autocomplete="name" />
              </app-form-field>
              <app-form-field label="Phone" [control]="form.controls.phone" [required]="true">
                <input type="tel" [formControl]="form.controls.phone" autocomplete="tel" />
              </app-form-field>
              <app-form-field label="Address" [control]="form.controls.line1" [required]="true">
                <input type="text" [formControl]="form.controls.line1" autocomplete="street-address" />
              </app-form-field>
              <app-form-field label="City" [control]="form.controls.city" [required]="true">
                <input type="text" [formControl]="form.controls.city" autocomplete="address-level2" />
              </app-form-field>
              @if (form.controls.addressId.value === '') {
                <label class="check"><input type="checkbox" [formControl]="form.controls.saveAddress" /> Save this address for next time</label>
              }

              <app-form-field label="Terms" [control]="form.controls.acceptTerms">
                <span class="check">
                  <input type="checkbox" [formControl]="form.controls.acceptTerms" />
                  I accept the rental terms: late returns are charged per day, and the deposit is paid back after the equipment returns in good condition.
                </span>
              </app-form-field>

              @if (confirmError()) {
                <p class="problem" role="alert">{{ confirmError() }}</p>
              }
              <button type="submit" [disabled]="!canConfirm()">{{ isSaving() ? 'Sending…' : 'Confirm rental request' }}</button>
              <a routerLink="/products">Back to products</a>
            </form>
        </div>
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: var(--width-narrow); margin: var(--space-4) auto; padding-inline: var(--gutter); }
    .line { border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); padding: var(--space-2) var(--space-3); margin-block-end: var(--space-2); }
    .line h3, .line p { margin: 0 0 var(--space-1); }
    .small { color: var(--c-muted); font-size: 0.9rem; }
    .total { font-weight: 700; }
    .problem { color: var(--c-danger); margin: 0; }
    .check { display: flex; gap: var(--space-2); align-items: flex-start; }
    form { display: grid; gap: var(--space-2); max-width: 28rem; padding: var(--space-4); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
  `,
})
export class RentalCheckoutPage {
  protected readonly steps = RENTAL_STEPS;
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly email = inject(EmailService);
  private readonly addressesRepository = inject(AddressesRepository);
  private readonly checkout = inject(RentalCheckoutService);
  private readonly stripe = inject(StripeService);

  readonly cart = signal<Cart | null>(null);
  readonly lines = signal<CheckoutLine[]>([]);
  readonly addresses = signal<Address[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isSaving = signal(false);
  readonly confirmError = signal<string | null>(null);

  readonly totalDue = computed(() => totalOf(this.lines(), 'totalDue'));
  readonly depositTotal = computed(() => totalOf(this.lines(), 'depositAmount'));
  private readonly allLinesAreFine = computed(() => this.lines().length > 0 && this.lines().every((line) => line.check.canRent));
  readonly canConfirm = computed(() => this.allLinesAreFine() && !this.isSaving());

  readonly form = new FormGroup({
    addressId: new FormControl(NEW_ADDRESS, { nonNullable: true }),
    recipientName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2)] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required, phone] }),
    line1: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3)] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    saveAddress: new FormControl(true, { nonNullable: true }),
    acceptTerms: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
  });

  constructor() {
    void this.load();
  }

  private async currentUserId(): Promise<string> {
    await this.auth.whenReady();
    const userId = this.auth.profile()?.id;
    if (!userId) throw new Error('Not logged in');
    return userId;
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      const userId = await this.currentUserId();
      const [cart, addresses] = await Promise.all([
        this.checkout.loadCart(userId),
        firstValueFrom(this.addressesRepository.list({ userId })),
      ]);
      this.cart.set(cart);
      this.addresses.set(addresses ?? []);
      this.lines.set(await this.checkout.checkLines(rentLinesOf(cart?.items)));
      this.fillFromProfile();
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Name and phone of the account are the starting values; a saved address replaces them. */
  private fillFromProfile(): void {
    const profile = this.auth.profile();
    const defaultAddress = this.addresses().find((address) => address.isDefault);
    if (defaultAddress) {
      this.form.controls.addressId.setValue(defaultAddress.id);
      this.useSavedAddress();
      return;
    }
    this.form.patchValue({ recipientName: profile?.displayName ?? '', phone: profile?.phone ?? '' });
  }

  useSavedAddress(): void {
    const chosen = this.addresses().find((address) => address.id === this.form.controls.addressId.value);
    if (!chosen) return;
    this.form.patchValue({ recipientName: chosen.recipientName, phone: chosen.phone, line1: chosen.line1, city: chosen.city });
  }

  async confirm(): Promise<void> {
    this.form.markAllAsTouched();
    const cart = this.cart();
    const userId = this.auth.profile()?.id;
    if (this.form.invalid || !cart || !userId || !this.canConfirm()) return;

    this.isSaving.set(true);
    this.confirmError.set(null);
    try {
      const formValue = this.form.getRawValue();
      const address: DeliveryAddress = {
        recipientName: formValue.recipientName,
        phone: formValue.phone,
        line1: formValue.line1,
        city: formValue.city,
      };
      const useStripe = this.stripe.isEnabled();
      const rentals = await this.checkout.confirm({ cart, userId, address, payDepositOnStripe: useStripe });
      await this.saveNewAddress(userId, address);
      this.sendEmail(rentals[0].rentalNo);
      const confirmationPage = `/rentals/confirmation/${rentals[0].id}`;
      if (useStripe && (await this.startDepositPayment(rentals, confirmationPage))) return;
      await this.router.navigateByUrl(confirmationPage);
    } catch (error) {
      await this.showConfirmError(error);
    } finally {
      this.isSaving.set(false);
    }
  }

  /**
   * Sends the customer to Stripe's page to pay the deposits. Returns true when the browser is leaving for Stripe.
   * When it does not work the rentals are already saved: the confirmation page then offers "Pay the deposit by card".
   */
  private async startDepositPayment(rentals: Rental[], confirmationPage: string): Promise<boolean> {
    const targets = depositTargets(rentals);
    if (targets.length === 0) return false;
    const result = await this.stripe.startCheckout({ targets, successPath: confirmationPage, cancelPath: confirmationPage });
    return result.ok;
  }

  /** A typed address is kept for next time when the customer wants it. A failure here must not stop the rental. */
  private async saveNewAddress(userId: string, address: DeliveryAddress): Promise<void> {
    const { addressId, saveAddress } = this.form.getRawValue();
    if (addressId !== NEW_ADDRESS || !saveAddress) return;
    try {
      await firstValueFrom(
        this.addressesRepository.create({
          userId,
          label: 'Delivery',
          kind: 'delivery',
          ...address,
          country: DEFAULT_COUNTRY,
          isDefault: this.addresses().length === 0,
        }),
      );
    } catch {
      console.warn('The delivery address could not be saved for next time.');
    }
  }

  /** The email never blocks the page: if it fails we only log it. */
  private sendEmail(rentalNo: string): void {
    const to = this.auth.profile()?.email;
    if (!to) return;
    this.email
      .send({ to, template: 'rental-update', data: { rentalNo, status: 'requested' } })
      .catch(() => console.warn('The rental email could not be sent.'));
  }

  private async showConfirmError(error: unknown): Promise<void> {
    if (!(error instanceof RentalUnavailableError)) {
      this.confirmError.set(CONFIRM_ERROR);
      return;
    }
    this.confirmError.set(error.message);
    // Show the fresh result of the rules on the page, so the customer sees what changed.
    this.lines.set(await this.checkout.checkLines(this.lines().map((checkoutLine) => checkoutLine.line)));
  }
}
