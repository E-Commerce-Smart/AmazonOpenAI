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
      <header class="head">
        <h2>Suggested layout</h2>
        <p>Review the items, switch between buy and rent, then add them to your cart.</p>
      </header>

      @if (pricedCount() === 0) {
        <p class="note" role="status">We could not match any of these items with a product of the platform yet. Try again, or change the style.</p>
      }

      @for (zone of zones(); track zone.name) {
        <section class="zone">
          <div class="zone-head">
            <h3>{{ zone.name }}</h3>
            <span class="subtotal">Subtotal: <strong>{{ subtotal(zone) | number: '1.2-3' }} {{ currency }}</strong></span>
          </div>
          @for (item of zone.items; track item.key) {
            <article class="card" [class.missing]="!item.product">
              @if (item.product; as product) {
                @if (product.images[0]) { <img class="thumb" [src]="product.images[0]" [alt]="product.name" loading="lazy" /> } @else { <span class="thumb empty" aria-hidden="true"></span> }
                <div class="card-main">
                  <strong>{{ product.name }}</strong>
                  <span class="meta">{{ quantityOf(item) }} × {{ unitPriceText(item) }}</span>
                  @if (item.quantity > availableUnits(product, item.mode)) {
                    <small class="problem">Only {{ availableUnits(product, item.mode) }} available (the AI asked for {{ item.quantity }}).</small>
                  }
                  @if (canBuy(product) && canRent(product)) {
                    <span class="mode" role="group" [attr.aria-label]="'Buy or rent ' + product.name">
                      <button type="button" [class.on]="item.mode === 'buy'" [attr.aria-pressed]="item.mode === 'buy'" (click)="chooseMode(item, 'buy')">Buy</button>
                      <button type="button" [class.on]="item.mode === 'rent'" [attr.aria-pressed]="item.mode === 'rent'" (click)="chooseMode(item, 'rent')">Rent</button>
                    </span>
                  } @else {
                    <span class="only">{{ item.mode === 'buy' ? 'For sale only' : 'For rent only' }}</span>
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
        </section>
      }

      <div class="summary">
        <p class="total" [class.over]="isOver()" role="status">
          Total: <strong>{{ total() | number: '1.2-3' }} {{ currency }}</strong> of {{ budget() | number: '1.2-3' }} {{ currency }}
          @if (isOver()) { <span> — over your budget by {{ total() - budget() | number: '1.2-3' }} {{ currency }}</span> }
        </p>
        <div class="meter" aria-hidden="true"><span [style.inline-size.%]="usedPercent()"></span></div>
        <p class="small">AI suggestion — check before you rely on it. Nothing is added until you confirm.</p>

        <div class="buttons">
          <button type="button" class="primary" (click)="addToCartClicked.emit()" [disabled]="pricedCount() === 0 || isBusy()">Add all to cart</button>
          @if (canAddToRequirements()) {
            <button type="button" class="secondary" (click)="addToRequirementsClicked.emit()" [disabled]="pricedCount() === 0 || isBusy()">Add to event requirements</button>
          }
          <button type="button" class="secondary" (click)="regenerateClicked.emit()" [disabled]="isBusy()">Regenerate</button>
        </div>
      </div>
    </section>
  `,
  styles: `
    .result { margin-block-start: var(--space-4); display: grid; gap: var(--space-3); }
    .head h2 { margin: 0; font-family: var(--font-heading); font-size: var(--fs-xl); color: var(--c-heading); }
    .head p { margin: var(--space-1) 0 0; color: var(--c-muted); }
    .zone { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); overflow: hidden; }
    .zone-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); padding: var(--space-2) var(--space-3); background: var(--c-surface-2); }
    h3 { margin: 0; font-size: var(--fs-lg); color: var(--c-heading); }
    .subtotal { padding: .2rem .7rem; border-radius: var(--radius-pill); background: var(--c-gold-soft); color: var(--c-on-gold); font-size: var(--fs-sm); }
    .card { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3); border-block-start: 1px solid var(--c-border); }
    .card.missing { background: repeating-linear-gradient(135deg, transparent 0 8px, var(--c-surface-2) 8px 9px); color: var(--c-muted); }
    .thumb { inline-size: 4rem; block-size: 4rem; flex: none; border-radius: var(--radius); object-fit: cover; background: var(--c-surface-2); }
    .card-main { display: grid; flex: 1; gap: var(--space-1); min-inline-size: 0; }
    .meta, .only { color: var(--c-muted); font-size: var(--fs-md); }
    .cost { white-space: nowrap; color: var(--c-heading); font-size: var(--fs-lg); }
    .mode { display: inline-flex; inline-size: fit-content; padding: 2px; border: 1px solid var(--c-border); border-radius: var(--radius-pill); background: var(--c-surface-2); }
    .mode button { padding: .15rem .9rem; border: 0; border-radius: var(--radius-pill); background: transparent; box-shadow: none; font-size: var(--fs-sm); cursor: pointer; }
    .mode button.on { background: var(--c-accent); color: var(--c-on-accent); }
    .summary { padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }
    .total { margin: 0 0 var(--space-2); font-size: var(--fs-lg); }
    .total.over { color: var(--c-danger); }
    .meter { block-size: .5rem; border-radius: var(--radius-pill); background: var(--c-surface-2); overflow: hidden; }
    .meter span { display: block; block-size: 100%; border-radius: inherit; background: var(--c-accent); transition: inline-size var(--speed) var(--ease); }
    .total.over + .meter span { background: var(--c-danger); }
    .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block-start: var(--space-3); }
    .secondary { background: transparent; }
    .small, .note { color: var(--c-muted); font-size: var(--fs-md); }
    .problem { color: var(--c-danger); }
    @media (max-width: 34rem) { .card { flex-wrap: wrap; } .cost { margin-inline-start: auto; } }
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
  /** How much of the budget is used, for the bar (never more than 100). */
  readonly usedPercent = computed(() => (this.budget() > 0 ? Math.min(100, (this.total() / this.budget()) * 100) : 0));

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
