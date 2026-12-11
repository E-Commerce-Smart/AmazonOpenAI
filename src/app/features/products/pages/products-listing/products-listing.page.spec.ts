import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { FavoritesRepository } from '@data/repositories/favorites.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { I18nService } from '@core/i18n/i18n.service';
import { GuestWishlistService } from '../../services/guest-wishlist.service';
import { ComparisonService } from '../../services/comparison.service';
import { ProductsListingPage } from './products-listing.page';

function renderProductsPage() {
  const emptyRepository = { list: () => of([]) };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ProductsRepository, useValue: emptyRepository },
      { provide: CategoriesRepository, useValue: emptyRepository },
      { provide: FavoritesRepository, useValue: emptyRepository },
      { provide: AuthService, useValue: { profile: () => null, whenReady: async () => undefined } },
      { provide: GuestWishlistService, useValue: { productIds: () => [], save: () => undefined } },
      { provide: ComparisonService, useValue: { ids: () => [], toggle: () => false } },
      {
        provide: I18nService,
        useValue: {
          currency: () => 'JOD',
          convert: (amount: number) => amount,
        },
      },
    ],
  });

  const fixture = TestBed.createComponent(ProductsListingPage);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('ProductsListingPage toolbar', () => {
  it('removes the marketplace hero and keeps the catalog controls', () => {
    const page = renderProductsPage();

    expect(page.querySelector('.catalog-hero')).toBeNull();
    expect(page.querySelector('.modes')).not.toBeNull();
    expect(page.querySelector('.catalog-filters')).not.toBeNull();
  });

  it('separates the offer selector from the catalog shortcuts', () => {
    const page = renderProductsPage();
    const toolbar = page.querySelector('header');

    expect(toolbar?.querySelector('[aria-label="Equipment offer type"]')).not.toBeNull();
    expect(page.querySelector('.ai-banner')).not.toBeNull();
  });

  it('groups the AI equipment links inside a labelled support panel', () => {
    const page = renderProductsPage();
    const panel = page.querySelector('.ai-banner');

    expect(panel?.getAttribute('aria-labelledby')).toBe('equipment-tools-title');
    expect(panel?.textContent).toContain('Not sure what you need?');
    expect(panel?.querySelectorAll('.ai-tool-links app-ai-slot')).toHaveLength(3);
  });
});
