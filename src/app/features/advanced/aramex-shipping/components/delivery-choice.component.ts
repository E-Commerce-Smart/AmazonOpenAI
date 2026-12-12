// <app-delivery-choice> — the customer picks Aramex delivery or pick-up.
// Inputs: the city and the total weight of the order. Output: { method, price, shipping }.
// The price goes to the order total (totals.deliveryFee) in the checkout; there is no second delivery price.
import { Component, computed, effect, input, output, signal } from '@angular/core';
import { CURRENCY, deliveryChoice, pickupChoice, type DeliveryChoice, type DeliveryMethod } from '../aramex-shipping.logic';

@Component({
  selector: 'app-delivery-choice',
  template: `
    <fieldset class="choice">
      <legend>Delivery</legend>
      <label class="option" [class.selected]="method() === 'delivery'">
        <input type="radio" name="delivery-method" value="delivery" [checked]="method() === 'delivery'" (change)="select('delivery')" />
        <span class="name">Aramex delivery</span>
        <span class="price">{{ deliveryPrice() }} {{ currency }}</span>
        <span class="hint">To {{ city() || 'your city' }}, about {{ weightKg() }} kg</span>
      </label>
      <label class="option" [class.selected]="method() === 'pickup'">
        <input type="radio" name="delivery-method" value="pickup" [checked]="method() === 'pickup'" (change)="select('pickup')" />
        <span class="name">Pick-up</span>
        <span class="price">Free</span>
        <span class="hint">You collect the order yourself</span>
      </label>
    </fieldset>
  `,
  styles: `
    .choice { display: grid; gap: var(--space-2); border: 0; padding: 0; margin: 0; }
    legend { font-weight: 600; margin-block-end: var(--space-2); }
    .option { display: grid; grid-template-columns: auto 1fr auto; gap: 0.1rem var(--space-2); align-items: center; border: 1.5px solid var(--c-border); border-radius: var(--radius-lg); padding: var(--space-2) var(--space-3); cursor: pointer; }
    .option.selected { border-color: var(--c-accent); }
    .price { font-weight: 600; }
    .hint { grid-column: 2 / 4; color: var(--c-text-muted); font-size: var(--fs-sm); }
  `,
})
export class DeliveryChoiceComponent {
  readonly city = input('');
  readonly weightKg = input(0);
  readonly chosen = output<DeliveryChoice>();

  protected readonly currency = CURRENCY;
  protected readonly method = signal<DeliveryMethod>('delivery');

  /** Built again only when the city or the weight changes, so the fake tracking number stays the same while the customer clicks. */
  private readonly delivery = computed(() => deliveryChoice(this.city(), this.weightKg()));
  protected readonly deliveryPrice = computed(() => this.delivery().price);
  private readonly choice = computed(() => (this.method() === 'delivery' ? this.delivery() : pickupChoice()));

  constructor() {
    // The parent always knows the current choice, also at the start.
    effect(() => this.chosen.emit(this.choice()));
  }

  select(method: DeliveryMethod): void {
    this.method.set(method);
  }
}
