// <app-shipment-tracking> — shows order.shipping (carrier, tracking number, status) as a timeline.
// It has a loading, an error and an empty state (an order without a shipment).
import { Component, computed, input, output } from '@angular/core';
import type { Order } from '@data/models/order.model';
import { DataStateComponent } from '@shared/ui';
import { CURRENCY, SHIPMENT_STEPS, STEP_LABELS, stepState } from '../aramex-shipping.logic';

@Component({
  selector: 'app-shipment-tracking',
  imports: [DataStateComponent],
  template: `
    <app-data-state
      [loading]="isLoading()"
      [error]="error()"
      [empty]="shipping() === null"
      emptyTitle="No shipment yet"
      emptyMessage="This order has no Aramex shipment."
      (retry)="retry.emit()"
    >
      @if (shipping(); as shipment) {
        <section class="tracking" aria-label="Shipment tracking">
          <p class="summary">
            <strong>Aramex</strong> · Tracking number <code>{{ shipment.trackingNo }}</code> · {{ shipment.price }} {{ currency }}
          </p>
          <ol class="timeline">
            @for (step of steps; track step) {
              <li [class]="stepState(step, shipment.status)" [attr.aria-current]="step === shipment.status ? 'step' : null">
                {{ labels[step] }}
              </li>
            }
          </ol>
        </section>
      }
    </app-data-state>
  `,
  styles: `
    .summary code { background: var(--c-surface-2, transparent); padding: 0 0.3rem; border-radius: var(--radius-sm); }
    .timeline { list-style: none; margin: var(--space-3) 0 0; padding: 0; display: grid; gap: var(--space-2); }
    li { position: relative; padding-inline-start: 1.8rem; color: var(--c-text-muted); }
    li::before { content: ''; position: absolute; inset-inline-start: 0; inset-block-start: 0.25rem; inline-size: 0.9rem; block-size: 0.9rem; border-radius: 50%; border: 2px solid var(--c-border); }
    li.done { color: var(--c-text); }
    li.done::before { background: var(--c-accent); border-color: var(--c-accent); }
    li.current { color: var(--c-text); font-weight: 700; }
    li.current::before { border-color: var(--c-accent); }
  `,
})
export class ShipmentTrackingComponent {
  readonly order = input<Order | null>(null);
  readonly isLoading = input(false);
  readonly error = input<string | null>(null);
  readonly retry = output<void>();

  protected readonly shipping = computed(() => this.order()?.shipping ?? null);
  protected readonly steps = SHIPMENT_STEPS;
  protected readonly labels = STEP_LABELS;
  protected readonly currency = CURRENCY;
  protected readonly stepState = stepState;
}
