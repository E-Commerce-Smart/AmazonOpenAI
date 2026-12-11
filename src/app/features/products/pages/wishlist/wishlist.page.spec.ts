import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { FavoritesRepository } from '@data/repositories/favorites.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { I18nService } from '@core/i18n/i18n.service';
import { ProductCartService } from '../../services/product-cart.service';
import { GuestWishlistService } from '../../services/guest-wishlist.service';
import { WishlistPage } from './wishlist.page';

async function renderWishlist() {
  const emptyRepository = { list: () => of([]), delete: () => of(undefined) };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: FavoritesRepository, useValue: emptyRepository },
      { provide: ProductsRepository, useValue: emptyRepository },
      { provide: ServicesRepository, useValue: emptyRepository },
      { provide: VenuesRepository, useValue: emptyRepository },
      { provide: CateringRepository, useValue: emptyRepository },
      { provide: CompaniesRepository, useValue: emptyRepository },
      { provide: ProductCartService, useValue: { add: async () => undefined } },
      {
        provide: AuthService,
        useValue: { profile: () => null, whenReady: async () => undefined },
      },
      {
        provide: GuestWishlistService,
        useValue: { productIds: () => [], save: () => undefined, remove: () => undefined },
      },
      { provide: I18nService, useValue: { formatMoney: (amount: number) => amount.toString() } },
    ],
  });

  const fixture = TestBed.createComponent(WishlistPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('WishlistPage layout', () => {
  it('shows the category filters without a decorative photo banner', async () => {
    const page = await renderWishlist();

    expect(page.querySelector('.favorites-hero')).toBeNull();
    expect(page.querySelector('.favorites-header img')).toBeNull();
    expect(page.querySelector('.favorites-tabs')).not.toBeNull();
    expect(page.querySelector('[aria-label="Sort favorites"]')).not.toBeNull();
  });

  it('shows an empty state instead of unrelated catalog products', async () => {
    const page = await renderWishlist();

    expect(page.querySelector('.favorite-card')).toBeNull();
    expect(page.textContent).toContain('Nothing saved here yet');
  });
});
