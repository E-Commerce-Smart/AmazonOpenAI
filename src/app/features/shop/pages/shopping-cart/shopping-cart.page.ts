// Page #30   |   Owner: Wadea   |   URL: /shop/cart
// The user's cart: purchases and rentals, quantity stepper, remove, totals and the checkout buttons.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import type { Cart } from '@data/models/cart.model';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { ConfirmDialogComponent, DataStateComponent, StepperComponent } from '@shared/ui';
import { SHOP_STEPS } from '../../shop-steps';
import { CartLineComponent } from '../../components/cart-line.component';
import {
  canCheckout,
  summaryOf,
  withQuantity,
  withoutLine,
  type CartEntry,
  type CartLine,
} from '../../services/cart.logic';
import { ShopCartService, type EventChoice } from '../../services/shop-cart.service';

const LOAD_ERROR = 'We could not load your cart. Please try again.';
const SAVE_ERROR = 'We could not save your cart. Please try again.';
const NO_EVENT = '';

@Component({
  selector: 'app-shopping-cart-page',
  imports: [DecimalPipe, RouterLink, AiSlot, CartLineComponent, ConfirmDialogComponent, DataStateComponent, StepperComponent],
  template: `
    <section class="page">
      <app-stepper [steps]="steps" [current]="1" />
      <h1 class="cart-title">Your cart @if (entries().length > 0) { <small>({{ entries().length }} {{ entries().length === 1 ? 'item' : 'items' }})</small> }</h1>

      @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="entries().length === 0"
        emptyTitle="Your cart is empty"
        emptyMessage="Find equipment in the shop and add it to your cart."
        (retry)="load()"
      >
        <div class="layout">
        <div class="lines">
        @if (events().length > 0) {
          <div class="event-link">
            <label for="cart-event">Link this cart to an event (optional)</label>
            <select id="cart-event" [value]="eventId()" [disabled]="isSaving()" (change)="chooseEvent($any($event.target).value)">
              <option value="">No event</option>
              @for (event of events(); track event.id) {
                <option [value]="event.id" [selected]="event.id === eventId()">{{ event.name }}</option>
              }
            </select>
            <p class="small">Purchases and rentals of this cart will show up in that event.</p>
          </div>
        }

        @if (rentEntries().length > 0) {
          <section class="group">
            <h2>Rentals</h2>
            @for (entry of rentEntries(); track entry.line.lineId) {
              <app-cart-line [entry]="entry" [currency]="currency()" [isBusy]="isSaving()" (quantityChange)="changeQuantity(entry, $event)" (remove)="askRemove(entry)" />
            }
          </section>
        }

        @if (buyEntries().length > 0) {
          <section class="group">
            <h2>Purchases</h2>
            @for (entry of buyEntries(); track entry.line.lineId) {
              <app-cart-line [entry]="entry" [currency]="currency()" [isBusy]="isSaving()" (quantityChange)="changeQuantity(entry, $event)" (remove)="askRemove(entry)" />
            }
          </section>
        }

        <a class="continue" routerLink="/products">← Continue shopping</a>

        <!-- AI SLOT: a card under the cart lines. The AI owner builds /ai/shopping-assistant. -->
        <app-ai-slot feature="shopping-assistant" label="Anything missing for your event?" />
        </div>

        <aside class="side-column" aria-label="Order summary">
          <h2 class="summary-title">Order summary</h2>
          @if (buyEntries().length > 0) {
            <div class="summary" aria-label="Purchases total">
              <p>Subtotal <strong>{{ buySummary().subtotal | number: '1.2-3' }} {{ currency() }}</strong></p>
              <p class="small">Delivery is chosen at checkout.</p>
              @if (canCheckoutBuy()) {
                <a class="checkout" routerLink="/shop/checkout">Checkout purchases</a>
              } @else {
                <button type="button" class="checkout" disabled>Checkout purchases</button>
                <p class="small">Fix the lines marked in red to continue.</p>
              }
            </div>
          }
          @if (rentEntries().length > 0) {
            <div class="summary" aria-label="Rentals total">
              <p>Rent <strong>{{ rentSummary().subtotal | number: '1.2-3' }} {{ currency() }}</strong></p>
              <p>Delivery <strong>{{ rentSummary().deliveryFee | number: '1.2-3' }} {{ currency() }}</strong></p>
              <p>Deposit (refundable) <strong>{{ rentSummary().depositAmount | number: '1.2-3' }} {{ currency() }}</strong></p>
              <p class="total">Total <strong>{{ rentSummary().total | number: '1.2-3' }} {{ currency() }}</strong></p>
              @if (canCheckoutRent()) {
                <a class="checkout" routerLink="/rentals/checkout">Checkout rentals</a>
              } @else {
                <button type="button" class="checkout" disabled>Checkout rentals</button>
                <p class="small">Fix the lines marked in red to continue.</p>
              }
            </div>
          }
        </aside>
        </div>
      </app-data-state>

      <app-confirm-dialog
        [open]="!!removeTarget()"
        title="Remove this item?"
        message="It will be taken out of your cart. You can add it again later."
        confirmLabel="Remove"
        cancelLabel="Keep it"
        [danger]="true"
        (confirmed)="removeLine()"
        (cancelled)="removeTarget.set(null)"
      />
    </section>

  `,
  styles: `
    :host { display: block; }
    .page { inline-size: min(100%, 66rem); margin: var(--space-4) auto var(--space-6); padding-inline: var(--space-3); }
    .cart-title { margin: 0 0 1.75rem; font-size: var(--fs-3xl); line-height: 1.1; }
    .cart-title small { color: var(--c-muted); font-size: var(--fs-lg); }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 22rem; gap: 2rem; align-items: start; }
    .group { margin-block-end: 1.25rem; padding: 1.5rem; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); }
    .group h2 { margin: 0 0 1rem; color: #8a5a12; font: 800 .78rem var(--font); letter-spacing: .1em; text-transform: uppercase; }
    .continue { display: inline-block; margin-block-start: .5rem; font-weight: 700; }
    .side-column { position: sticky; inset-block-start: 8rem; display: grid; gap: 0; padding: 1.6rem; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }
    .summary-title { margin: 0 0 1rem; font-size: var(--fs-xl); }
    @media (max-width: 52rem) { .layout { grid-template-columns: 1fr; } .side-column { position: static; } }
    .summary { padding-block: .5rem 1rem; }
    .summary + .summary { border-block-start: 1px dashed var(--c-border); padding-block-start: 1rem; }
    .summary p { display: flex; justify-content: space-between; gap: var(--space-2); margin: 0 0 .5rem; color: var(--c-muted); }
    .summary p strong { color: var(--c-text); font-weight: 400; }
    .summary .small { display: block; }
    .summary .total { color: var(--c-text); font-weight: 700; font-size: var(--fs-md); }
    .summary .total strong { color: var(--c-heading); font: 400 1.5rem var(--font-heading); }
    .checkout { display: block; box-sizing: border-box; inline-size: 100%; margin-block-start: 1rem; padding: .95rem 1rem; border: 0; border-radius: var(--radius); background: var(--c-accent); color: var(--c-on-accent); font-size: var(--fs-md); font-weight: 800; text-align: center; text-decoration: none; cursor: pointer; }
    .checkout:disabled { opacity: .5; cursor: not-allowed; }
    .small { color: var(--c-muted); font-size: var(--fs-md); }
    .problem { color: var(--c-danger); }
    .event-link { display: grid; gap: var(--space-1); margin-block-end: 1.25rem; padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); }
    .event-link label { font-weight: 700; }
    .event-link p { margin: 0; }
  `,
})
export class ShoppingCartPage {
  protected readonly steps = SHOP_STEPS;
  private readonly auth = inject(AuthService);
  private readonly cartService = inject(ShopCartService);

  readonly cart = signal<Cart | null>(null);
  readonly entries = signal<CartEntry[]>([]);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly saveError = signal<string | null>(null);
  readonly removeTarget = signal<CartEntry | null>(null);
  readonly events = signal<EventChoice[]>([]);
  readonly eventId = signal(NO_EVENT);

  readonly buyEntries = computed(() => this.entries().filter((entry) => entry.line.mode === 'buy'));
  readonly rentEntries = computed(() => this.entries().filter((entry) => entry.line.mode === 'rent'));
  readonly buySummary = computed(() => summaryOf(this.buyEntries()));
  readonly rentSummary = computed(() => summaryOf(this.rentEntries()));
  readonly canCheckoutBuy = computed(() => canCheckout(this.buyEntries()));
  readonly canCheckoutRent = computed(() => canCheckout(this.rentEntries()));
  // All products of one cart are priced in the currency of the first product (the shop uses JOD).
  readonly currency = computed(() => this.entries().find((entry) => entry.product)?.product?.currency ?? 'JOD');

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id ?? '';
      const cart = await this.cartService.loadCart(userId);
      this.cart.set(cart);
      this.eventId.set(cart?.eventId ?? NO_EVENT);
      this.entries.set(await this.cartService.loadEntries(cart?.items ?? []));
      await this.loadEvents(userId);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** The event list only adds a choice: if it cannot be read, the cart still works without it. */
  private async loadEvents(userId: string): Promise<void> {
    try {
      this.events.set(await this.cartService.loadMyEvents(userId));
    } catch {
      this.events.set([]);
    }
  }

  async chooseEvent(eventId: string): Promise<void> {
    const cart = this.cart();
    if (!cart) return;
    this.isSaving.set(true);
    this.saveError.set(null);
    try {
      await this.cartService.saveEvent(cart.id, eventId);
      this.cart.set({ ...cart, eventId });
      this.eventId.set(eventId);
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }

  /** The stepper buttons are disabled at 1 and at the limit, so the new quantity is always valid. */
  async changeQuantity(entry: CartEntry, quantity: number): Promise<void> {
    await this.saveLines(withQuantity(this.currentLines(), entry.line.lineId, quantity));
  }

  askRemove(entry: CartEntry): void {
    this.saveError.set(null);
    this.removeTarget.set(entry);
  }

  async removeLine(): Promise<void> {
    const entry = this.removeTarget();
    this.removeTarget.set(null);
    if (!entry) return;
    await this.saveLines(withoutLine(this.currentLines(), entry.line.lineId));
  }

  private currentLines(): CartLine[] {
    return this.entries().map((entry) => entry.line);
  }

  /** Saves the lines, then reads the products again so totals and limits are right. */
  private async saveLines(lines: CartLine[]): Promise<void> {
    const cart = this.cart();
    if (!cart) return;
    this.isSaving.set(true);
    this.saveError.set(null);
    try {
      await this.cartService.saveLines(cart.id, lines);
      this.cart.set({ ...cart, items: lines });
      this.entries.set(await this.cartService.loadEntries(lines));
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }
}
