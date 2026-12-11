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
    .group { border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); padding: var(--space-3); margin-block-end: var(--space-2); }
    h3 { margin: 0 0 var(--space-2); color: var(--c-eyebrow); font-size: 0.75rem; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase; }
    .item { display: flex; justify-content: space-between; gap: var(--space-2); margin: 0 0 var(--space-1); }
    .note { color: var(--c-muted); font-size: 0.9rem; margin: 0 0 var(--space-1); }
    .problem { color: var(--c-danger); margin: 0 0 var(--space-1); }
    .totals { display: grid; grid-template-columns: 1fr auto; gap: var(--space-2) var(--space-3); margin-block: var(--space-3); padding: var(--space-3); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    .totals dt, .totals dd { margin: 0; }
    .totals dt { color: var(--c-muted); }
    .totals dd { text-align: end; }
    /* the Total is big and mauve with a dashed line above it */
    .grand { padding-block-start: var(--space-3); border-block-start: 1px dashed var(--c-card-border); color: var(--c-heading); font-weight: 700; font-size: 1.15rem; }
    dd.grand { color: var(--c-accent); font-size: 1.3rem; }
  `,
})
export class OrderSummaryComponent {
  readonly groups = input.required<CheckoutGroup[]>();
  readonly totals = input.required<OrderTotals>();
  readonly currency = input('JOD');
}
