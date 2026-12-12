// Module #2 AI Room Scanner — the result: before / after photos, the legend and the products we found.
import { DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import {
  SCAN_CURRENCY,
  buyTotal,
  canBuy,
  canRent,
  costOf,
  isBuyable,
  markersOfPhoto,
  productItemFor,
  quantityOf,
  stockOf,
  type Marker,
  type Placement,
  type RoomItem,
  type ScanResult,
} from '../room-scanner.logic';
import { MarkerPhotoComponent } from './marker-photo.component';

@Component({
  selector: 'app-scan-result',
  imports: [DecimalPipe, MarkerPhotoComponent],
  template: `
    <section class="result" aria-live="polite">
      <header class="head">
        <p class="eyebrow">Scan result</p>
        <h2>{{ result().roomType }}</h2>
        @if (result().estimatedAreaM2 !== null) {
          <p class="small">Estimated area: about {{ result().estimatedAreaM2 }} m² (a rough guess from the photo, not a measurement).</p>
        }
      </header>

      @for (photo of result().photos; track $index; let photoIndex = $index) {
        <div class="compare">
          <figure>
            <figcaption>Before</figcaption>
            <img [src]="photo" [alt]="'Photo ' + (photoIndex + 1) + ' before'" />
          </figure>
          <figure>
            <figcaption>After (suggested places)</figcaption>
            <app-marker-photo [src]="photo" [alt]="'Photo ' + (photoIndex + 1) + ' with the suggested places'" [markers]="markersOf(photoIndex)" />
          </figure>
        </div>
      }

      @if (result().placements.length > 0) {
        <h3>Suggested places</h3>
        <ol class="legend">
          @for (placement of result().placements; track $index) {
            <li>
              <strong>{{ placement.item }}</strong>
              @if (result().photos.length > 1) { <span class="small"> (photo {{ shownPhotoNumber(placement) }})</span> }
              @if (placement.reason) { — {{ placement.reason }} }
              @if (productFor(placement); as linked) {
                <span class="linked">Product: {{ linked.product?.name }}</span>
              }
            </li>
          }
        </ol>
      }

      <h3>Products for this room</h3>
      @if (foundCount() === 0) {
        <p class="note" role="status">We could not match any suggestion with a product of the platform yet.</p>
      }
      @for (item of result().items; track item.key) {
        <article class="card" [class.missing]="!item.product">
          @if (item.product; as product) {
            <div class="card-main">
              <strong>{{ product.name }}</strong>
              <span>{{ quantityOf(item) }} × {{ unitPriceText(item) }}</span>
              @if (item.quantity > availableOf(item)) { <small class="problem">Only {{ availableOf(item) }} available (the AI suggested {{ item.quantity }}).</small> }
              @if (!isBuyable(item)) { <small>For rent only: it can be added to your event requirements, not to the cart.</small> }
            </div>
            @if (isBuyable(item)) { <strong class="cost">{{ cost(item) | number: '1.2-3' }} {{ currency }}</strong> }
          } @else {
            <div class="card-main">
              <strong>{{ item.query }}</strong>
              <small>No matching product on the platform.</small>
            </div>
          }
        </article>
      }

      <div class="summary">
        @if (foundCount() > 0) {
          <p class="total">Cost to buy: <strong>{{ total() | number: '1.2-3' }} {{ currency }}</strong></p>
        }
        <p class="small">AI suggestion — check before you rely on it. Nothing is added until you confirm.</p>

        <div class="buttons">
          <button type="button" class="primary" (click)="addToCartClicked.emit()" [disabled]="buyableCount() === 0 || isBusy()">Add suggested items to cart</button>
          @if (canAddToRequirements()) {
            <button type="button" class="secondary" (click)="addToRequirementsClicked.emit()" [disabled]="foundCount() === 0 || isBusy()">Add to event requirements</button>
          }
          <button type="button" class="secondary" (click)="retakeClicked.emit()" [disabled]="isBusy()">Retake photos</button>
        </div>
      </div>
    </section>
  `,
  styles: `
    .result { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-4); margin-block-start: var(--space-3); }
    .head { margin-block-end: var(--space-3); }
    .eyebrow { margin: 0; color: var(--c-muted); font-size: var(--fs-xs); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    h2 { margin: var(--space-1) 0; font-family: var(--font-heading); font-size: var(--fs-xl); color: var(--c-heading); }
    h3 { margin: var(--space-4) 0 var(--space-2); font-family: var(--font-heading); font-size: var(--fs-lg); color: var(--c-heading); }
    .compare { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--space-3); margin-block-end: var(--space-3); padding: var(--space-2); border-radius: var(--radius-lg); background: var(--c-surface-2); }
    figure { margin: 0; }
    figcaption { display: inline-block; margin-block-end: var(--space-1); padding: .15rem .7rem; border-radius: var(--radius-pill); background: var(--c-accent-soft); color: var(--c-accent); font-size: var(--fs-sm); font-weight: 700; }
    .compare img { inline-size: 100%; block-size: auto; border-radius: var(--radius); }
    .legend { display: grid; gap: var(--space-2); margin: 0; padding: 0; list-style: none; counter-reset: place; }
    .legend li { position: relative; padding: var(--space-2) var(--space-3); padding-inline-start: 3rem; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface-2); counter-increment: place; }
    .legend li::before {
      content: counter(place); position: absolute; inset-inline-start: var(--space-2); inset-block-start: var(--space-2); display: grid; place-items: center;
      inline-size: 1.7rem; block-size: 1.7rem; border-radius: 50%; background: var(--c-accent); color: #fff; font-size: var(--fs-sm); font-weight: 700;
    }
    .linked { display: block; margin-block-start: .2rem; color: var(--c-accent); font-size: var(--fs-md); font-weight: 600; }
    .card { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); margin-block-end: var(--space-2); padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .card.missing { background: repeating-linear-gradient(135deg, var(--c-surface-2), var(--c-surface-2) 8px, var(--c-surface) 8px, var(--c-surface) 16px); color: var(--c-muted); }
    .card-main { display: grid; gap: var(--space-1); }
    .cost { color: var(--c-accent); white-space: nowrap; }
    .summary { margin-block-start: var(--space-4); padding: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface-2); }
    .total { margin: 0 0 var(--space-1); font-size: var(--fs-lg); color: var(--c-heading); }
    .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block-start: var(--space-3); }
    .small, .note { color: var(--c-muted); font-size: var(--fs-md); margin: 0; }
    .problem { color: var(--c-danger); }
  `,
})
export class ScanResultComponent {
  readonly result = input.required<ScanResult>();
  readonly canAddToRequirements = input(false);
  readonly isBusy = input(false);

  readonly addToCartClicked = output<void>();
  readonly addToRequirementsClicked = output<void>();
  readonly retakeClicked = output<void>();

  readonly currency = SCAN_CURRENCY;
  readonly foundCount = computed(() => this.result().items.filter((item) => item.product !== null).length);
  readonly buyableCount = computed(() => this.result().items.filter(isBuyable).length);
  readonly total = computed(() => buyTotal(this.result().items));

  // The pure functions are shown to the template, so it never does its own maths.
  readonly quantityOf = quantityOf;
  readonly isBuyable = isBuyable;

  markersOf(photoIndex: number): Marker[] {
    return markersOfPhoto(this.result().placements, photoIndex, this.result().photos.length);
  }

  /** Photos are numbered from 1 for the user; a placement that points past the last photo shows on the last one. */
  shownPhotoNumber(placement: Placement): number {
    return Math.min(placement.photoIndex, this.result().photos.length - 1) + 1;
  }

  productFor(placement: Placement): RoomItem | null {
    return productItemFor(this.result().items, placement.kind);
  }

  availableOf(item: RoomItem): number {
    if (!item.product) return 0;
    return isBuyable(item) ? stockOf(item.product) : item.product.quantity.total;
  }

  cost(item: RoomItem): number {
    return costOf(item);
  }

  unitPriceText(item: RoomItem): string {
    const product = item.product;
    if (!product) return '';
    if (canBuy(product)) return `${(product.salePrice ?? 0).toFixed(3)} ${this.currency}`;
    return canRent(product) ? `${(product.rentPriceDaily ?? 0).toFixed(3)} ${this.currency} per day` : '';
  }
}
