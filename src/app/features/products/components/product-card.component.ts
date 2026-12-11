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
    article {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      border: 1px solid #e3d8d0;
      border-radius: 1rem;
      color: var(--card-text, var(--ink, #19272a));
      box-sizing: border-box;
      background: #fffaf4;
      box-shadow: 0 5px 18px rgb(38 27 35 / .08);
      transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
    }
    article:hover {
      transform: translateY(-3px);
      border-color: color-mix(in srgb, var(--card-link, #80566d) 35%, var(--card-line, #e3d8d0));
      box-shadow: 0 10px 26px rgb(38 27 35 / .14);
    }
    .product-visual { position: relative; }
    .product-photo {
      position: relative;
      display: block;
      overflow: hidden;
      height: 9.5rem;
      background: #faf5ee;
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
      inset-block-start: .7rem;
      inset-inline-start: .7rem;
      padding: .32rem .58rem;
      border-radius: 99rem;
      color: #30232d;
      background: #fff8f1ed;
      font-size: .7rem;
      font-weight: 800;
      text-transform: capitalize;
      pointer-events: none;
    }
    .favorite-button {
      position: absolute;
      inset-block-start: .65rem;
      inset-inline-end: .65rem;
      display: grid;
      width: 2.5rem;
      height: 2.5rem;
      place-items: center;
      padding: 0;
      border: 1px solid rgb(96 52 78 / .16);
      border-radius: 50%;
      background: #fffaf4;
      color: #60344e;
      box-shadow: 0 3px 12px rgb(36 27 36 / .16);
      font-size: 1.55rem;
      line-height: 1;
      cursor: pointer;
      transition: transform 180ms ease, background-color 180ms ease, color 180ms ease;
    }
    .favorite-button:hover:not(:disabled) { transform: scale(1.08); background: #60344e; color: #fffaf4; }
    .favorite-button[aria-pressed="true"] { background: #60344e; color: #fffaf4; }
    .favorite-button:focus-visible { outline: 3px solid #f4be82; outline-offset: 3px; }
    .favorite-button:disabled { opacity: 1; cursor: default; }
    .photo-placeholder {
      width: 100%;
      height: 9.5rem;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: .45rem;
      border: 1px dashed #e3d8d0;
      background: #faf5ee;
      color: var(--card-text, var(--ink, #19272a));
      text-decoration: none;
    }
    .photo-placeholder span { color: var(--card-link, var(--accent, #80566d)); font-size: 1.5rem; }
    .photo-placeholder strong { font-size: .88rem; }
    .card-body {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: .55rem;
      padding: .95rem;
    }
    .card-heading, .card-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: .55rem;
    }
    h3 { margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 1.15rem; line-height: 1.25; }
    h3 a { color: var(--card-text, var(--ink, #19272a)); text-decoration: none; }
    h3 a:hover { color: var(--card-link, #80566d); }
    .rating {
      flex: 0 0 auto;
      padding: .25rem .45rem;
      border-radius: 99rem;
      color: #624326;
      background: #f4be8233;
      font-weight: 800;
    }
    .supplier, .stock { margin: 0; color: var(--card-muted, var(--muted, #706570)); font-size: .82rem; }
    .supplier span { color: var(--card-muted, var(--muted, #706570)); }
    .price-list { display: flex; flex-wrap: wrap; gap: .45rem; }
    .price-list p { display: grid; flex: 1 1 7rem; gap: .1rem; margin: 0; padding: .45rem .55rem; border-radius: .55rem; background: color-mix(in srgb, var(--card-link, #80566d) 7%, white); }
    .price-list strong { color: var(--card-link, #80566d); font-size: .92rem; }
    .price-list small { color: var(--card-muted, var(--muted, #706570)); font-size: .72rem; }
    .stock { display: flex; align-items: center; gap: .35rem; }
    .stock > span { color: #39714f; font-weight: 900; }
    .stock.out-of-stock > span { color: #a33b32; }
    .card-actions { justify-content: flex-start; flex-wrap: wrap; }
    .view-link {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: .5rem;
      margin-block-start: auto;
      padding: .62rem .8rem;
      min-height: 2.8rem;
      border: 1px solid #60344e;
      border-radius: .55rem;
      color: #fffaf4;
      background: #60344e;
      font-family: Georgia, 'Times New Roman', serif;
      font-weight: 700;
      text-decoration: none;
      transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease;
    }
    .view-link:hover { border-color: #f4be82; color: #241b24; background: #f4be82; }
    button:disabled {
      opacity: 0.72;
      cursor: default;
    }
    button {
      border: 1px solid #e3d8d0;
      border-radius: .5rem;
      padding: .38rem .6rem;
      background: #fffaf4;
      color: #60344e;
      cursor: pointer;
    }
    .card-actions button { min-height: 2.25rem; padding: .38rem .65rem; font-size: .82rem; }
    @media (max-width: 40rem) {
      .product-photo, .photo-placeholder { height: 11rem; }
    }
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
