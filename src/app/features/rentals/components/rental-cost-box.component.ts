// OWNER: Wadea (wadea) — shows the price breakdown of a rental (numbers come from the rental engine).
import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import type { RentalQuote } from '@core/rental-engine';

@Component({
  selector: 'app-rental-cost-box',
  imports: [DecimalPipe],
  template: `
    <section class="box" aria-label="Cost">
      <h2>Cost</h2>
      @if (quote(); as price) {
        <dl>
          <dt>{{ quantity() }} × {{ unitPriceDaily() | number: '1.2-3' }} {{ currency() }} × {{ price.days }} day(s)</dt>
          <dd>{{ price.rentCost | number: '1.2-3' }} {{ currency() }}</dd>
          <dt>Delivery fee</dt>
          <dd>{{ price.deliveryFee | number: '1.2-3' }} {{ currency() }}</dd>
          <dt>Deposit (paid back after the return)</dt>
          <dd>{{ price.depositAmount | number: '1.2-3' }} {{ currency() }}</dd>
          <dt class="total">Total due</dt>
          <dd class="total">{{ price.totalDue | number: '1.2-3' }} {{ currency() }}</dd>
        </dl>
      } @else {
        <p class="hint">Choose your dates and quantity to see the price.</p>
      }
    </section>
  `,
  styles: `
    .box { border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); padding: var(--space-4); }
    h2 { margin: 0 0 var(--space-2); font-family: var(--font-heading); font-weight: 400; font-size: 1.15rem; }
    dl { display: grid; grid-template-columns: 1fr auto; gap: var(--space-1) var(--space-3); margin: 0; }
    dd { margin: 0; text-align: end; }
    .total { color: var(--c-accent); font-weight: 700; padding-block-start: var(--space-2); border-block-start: 1px dashed var(--c-card-border); }
    .hint { color: var(--c-muted); margin: 0; }
  `,
})
export class RentalCostBoxComponent {
  /** null while the dates or the quantity are not valid yet */
  readonly quote = input<RentalQuote | null>(null);
  readonly quantity = input(1);
  readonly unitPriceDaily = input(0);
  readonly currency = input('JOD');
}
