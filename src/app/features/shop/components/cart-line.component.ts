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
        <button type="button" aria-label="Remove" [disabled]="isBusy()" (click)="remove.emit()">Remove</button>
      </div>
    </article>
  `,
  styles: `
    .line { display: flex; align-items: center; gap: 1.25rem; flex-wrap: wrap; padding-block: 1rem; border-block-end: 1px solid var(--c-border); }
    .line:last-child { border-block-end: 0; padding-block-end: 0; }
    .line:first-of-type { padding-block-start: 0; }
    .line.has-problem { outline: 1px solid var(--c-danger); outline-offset: .5rem; border-radius: var(--radius); }
    img { inline-size: 6rem; block-size: 6rem; border-radius: var(--radius-lg); object-fit: cover; background: var(--c-surface-2); }
    .info { flex: 1; min-inline-size: 10rem; }
    h3 { margin: 0 0 .25rem; color: var(--c-text); font: 700 1.05rem var(--font); }
    p { margin: 0 0 .2rem; }
    .stepper { display: inline-flex; align-items: center; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); overflow: hidden; }
    .stepper button { inline-size: 2.4rem; block-size: 2.6rem; padding: 0; border: 0; border-radius: 0; background: var(--c-surface-2); font-size: var(--fs-lg); line-height: 1; cursor: pointer; }
    .stepper button:hover:not(:disabled) { background: var(--c-accent-soft); }
    .stepper span { min-inline-size: 2.6rem; text-align: center; font-weight: 700; }
    .side { display: flex; align-items: center; gap: 1.25rem; }
    .side strong { min-inline-size: 5.5rem; text-align: end; font-size: var(--fs-lg); }
    .side button { border: 0; background: transparent; color: var(--c-muted); padding: 0; font-size: 0; cursor: pointer; }
    .side button::before { content: '×'; font-size: var(--fs-xl); line-height: 1; }
    .side button:hover { color: var(--c-danger); }
    .small { color: var(--c-muted); font-size: var(--fs-md); }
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
