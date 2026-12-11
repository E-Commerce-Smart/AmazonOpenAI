import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Product } from '@data/models/product.model';
import { I18nService } from '@core/i18n/i18n.service';
import { productPhotos } from './product-photo.logic';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink],
  template: `@let item = product();
    <article class="product-card">
      <div class="product-visual">
        @if (photoFor(item); as photo) {
          <a class="product-photo" [routerLink]="['/products', item.id]" [attr.aria-label]="'View ' + item.name">
            <img [src]="photo" [alt]="item.name" loading="lazy" />
          </a>
        } @else {
          <a class="photo-placeholder" [routerLink]="['/products', item.id]" [attr.aria-label]="'View ' + item.name">
            <span aria-hidden="true">✳</span>
            <strong>Product photo needed</strong>
          </a>
        }
        <span class="offer-badge">{{ item.offerType === 'both' ? 'Buy or rent' : item.offerType === 'rent' ? 'For rent' : 'For sale' }}</span>
        @if (actions()) {
          <button class="favorite-button" type="button" [disabled]="saved()" [attr.aria-pressed]="saved()" [attr.aria-label]="saved() ? 'Saved to wishlist' : 'Save to wishlist'" [title]="saved() ? 'Saved to wishlist' : 'Save to wishlist'" (click)="save.emit(item)">
            <span aria-hidden="true">{{ saved() ? '♥' : '♡' }}</span>
          </button>
        }
      </div>
      <div class="card-body">
        <div class="card-heading">
          <h3><a [routerLink]="['/products', item.id]">{{ item.name }}</a></h3>
          <small class="rating" [attr.aria-label]="'Rating ' + item.rating.average + ' out of 5'">★ {{ item.rating.average }}</small>
        </div>
        <p class="supplier">{{ item.company.name }} <span>· {{ item.location.city }}</span></p>
        <div class="price-list">
          @if (item.salePrice != null) {
            <p><strong>{{ i18n.formatMoney(item.salePrice, item.currency) }}</strong><small>to buy</small></p>
          }
          @if (item.rentPriceDaily != null) {
            <p><strong>{{ i18n.formatMoney(item.rentPriceDaily, item.currency) }}</strong><small>per day</small></p>
          }
        </div>
        <p class="stock" [class.out-of-stock]="item.quantity.total - item.quantity.sold <= 0">
          <span aria-hidden="true">{{ item.quantity.total - item.quantity.sold > 0 ? '✓' : '!' }}</span>
          {{ item.quantity.total - item.quantity.sold > 0 ? 'Available' : 'Currently unavailable' }}
        </p>
        @if (actions()) {
          <div class="card-actions">
            <button type="button" [attr.aria-pressed]="compared()" (click)="compare.emit(item.id)">{{ compared() ? 'Remove compare' : 'Compare' }}</button>
          </div>
        }
        <a class="view-link" [routerLink]="['/products', item.id]">View product <span aria-hidden="true">↗</span></a>
      </div>
    </article>`,
  styles: `
    :host {
      display: block;
    }
    /* VELORA card: soft surface, thin border, 16px radius; it lifts a little on hover. */
    article {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      border: 1px solid var(--c-card-border);
      border-radius: var(--radius-lg);
      color: var(--c-text);
      box-sizing: border-box;
      background: var(--c-surface);
      transition: transform var(--speed) var(--ease), box-shadow var(--speed) var(--ease), border-color var(--speed) var(--ease);
    }
    article:hover {
      transform: translateY(-3px);
      border-color: var(--c-accent-tint);
      box-shadow: var(--shadow);
    }
    .product-visual { position: relative; }
    .product-photo {
      position: relative;
      display: block;
      overflow: hidden;
      height: 14rem;
      background: var(--c-gold-soft);
    }
    .product-photo img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 300ms ease;
    }
    article:hover .product-photo img { transform: scale(1.035); }
    .offer-badge {
      position: absolute;
      inset-block-start: .75rem;
      inset-inline-start: .75rem;
      padding: .3rem .65rem;
      border-radius: var(--radius-pill);
      color: var(--c-gold);
      background: var(--c-panel-dark);
      font-size: .72rem;
      font-weight: 800;
      pointer-events: none;
    }
    .favorite-button {
      position: absolute;
      inset-block-start: .7rem;
      inset-inline-end: .7rem;
      display: grid;
      width: 2.4rem;
      height: 2.4rem;
      place-items: center;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: var(--c-surface);
      color: var(--c-accent);
      box-shadow: 0 2px 10px rgb(36 27 36 / .16);
      font-size: 1.4rem;
      line-height: 1;
      cursor: pointer;
      transition: transform var(--speed) var(--ease), background-color var(--speed) var(--ease), color var(--speed) var(--ease);
    }
    .favorite-button:hover:not(:disabled) { transform: scale(1.08); background: var(--c-accent); color: var(--c-on-accent); }
    .favorite-button[aria-pressed="true"] { background: var(--c-accent); color: var(--c-on-accent); }
    .favorite-button:focus-visible { outline: 3px solid var(--c-gold); outline-offset: 3px; }
    .favorite-button:disabled { opacity: 1; cursor: default; }
    .photo-placeholder {
      width: 100%;
      height: 14rem;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: .45rem;
      background: var(--c-surface-2);
      color: var(--c-muted);
      text-decoration: none;
    }
    .photo-placeholder span { color: var(--c-accent); font-size: 1.5rem; }
    .photo-placeholder strong { font-size: .88rem; font-weight: 600; }
    .card-body {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: .45rem;
      padding: 1.1rem 1.15rem 1.15rem;
    }
    .card-heading, .card-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: .55rem;
    }
    h3 { margin: 0; font-family: var(--font); font-size: 1.05rem; font-weight: 700; line-height: 1.3; }
    h3 a { color: var(--c-text); text-decoration: none; }
    h3 a:hover { color: var(--c-accent); }
    .rating { flex: 0 0 auto; color: var(--c-muted); font-size: .8rem; font-weight: 700; }
    .rating::first-letter { color: var(--c-star); }
    .supplier, .stock { margin: 0; color: var(--c-muted); font-size: .82rem; }
    .supplier span { color: var(--c-muted); }
    /* prices: the first one is the big mauve number, the second a quiet line */
    .price-list { display: flex; flex-wrap: wrap; align-items: baseline; gap: .15rem .6rem; }
    .price-list p { display: flex; align-items: baseline; gap: .3rem; margin: 0; }
    .price-list strong { color: var(--c-accent); font-size: 1.15rem; font-weight: 800; }
    .price-list p + p strong { font-size: .88rem; font-weight: 700; }
    .price-list small { color: var(--c-muted); font-size: .75rem; }
    .stock { display: flex; align-items: center; gap: .35rem; }
    .stock > span { color: var(--c-success); font-weight: 900; }
    .stock.out-of-stock > span { color: var(--c-danger); }
    .card-actions { justify-content: flex-start; flex-wrap: wrap; margin-block-start: auto; }
    /* the photo and the name already link to the product: this link stays for screen readers only */
    .view-link { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
    button:disabled {
      opacity: 0.72;
      cursor: default;
    }
    button {
      border: 1px solid var(--c-border);
      border-radius: var(--radius);
      padding: .38rem .6rem;
      background: var(--c-surface);
      color: var(--c-accent);
      cursor: pointer;
    }
    .card-actions button { min-height: 2.25rem; padding: .38rem .75rem; font-size: .82rem; }
  `,
})
export class ProductCardComponent {
  readonly i18n = inject(I18nService);
  readonly product = input.required<Product>();
  readonly compared = input(false);
  readonly saved = input(false);
  readonly actions = input(true);
  readonly save = output<Product>();
  readonly compare = output<string>();
  photoFor(item: Product): string {
    return productPhotos(item.images)[0] ?? '';
  }
}
