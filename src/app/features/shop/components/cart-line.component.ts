// OWNER: Wadea (wadea) — one line of the shopping cart: image, name, quantity stepper, line total, remove.
import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { canDecrease, canIncrease, type CartEntry } from '../services/cart.logic';

@Component({
  selector: 'app-cart-line',
  imports: [DecimalPipe],
  template: `
    <article class="line" [class.has-problem]="entry().problem">
      @if (entry().line.imageSnapshot) {
        <img [src]="entry().line.imageSnapshot" alt="" width="96" height="96" />
      }
      <div class="info">
        <h3>{{ entry().line.nameSnapshot }}</h3>
        @if (entry().line.mode === 'rent') {
          <p class="small">Rent {{ entry().line.rentStart }} to {{ entry().line.rentEnd }} (return day)</p>
        }
        <p class="small">
          {{ entry().line.unitPriceSnapshot | number: '1.2-3' }} {{ currency() }}
          {{ entry().line.mode === 'rent' ? 'per day' : 'each' }}
        </p>
        @if (entry().problem) { <p class="problem" role="alert">{{ entry().problem }}</p> }
      </div>
      <div class="stepper" role="group" [attr.aria-label]="'Quantity of ' + entry().line.nameSnapshot">
        <button type="button" aria-label="Decrease quantity" [disabled]="isBusy() || !canDecrease(entry())" (click)="quantityChange.emit(entry().line.quantity - 1)">−</button>
        <span aria-live="polite">{{ entry().line.quantity }}</span>
        <button type="button" aria-label="Increase quantity" [disabled]="isBusy() || !canIncrease(entry())" (click)="quantityChange.emit(entry().line.quantity + 1)">+</button>
      </div>
      <div class="side">
        <strong>{{ entry().lineTotal | number: '1.2-3' }} {{ currency() }}</strong>
        <button type="button" [disabled]="isBusy()" (click)="remove.emit()">Remove</button>
      </div>
    </article>
  `,
  styles: `
    .line { display: flex; align-items: center; gap: var(--space-3); flex-wrap: wrap; border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); padding: var(--space-3); margin-block-end: var(--space-2); }
    .line.has-problem { border-color: var(--c-danger); }
    img { border-radius: var(--radius); object-fit: cover; }
    .info { flex: 1; min-inline-size: 10rem; }
    h3 { font-size: 1.05rem; margin: 0 0 var(--space-1); color: var(--c-heading); }
    p { margin: 0 0 var(--space-1); }
    /* the quantity is one pill: - 1 + */
    .stepper { display: inline-flex; align-items: center; border: 1px solid var(--c-card-border); border-radius: 999px; background: var(--c-bg); }
    .stepper button { inline-size: 2.25rem; block-size: 2.25rem; padding: 0; border: 0; border-radius: 50%; background: transparent; font-size: 1.1rem; line-height: 1; cursor: pointer; }
    .stepper button:hover:not(:disabled) { background: var(--c-neutral-bg); }
    .stepper span { min-width: 2rem; text-align: center; font-weight: 700; }
    .side { display: grid; gap: var(--space-2); justify-items: end; }
    .side strong { color: var(--c-accent); font-size: 1.1rem; }
    .side button { border: 0; background: transparent; color: var(--c-muted); text-decoration: underline; cursor: pointer; padding: 0; }
    .small { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
  `,
})
export class CartLineComponent {
  readonly entry = input.required<CartEntry>();
  readonly currency = input('JOD');
  /** True while the cart is being saved, so the buttons cannot be pressed twice. */
  readonly isBusy = input(false);

  readonly quantityChange = output<number>();
  readonly remove = output<void>();

  // The template calls these plain functions directly.
  readonly canDecrease = canDecrease;
  readonly canIncrease = canIncrease;
}
