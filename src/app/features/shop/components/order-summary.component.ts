// OWNER: Wadea (wadea) — the order summary of the checkout: items per seller and the final costs.
import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import type { CheckoutGroup, OrderTotals } from '../services/checkout.logic';

@Component({
  selector: 'app-order-summary',
  imports: [DecimalPipe],
  template: `
    @for (group of groups(); track group.companyId; let groupNumber = $index) {
      <section class="group">
        <h3>Order {{ groupNumber + 1 }} of {{ groups().length }}</h3>
        @for (item of group.items; track item.entry.line.lineId) {
          <p class="item">
            <span>{{ item.entry.line.quantity }} × {{ item.entry.line.nameSnapshot }}</span>
            <strong>{{ item.lineTotal | number: '1.2-3' }} {{ currency() }}</strong>
          </p>
          @if (item.priceChanged) {
            <p class="note">The price changed since you added it: now {{ item.unitPrice | number: '1.2-3' }} {{ currency() }} each.</p>
          }
          @if (item.entry.problem) { <p class="problem" role="alert">{{ item.entry.problem }}</p> }
        }
      </section>
    }
    <dl class="totals">
      <dt>Subtotal</dt><dd>{{ totals().subtotal | number: '1.2-3' }} {{ currency() }}</dd>
      <dt>Delivery</dt><dd>{{ totals().deliveryFee | number: '1.2-3' }} {{ currency() }}</dd>
      <dt class="grand">Total</dt><dd class="grand">{{ totals().total | number: '1.2-3' }} {{ currency() }}</dd>
    </dl>
  `,
  styles: `
    :host { display: block; }
    .group { padding: 0 0 .75rem; margin-block-end: .75rem; border-block-end: 1px solid rgb(255 255 255 / .14); }
    h3 { margin: 0 0 var(--space-2); color: #b9a3b3; font: 700 .72rem var(--font); letter-spacing: .08em; text-transform: uppercase; }
    .item { display: flex; justify-content: space-between; gap: var(--space-2); margin: 0 0 .45rem; font-size: var(--fs-md); }
    .item strong { font-weight: 400; white-space: nowrap; }
    .note { color: #b9a3b3; font-size: var(--fs-sm); margin: 0 0 var(--space-1); }
    .problem { color: #ffb4a8; margin: 0 0 var(--space-1); }
    .totals { display: grid; grid-template-columns: 1fr auto; gap: .5rem var(--space-3); margin: 0; padding: 0; color: #b9a3b3; font-size: var(--fs-md); }
    .totals dt, .totals dd { margin: 0; }
    .totals dd { text-align: end; color: #efe3ea; }
    .grand { align-self: end; margin-block-start: .75rem; padding-block-start: 1rem; border-block-start: 1px solid rgb(255 255 255 / .14); color: #fff; font-weight: 700; font-size: var(--fs-md); }
    dd.grand { color: var(--c-gold); font: 400 1.9rem var(--font-heading); text-decoration: none; }
  `,
})
export class OrderSummaryComponent {
  readonly groups = input.required<CheckoutGroup[]>();
  readonly totals = input.required<OrderTotals>();
  readonly currency = input('JOD');
}
