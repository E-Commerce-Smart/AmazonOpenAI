// Module #1 AI Event Designer — the suggested layout: items per zone, buy / rent choice, subtotals and the total.
import { DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import {
  availableUnits,
  canBuy,
  canRent,
  costOf,
  designTotal,
  isOverBudget,
  pricedItems,
  quantityOf,
  zoneSubtotal,
  type BuyOrRent,
  type DesignItem,
  type DesignZone,
} from '../event-designer.logic';

export interface ModeChange {
  itemKey: string;
  mode: BuyOrRent;
}

@Component({
  selector: 'app-design-result',
  imports: [DecimalPipe],
  template: `
    <section class="result" aria-live="polite">
      <h2>Suggested layout</h2>

      @if (pricedCount() === 0) {
        <p class="note" role="status">We could not match any of these items with a product of the platform yet. Try again, or change the style.</p>
      }

      @for (zone of zones(); track zone.name) {
        <section class="zone">
          <h3>{{ zone.name }}</h3>
          @for (item of zone.items; track item.key) {
            <article class="card">
              @if (item.product; as product) {
                <div class="card-main">
                  <strong>{{ product.name }}</strong>
                  <span>{{ quantityOf(item) }} × {{ unitPriceText(item) }}</span>
                  @if (item.quantity > availableUnits(product, item.mode)) {
                    <small class="problem">Only {{ availableUnits(product, item.mode) }} available (the AI asked for {{ item.quantity }}).</small>
                  }
                  @if (canBuy(product) && canRent(product)) {
                    <span class="mode" role="group" [attr.aria-label]="'Buy or rent ' + product.name">
                      <button type="button" [class.on]="item.mode === 'buy'" [attr.aria-pressed]="item.mode === 'buy'" (click)="chooseMode(item, 'buy')">Buy</button>
                      <button type="button" [class.on]="item.mode === 'rent'" [attr.aria-pressed]="item.mode === 'rent'" (click)="chooseMode(item, 'rent')">Rent</button>
                    </span>
                  } @else {
                    <small>{{ item.mode === 'buy' ? 'For sale only' : 'For rent only' }}</small>
                  }
                </div>
                <strong class="cost">{{ cost(item) | number: '1.2-3' }} {{ currency }}</strong>
              } @else {
                <div class="card-main">
                  <strong>{{ item.query }}</strong>
                  <small>No matching product on the platform.</small>
                </div>
              }
            </article>
          }
          <p class="subtotal">Subtotal: <strong>{{ subtotal(zone) | number: '1.2-3' }} {{ currency }}</strong></p>
        </section>
      }

      <p class="total" [class.over]="isOver()" role="status">
        Total: <strong>{{ total() | number: '1.2-3' }} {{ currency }}</strong> of {{ budget() | number: '1.2-3' }} {{ currency }}
        @if (isOver()) { <span> — over your budget by {{ total() - budget() | number: '1.2-3' }} {{ currency }}</span> }
      </p>
      <p class="small">AI suggestion — check before you rely on it. Nothing is added until you confirm.</p>

      <div class="buttons">
        <button type="button" (click)="addToCartClicked.emit()" [disabled]="pricedCount() === 0 || isBusy()">Add all to cart</button>
        @if (canAddToRequirements()) {
          <button type="button" class="secondary" (click)="addToRequirementsClicked.emit()" [disabled]="pricedCount() === 0 || isBusy()">Add to event requirements</button>
        }
        <button type="button" class="secondary" (click)="regenerateClicked.emit()" [disabled]="isBusy()">Regenerate</button>
      </div>
    </section>
  `,
  styles: `
    .result { border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); padding: var(--space-3); margin-block-start: var(--space-3); }
    h2 { margin: 0 0 var(--space-3); font-size: 1.15rem; }
    h3 { margin: var(--space-3) 0 var(--space-2); font-size: 1rem; }
    .card { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); padding-block: var(--space-2); border-block-end: 1px solid var(--c-border); }
    .card-main { display: grid; gap: var(--space-1); }
    .mode { display: inline-flex; gap: var(--space-1); }
    .mode button { padding: 0.15rem 0.7rem; background: transparent; color: var(--c-text); border: 1px solid var(--c-border); border-radius: var(--radius); cursor: pointer; }
    .mode button.on { background: var(--c-accent); color: #fff; border-color: var(--c-accent); }
    .subtotal { text-align: end; margin: var(--space-1) 0 0; }
    .total { font-size: 1.1rem; margin-block: var(--space-3) var(--space-1); }
    .total.over { color: var(--c-danger); }
    .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block-start: var(--space-3); }
    .secondary { background: transparent; color: var(--c-text); border: 1px solid var(--c-border); }
    .small, .note { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
  `,
})
export class DesignResultComponent {
  readonly zones = input.required<DesignZone[]>();
  readonly days = input.required<number>();
  readonly budget = input.required<number>();
  readonly canAddToRequirements = input(false);
  readonly isBusy = input(false);

  readonly modeChanged = output<ModeChange>();
  readonly addToCartClicked = output<void>();
  readonly addToRequirementsClicked = output<void>();
  readonly regenerateClicked = output<void>();

  readonly currency = 'JOD';
  readonly pricedCount = computed(() => pricedItems(this.zones()).length);
  readonly total = computed(() => designTotal(this.zones(), this.days()));
  readonly isOver = computed(() => isOverBudget(this.total(), this.budget()));

  // The pure functions are shown to the template, so it never does its own maths.
  readonly quantityOf = quantityOf;
  readonly availableUnits = availableUnits;
  readonly canBuy = canBuy;
  readonly canRent = canRent;

  cost(item: DesignItem): number {
    return costOf(item, this.days());
  }

  subtotal(zone: DesignZone): number {
    return zoneSubtotal(zone, this.days());
  }

  unitPriceText(item: DesignItem): string {
    const product = item.product;
    if (!product) return '';
    if (item.mode === 'rent') return `${(product.rentPriceDaily ?? 0).toFixed(3)} ${this.currency} per day × ${this.days()} day(s)`;
    return `${(product.salePrice ?? 0).toFixed(3)} ${this.currency}`;
  }

  chooseMode(item: DesignItem, mode: BuyOrRent): void {
    this.modeChanged.emit({ itemKey: item.key, mode });
  }
}
