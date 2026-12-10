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
      @if (photoFor(item); as photo) {
        <a class="product-photo" [routerLink]="['/products', item.id]" [attr.aria-label]="'View ' + item.name">
          <img [src]="photo" [alt]="item.name" loading="lazy" />
          <span class="offer-badge">{{ item.offerType === 'both' ? 'Buy or rent' : item.offerType === 'rent' ? 'For rent' : 'For sale' }}</span>
        </a>
      } @else {
        <a class="photo-placeholder" [routerLink]="['/products', item.id]" [attr.aria-label]="'View ' + item.name">
          <span aria-hidden="true">✳</span>
          <strong>Product photo needed</strong>
        </a>
      }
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
            <button type="button" [disabled]="saved()" (click)="save.emit(item)">{{ saved() ? 'Saved' : 'Save' }}</button>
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
      border: 1px solid var(--card-line, var(--line, #e3d8d0));
      border-radius: 1.1rem;
      color: var(--card-text, var(--ink, #19272a));
      box-sizing: border-box;
      background: var(--card-surface, var(--surface, white));
      box-shadow: 0 .6rem 1.5rem #261b2310;
      transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
    }
    article:hover {
      transform: translateY(-3px);
      border-color: color-mix(in srgb, var(--card-link, #80566d) 35%, var(--card-line, #e3d8d0));
      box-shadow: 0 1rem 2rem #261b231b;
    }
    .product-photo {
      position: relative;
      display: block;
      overflow: hidden;
      aspect-ratio: 1.55;
      background: var(--card-surface, white);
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
    }
    .photo-placeholder {
      width: 100%;
      aspect-ratio: 1.55;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: .45rem;
      border: 1px dashed var(--card-line, var(--line, #cfe0d9));
      background: var(--card-surface, var(--surface, white));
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
    h3 { margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 1.2rem; line-height: 1.2; }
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
      justify-content: space-between;
      gap: .5rem;
      margin-block-start: auto;
      padding: .68rem .8rem;
      border-radius: .55rem;
      color: white;
      background: linear-gradient(135deg, #6b173f, #87234e);
      font-weight: 800;
      text-decoration: none;
    }
    button:disabled {
      opacity: 0.72;
      cursor: default;
    }
    button {
      border: 1px solid var(--card-line, #e3d8d0);
      border-radius: .5rem;
      padding: .38rem .6rem;
      background: var(--card-surface, white);
      color: var(--card-link, var(--accent, #80566d));
      cursor: pointer;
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
