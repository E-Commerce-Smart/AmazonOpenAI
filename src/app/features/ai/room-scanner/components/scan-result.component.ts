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
      <h2>{{ result().roomType }}</h2>
      @if (result().estimatedAreaM2 !== null) {
        <p class="small">Estimated area: about {{ result().estimatedAreaM2 }} m² (a rough guess from the photo, not a measurement).</p>
      }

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
        <article class="card">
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
      @if (foundCount() > 0) {
        <p class="total">Cost to buy: <strong>{{ total() | number: '1.2-3' }} {{ currency }}</strong></p>
      }
      <p class="small">AI suggestion — check before you rely on it. Nothing is added until you confirm.</p>

      <div class="buttons">
        <button type="button" (click)="addToCartClicked.emit()" [disabled]="buyableCount() === 0 || isBusy()">Add suggested items to cart</button>
        @if (canAddToRequirements()) {
          <button type="button" class="secondary" (click)="addToRequirementsClicked.emit()" [disabled]="foundCount() === 0 || isBusy()">Add to event requirements</button>
        }
        <button type="button" class="secondary" (click)="retakeClicked.emit()" [disabled]="isBusy()">Retake photos</button>
      </div>
    </section>
  `,
  styles: `
    .result { border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); padding: var(--space-3); margin-block-start: var(--space-3); }
    h2 { margin: 0 0 var(--space-1); font-size: 1.2rem; }
    h3 { margin: var(--space-3) 0 var(--space-2); font-size: 1rem; }
    .compare { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--space-3); margin-block-end: var(--space-3); }
    figure { margin: 0; }
    figcaption { font-weight: 600; margin-block-end: var(--space-1); }
    .compare img { inline-size: 100%; block-size: auto; border-radius: var(--radius); }
    .legend li { margin-block-end: var(--space-1); }
    .linked { display: block; color: var(--c-accent); font-size: 0.9rem; }
    .card { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); padding-block: var(--space-2); border-block-end: 1px solid var(--c-border); }
    .card-main { display: grid; gap: var(--space-1); }
    .total { font-size: 1.05rem; margin-block: var(--space-3) var(--space-1); }
    .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block-start: var(--space-3); }
    .secondary { background: transparent; color: var(--c-text); border: 1px solid var(--c-border); }
    .small, .note { color: var(--c-muted); font-size: 0.9rem; }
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
