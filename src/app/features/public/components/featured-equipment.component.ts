import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '@core/i18n/i18n.service';
import { Product } from '@data/models/product.model';
import { DataStateComponent } from '@shared/ui';

const illustratedProducts = new Set([
  'demo-product-1', 'demo-product-2', 'demo-product-8', 'demo-product-9',
  'demo-product-12', 'demo-product-16', 'demo-product-21', 'demo-product-23',
]);

const offerLabels: Record<Product['offerType'], string> = {
  both: 'Buy or rent',
  rent: 'Rental',
  sale: 'For sale',
};

@Component({
  selector: 'app-featured-equipment',
  imports: [RouterLink, DataStateComponent],
  styleUrl: './featured-equipment.component.scss',
  template: `
    <section class="featured" aria-labelledby="equipment-title">
      <svg class="ribbon" viewBox="0 0 1400 110" preserveAspectRatio="none" aria-hidden="true">
        <path class="ribbon-light" d="M0 13C155 20 164 104 330 94C510 82 525 61 711 83C938 111 1208 111 1400 53V110H0Z"/>
        <path class="ribbon-dark" d="M0 47C146 66 181 110 339 110H0ZM1090 110C1222 103 1327 90 1400 74V110Z"/>
        <path class="ribbon-edge" d="M0 47C146 66 181 110 339 110M1090 110C1222 103 1327 90 1400 74"/>
      </svg>
      <header class="section-heading">
        <div>
          <p class="eyebrow">Handpicked for your event</p>
          <h2 id="equipment-title">Featured equipment</h2>
        </div>
        <a class="catalog-link" routerLink="/products">View catalog <span aria-hidden="true">↗</span></a>
      </header>

      <app-data-state [loading]="loading()" [error]="error()" [empty]="!cards().length"
        emptyTitle="No equipment to feature yet" (retry)="retry.emit()">
        <div class="equipment-grid">
          @for (card of cards(); track card.product.id) {
            @let product = card.product;
            <article class="equipment-card">
              <div class="product-media">
                @if (card.illustration) {
                  <div class="illustration" [attr.data-product]="product.id" aria-hidden="true"></div>
                  <small class="photo-caption">Illustrative photo</small>
                } @else {
                  <span class="photo-fallback">Product photo unavailable</span>
                  @if (card.photo) {
                    <img #productPhoto [src]="card.photo" alt="" loading="lazy" decoding="async"
                      (error)="productPhoto.hidden = true" />
                  }
                }
                <span class="offer-badge">{{ offerLabels[product.offerType] }}</span>
              </div>

              <div class="details">
                <h3>{{ product.name }}</h3>
                <div class="metadata">
                  <p class="rating">
                    <span class="star" aria-hidden="true">★</span>
                    @if (product.rating.count > 0) {
                      <strong [attr.aria-label]="product.rating.average + ' out of 5'">{{ product.rating.average }}</strong>
                      <span>({{ product.rating.count }} {{ product.rating.count === 1 ? 'review' : 'reviews' }})</span>
                    } @else {
                      <span>No reviews yet</span>
                    }
                  </p>
                  <p class="supplier">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 0 1 14 0Z"/>
                      <circle cx="12" cy="9" r="2.4"/>
                    </svg>
                    {{ product.company.name }}
                  </p>
                </div>
                <p class="prices">
                  @if (product.salePrice != null) {
                    <strong>{{ i18n.formatMoney(product.salePrice, product.currency) }}</strong>
                  }
                  @if (product.rentPriceDaily != null) {
                    @if (product.salePrice != null) {
                      <span class="daily-price">{{ i18n.formatMoney(product.rentPriceDaily, product.currency) }} / day</span>
                    } @else {
                      <span><strong>{{ i18n.formatMoney(product.rentPriceDaily, product.currency) }}</strong> / day</span>
                    }
                  }
                </p>
                <a class="product-link" [routerLink]="['/products', product.id]"
                  [attr.aria-label]="'View product: ' + product.name">
                  View product <span aria-hidden="true">↗</span>
                </a>
              </div>
            </article>
          }
        </div>
      </app-data-state>
    </section>
  `,
})
export class FeaturedEquipmentComponent {
  readonly i18n = inject(I18nService);
  readonly products = input.required<readonly Product[]>();
  readonly loading = input(false);
  readonly error = input('');
  readonly retry = output<void>();
  readonly offerLabels = offerLabels;

  readonly cards = computed(() => this.products().map((product) => {
    const photo = product.images.find((image) => image.trim() && !/picsum\.photos\/|\/seed\//i.test(image));
    return { product, photo, illustration: !photo && illustratedProducts.has(product.id) };
  }));
}
