import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Product } from '@data/models/product.model';
import { I18nService } from '@core/i18n/i18n.service';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink],
  template: `@let item = product();
    <article>
      @if (item.images[0]; as photo) {
        <img [src]="photo" [alt]="item.name" loading="lazy" />
      }
      <div class="row">
        <span>{{ item.offerType === 'both' ? 'Buy or rent' : item.offerType }}</span><small
          >★ {{ item.rating.average }}/5</small
        >
      </div>
      <h3>
        <a [routerLink]="['/products', item.id]">{{ item.name }}</a>
      </h3>
      <small>{{ item.company.name }} · {{ item.location.city }}</small>
      @if (item.salePrice != null) {
        <strong>{{ i18n.formatMoney(item.salePrice, item.currency) }}</strong>
      }
      @if (item.rentPriceDaily != null) {
        <small>{{ i18n.formatMoney(item.rentPriceDaily, item.currency) }} / day</small>
      }
      <small>{{
        item.quantity.total - item.quantity.sold > 0 ? 'In stock' : 'Out of stock'
      }}</small>
      @if (actions()) {
        <div class="row">
          <button type="button" [disabled]="saved()" (click)="save.emit(item)">
            {{ saved() ? 'Saved' : 'Save' }}</button><button
            type="button"
            [attr.aria-pressed]="compared()"
            (click)="compare.emit(item.id)"
          >
            {{ compared() ? 'Remove from comparison' : 'Compare' }}
          </button>
        </div>
      }
    </article>`,
  styles: `
    :host {
      display: block;
    }
    article {
      border: 1px solid var(--card-line, #cfe0d9);
      border-radius: 1rem;
      padding: 1rem;
      display: grid;
      gap: 0.55rem;
      height: 100%;
      color: var(--card-text, #19272a);
      box-sizing: border-box;
      background: var(--card-surface, white);
    }
    h3 {
      margin: 0;
    }
    img {
      width: 100%;
      aspect-ratio: 16/10;
      object-fit: cover;
      border-radius: 0.7rem;
    }
    a {
      color: var(--card-link, #145c51);
    }
    button:disabled {
      opacity: 0.72;
      cursor: default;
    }
    .row {
      display: flex;
      gap: 0.55rem;
      align-items: center;
      flex-wrap: wrap;
    }
    button {
      border: 1px solid #145c51;
      border-radius: 0.5rem;
      padding: 0.38rem 0.6rem;
      background: var(--card-surface, white);
      color: var(--card-link, #145c51);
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
}
