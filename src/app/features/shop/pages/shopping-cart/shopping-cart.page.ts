// Page #30   |   Owner: Wadea   |   URL: /shop/cart
// The user's cart: purchases and rentals, quantity stepper, remove, totals and the checkout buttons.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import type { Cart } from '@data/models/cart.model';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, StepperComponent } from '@shared/ui';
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
  imports: [DecimalPipe, RouterLink, AiSlot, CartLineComponent, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, StepperComponent],
  template: `
    <section class="page">
      <app-page-header hero title="Shopping cart" subtitle="Your purchases and rentals.">
        <a routerLink="/products">Continue shopping</a>
      </app-page-header>

      <app-stepper [steps]="steps" [current]="1" />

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

        @if (buyEntries().length > 0) {
          <h2>Purchases</h2>
          @for (entry of buyEntries(); track entry.line.lineId) {
            <app-cart-line [entry]="entry" [currency]="currency()" [isBusy]="isSaving()" (quantityChange)="changeQuantity(entry, $event)" (remove)="askRemove(entry)" />
          }
        }

        @if (rentEntries().length > 0) {
          <h2>Rentals</h2>
          @for (entry of rentEntries(); track entry.line.lineId) {
            <app-cart-line [entry]="entry" [currency]="currency()" [isBusy]="isSaving()" (quantityChange)="changeQuantity(entry, $event)" (remove)="askRemove(entry)" />
          }
        }

        <!-- AI SLOT: a card under the cart lines. The AI owner builds /ai/shopping-assistant. -->
        <app-ai-slot feature="shopping-assistant" label="Anything missing for your event?" />
        </div>

        <aside class="side-column" aria-label="Order summary">
          <h2>Order summary</h2>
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
    .page { max-width: var(--width-narrow); margin: var(--space-4) auto; padding-inline: var(--gutter); }
    /* section labels ("Purchases", "Rentals") are small eyebrows, like in the VELORA design */
    h2 { margin-block: var(--space-4) var(--space-2); color: var(--c-eyebrow); font-family: var(--font); font-size: 0.75rem; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase; }
    /* the lines on the left, the order summary stays in view on the right (below the lines on a phone) */
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 22rem; gap: var(--space-4); align-items: start; }
    .side-column { position: sticky; inset-block-start: var(--space-3); display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    .side-column h2 { margin-block: 0; color: var(--c-heading); font-family: var(--font-heading); font-size: 1.25rem; font-weight: 400; letter-spacing: 0; text-transform: none; }
    @media (max-width: 52rem) { .layout { grid-template-columns: 1fr; } .side-column { position: static; } }
    .summary { padding: 0; border: 0; background: transparent; }
    .summary + .summary { padding-block-start: var(--space-3); border-block-start: 1px dashed var(--c-card-border); }
    .summary p { display: flex; justify-content: space-between; gap: var(--space-2); margin: 0 0 var(--space-2); color: var(--c-muted); }
    .summary p strong { color: var(--c-text); }
    .summary .small { display: block; }
    .total { padding-block-start: var(--space-3); border-block-start: 1px dashed var(--c-card-border); color: var(--c-heading); font-size: 1.15rem; }
    .total strong { color: var(--c-accent); font-size: 1.3rem; }
    .checkout { display: block; box-sizing: border-box; inline-size: 100%; margin-block-start: var(--space-3); padding: 0.85rem var(--space-3); border: 0; border-radius: var(--radius); background: var(--c-accent); color: var(--c-on-accent); font-size: 1rem; font-weight: 700; text-align: center; text-decoration: none; cursor: pointer; }
    .checkout:disabled { opacity: 0.5; cursor: not-allowed; }
    .small { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
    .event-link { display: grid; gap: var(--space-1); margin-block: var(--space-3); padding: var(--space-3); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    .event-link label { font-weight: 600; }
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
