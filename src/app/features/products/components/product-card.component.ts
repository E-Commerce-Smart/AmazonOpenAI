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
            <span>Product photo</span>
          </a>
        }
        <span class="offer-badge">{{ item.offerType === 'both' ? 'Buy or rent' : item.offerType === 'rent' ? 'Rent' : 'Buy' }}</span>
        @if (showAvailability()) {
          <span class="availability-badge" [class.is-unavailable]="!isAvailable(item)" [attr.aria-label]="isAvailable(item) ? 'Available' : 'Unavailable'">
            <span class="availability-dot" aria-hidden="true"></span>
            {{ isAvailable(item) ? 'Available' : 'Unavailable' }}
          </span>
        }
        @if (actions()) {
          <button class="favorite-button" type="button" [disabled]="saved()" [attr.aria-pressed]="saved()" [attr.aria-label]="saved() ? 'Saved to wishlist' : 'Save to wishlist'" [title]="saved() ? 'Saved to wishlist' : 'Save to wishlist'" (click)="save.emit(item)">
            <svg viewBox="0 0 24 24" aria-hidden="true" [class.is-saved]="saved()"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" /></svg>
          </button>
        }
      </div>
      <div class="card-body">
        @if (item.tags[0]; as label) {
          <p class="category">{{ label }}</p>
        }
        <h3><a [routerLink]="['/products', item.id]">{{ item.name }}</a></h3>
        <p class="supplier">
          <span class="star" aria-hidden="true">★</span>
          @if (item.rating.count > 0) {
            <span [attr.aria-label]="'Rating ' + item.rating.average + ' out of 5'">{{ item.rating.average }} ({{ item.rating.count }})</span>
          } @else {
            <span>New</span>
          }
          <span>· {{ item.company.name }}</span>
        </p>
        <div class="price-row">
          <p class="price-list">
            @if (item.salePrice != null) {
              <strong>{{ i18n.formatMoney(item.salePrice, item.currency) }}</strong>
            }
            @if (item.rentPriceDaily != null) {
              @if (item.salePrice != null) {
                <small>or {{ i18n.formatMoney(item.rentPriceDaily, item.currency) }} / day</small>
              } @else {
                <strong>{{ i18n.formatMoney(item.rentPriceDaily, item.currency) }}</strong><small>/ day</small>
              }
            }
          </p>
          @if (actions()) {
            <label class="compare-box">
              <input type="checkbox" [checked]="compared()" (change)="compare.emit(item.id)" />
              Compare
            </label>
          }
        </div>
      </div>
    </article>`,
  styles: `
    :host { display: block; }
    article {
      display: flex;
      flex-direction: column;
      block-size: 100%;
      overflow: hidden;
      border: 1px solid var(--c-border);
      border-radius: 1rem;
      background: var(--c-surface);
      color: var(--c-text);
      transition: transform var(--speed) var(--ease), box-shadow var(--speed) var(--ease);
    }
    article:hover { transform: translateY(-3px); box-shadow: var(--shadow); }
    .product-visual { position: relative; }
    .product-photo,
    .photo-placeholder {
      display: block;
      aspect-ratio: 4 / 3;
      overflow: hidden;
      background: #efe3d7;
    }
    .photo-placeholder {
      display: grid;
      place-items: center;
      color: var(--c-muted);
      font-size: 0.82rem;
      text-decoration: none;
    }
    .product-photo img {
      inline-size: 100%;
      block-size: 100%;
      border-radius: 0;
      object-fit: cover;
      transition: transform 300ms ease;
    }
    article:hover .product-photo img { transform: scale(1.03); }
    .offer-badge {
      position: absolute;
      inset-block-start: 0.8rem;
      inset-inline-start: 0.8rem;
      padding: 0.25rem 0.7rem;
      border-radius: 999px;
      background: #241b24;
      color: #f4be82;
      font-size: 0.7rem;
      font-weight: 800;
      pointer-events: none;
    }
    .availability-badge {
      position: absolute;
      inset-block-end: 0.8rem;
      inset-inline-start: 0.8rem;
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.34rem 0.65rem;
      border: 1px solid rgb(255 255 255 / 0.72);
      border-radius: 999px;
      background: rgb(255 252 248 / 0.96);
      color: #276444;
      box-shadow: 0 2px 8px rgb(36 27 36 / 0.12);
      font-size: 0.72rem;
      font-weight: 750;
      line-height: 1;
      pointer-events: none;
    }
    .availability-badge.is-unavailable { color: #9b3434; }
    .availability-dot {
      inline-size: 0.48rem;
      block-size: 0.48rem;
      border-radius: 50%;
      background: #32865b;
    }
    .is-unavailable .availability-dot { background: #bd4b4b; }
    .favorite-button {
      position: absolute;
      inset-block-start: 0.7rem;
      inset-inline-end: 0.7rem;
      display: grid;
      place-items: center;
      inline-size: 2.4rem;
      block-size: 2.4rem;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: #fffcf8;
      color: var(--c-accent);
      box-shadow: 0 2px 8px rgb(36 27 36 / 0.12);
      cursor: pointer;
    }
    .favorite-button:hover:not(:disabled) { background: var(--c-accent-soft); transform: scale(1.06); }
    .favorite-button:disabled { opacity: 1; cursor: default; }
    .favorite-button svg {
      inline-size: 1.15rem;
      block-size: 1.15rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linejoin: round;
    }
    .favorite-button svg.is-saved { fill: currentColor; }
    .card-body {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 0.3rem;
      padding: 1.05rem 1.15rem 1.15rem;
    }
    .category {
      margin: 0;
      color: var(--c-muted);
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    h3 { margin: 0; font-family: var(--font); font-size: 1.02rem; font-weight: 700; line-height: 1.3; }
    h3 a { color: var(--c-text); text-decoration: none; }
    h3 a:hover { color: var(--c-accent); }
    .supplier { margin: 0; color: var(--c-muted); font-size: 0.8rem; }
    .star { color: var(--c-star); }
    .price-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 0.6rem;
      margin-block-start: auto;
      padding-block-start: 0.55rem;
    }
    .price-list { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.1rem 0.4rem; margin: 0; }
    .price-list strong { color: var(--c-heading); font-size: 1.12rem; font-weight: 800; }
    .price-list small { color: var(--c-muted); font-size: 0.78rem; }
    .compare-box {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      color: var(--c-muted);
      font-size: 0.78rem;
      cursor: pointer;
    }
    .compare-box input { inline-size: 1rem; block-size: 1rem; padding: 0; margin: 0; }
    button:disabled { opacity: 0.72; cursor: default; }
  `,
})
export class ProductCardComponent {
  readonly i18n = inject(I18nService);
  readonly product = input.required<Product>();
  readonly compared = input(false);
  readonly saved = input(false);
  readonly actions = input(true);
  readonly showAvailability = input(false);
  readonly availabilityDate = input('');
  readonly save = output<Product>();
  readonly compare = output<string>();
  photoFor(item: Product): string {
    return productPhotos(item.images)[0] ?? '';
  }

  isAvailable(item: Product): boolean {
    if (item.quantity.total <= item.quantity.sold) return false;

    const date = this.availabilityDate();
    if (!date) return true;

    return (
      date >= item.availability.from.slice(0, 10) &&
      date <= item.availability.to.slice(0, 10) &&
      !item.availability.blockedDates?.some((blocked) => blocked.slice(0, 10) === date)
    );
  }
}
