// Tests of AI #4 Smart Offer Comparison.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { Product } from '@data/models/product.model';
import { CartsRepository } from '@data/repositories/carts.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { addOneToCartItems, buildOfferFacts, canAddToCart, canCompare, searchProducts, toggleSelection, validBestId } from './offer-comparison.logic';
import { OfferComparisonPage } from './offer-comparison.page';
import { offerComparisonPrompt } from './offer-comparison.prompt';

function makeProduct(changes: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    createdAt: '',
    updatedAt: '',
    companyId: 'c1',
    company: { name: 'Gold Events', logoUrl: '' },
    categoryId: 'cat1',
    name: 'Gold chair',
    description: '',
    images: ['chair.png'],
    condition: 'good',
    specifications: [],
    offerType: 'sale',
    salePrice: 40,
    currency: 'JOD',
    quantity: { total: 10, sold: 4 },
    availability: { from: '2026-01-01', to: '2026-12-31' },
    location: { city: 'Amman' },
    tags: ['chair'],
    rating: { average: 4.5, count: 8 },
    status: 'published',
    ...changes,
  } as Product;
}

const RENT_PRODUCT = makeProduct({
  id: 'p2',
  name: 'Sound system',
  offerType: 'rent',
  salePrice: undefined,
  rentPriceDaily: 25,
  rentalTerms: { minDays: 1, maxDays: 7, depositAmount: 50, deliveryFee: 0, lateFeePerDay: 5, earlyReturnPolicy: 'prorated', cancellationPolicy: 'Free cancel 2 days before' },
});

async function createPage(options: { products?: Product[]; aiResult?: () => Promise<unknown>; loggedIn?: boolean; query?: string } = {}) {
  const runJson = vi.fn().mockImplementation(options.aiResult ?? (() => Promise.resolve({ data: { bestId: 'p1', reasons: ['Cheapest'], warnings: [] }, suggestedItems: [] })));
  const cartUpdate = vi.fn().mockReturnValue(of({}));
  const cartCreate = vi.fn().mockReturnValue(of({}));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => options.query ?? null } } } },
      { provide: AiGateway, useValue: { runJson } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => (options.loggedIn === false ? null : { id: 'u1' }) } },
      { provide: ProductsRepository, useValue: { list: () => of(options.products ?? [makeProduct(), RENT_PRODUCT]) } },
      { provide: CartsRepository, useValue: { list: () => of([]), create: cartCreate, update: cartUpdate } },
    ],
  });
  const fixture = TestBed.createComponent(OfferComparisonPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, runJson, cartCreate, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('offer-comparison logic', () => {
  it('builds the facts from the product, not from the AI', () => {
    const facts = buildOfferFacts(makeProduct());
    expect(facts.priceText).toBe('Buy 40 JOD');
    expect(facts.stockLeft).toBe(6);
    expect(facts.ratingText).toBe('4.5 (8 reviews)');
    expect(buildOfferFacts(RENT_PRODUCT).deliveryText).toBe('Free');
    expect(buildOfferFacts(RENT_PRODUCT).priceText).toBe('Rent 25 JOD/day');
  });

  it('keeps the selection between 2 and 5 offers', () => {
    expect(canCompare(['a'])).toBe(false);
    expect(canCompare(['a', 'b'])).toBe(true);
    const five = ['a', 'b', 'c', 'd', 'e'];
    expect(toggleSelection(five, 'f')).toEqual(five);
    expect(toggleSelection(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('accepts only a best offer that the customer selected', () => {
    expect(validBestId('p1', ['p1', 'p2'])).toBe('p1');
    expect(validBestId('invented', ['p1', 'p2'])).toBeNull();
    expect(validBestId(null, ['p1'])).toBeNull();
  });

  it('searches by name, company and tag', () => {
    expect(searchProducts([makeProduct(), RENT_PRODUCT], 'sound').map((product) => product.id)).toEqual(['p2']);
    expect(searchProducts([makeProduct(), RENT_PRODUCT], 'gold amman')).toHaveLength(2);
  });

  it('adds only sale offers with stock to the cart, one piece, never over the stock', () => {
    expect(canAddToCart(makeProduct())).toBe(true);
    expect(canAddToCart(RENT_PRODUCT)).toBe(false);
    expect(canAddToCart(makeProduct({ quantity: { total: 2, sold: 2 } }))).toBe(false);
    const once = addOneToCartItems([], makeProduct({ quantity: { total: 2, sold: 0 } }));
    const twice = addOneToCartItems(once, makeProduct({ quantity: { total: 2, sold: 0 } }));
    const third = addOneToCartItems(twice, makeProduct({ quantity: { total: 2, sold: 0 } }));
    expect(third[0].quantity).toBe(2);
  });
});

describe('offerComparisonPrompt', () => {
  it('reads a good answer', () => {
    expect(offerComparisonPrompt.parse({ bestId: ' p1 ', reasons: ['Cheap', 5, ''], warnings: ['Late'] })).toEqual({ bestId: 'p1', reasons: ['Cheap'], warnings: ['Late'] });
  });

  it('rejects a bad answer', () => {
    expect(() => offerComparisonPrompt.parse({ bestId: 'p1' })).toThrow();
    expect(() => offerComparisonPrompt.parse('text')).toThrow();
  });

  it('has a demo answer that names a real offer', () => {
    const offers = [buildOfferFacts(makeProduct()), buildOfferFacts(RENT_PRODUCT)];
    expect(offers.map((offer) => offer.id)).toContain(offerComparisonPrompt.mockAnswer?.({ offers })?.bestId);
  });
});

describe('OfferComparisonPage', () => {
  it('needs two offers before it compares', async () => {
    const { page, runJson } = await createPage();
    page.toggle('p1');
    await page.compare();
    expect(runJson).not.toHaveBeenCalled();
    page.toggle('p2');
    await page.compare();
    expect(runJson).toHaveBeenCalledTimes(1);
  });

  it('highlights the best offer and shows the reasons', async () => {
    const { page, fixture, text } = await createPage();
    page.toggle('p1');
    page.toggle('p2');
    await page.compare();
    fixture.detectChanges();
    expect(page.bestId()).toBe('p1');
    expect(text()).toContain('Best pick');
    expect(text()).toContain('Cheapest');
    expect(text()).toContain('check before you rely on it');
  });

  it('drops a best offer that is not in the selection', async () => {
    const { page, fixture, text } = await createPage({ aiResult: () => Promise.resolve({ data: { bestId: 'invented', reasons: ['x'], warnings: [] }, suggestedItems: [] }) });
    page.toggle('p1');
    page.toggle('p2');
    await page.compare();
    fixture.detectChanges();
    expect(page.bestId()).toBeNull();
    expect(text()).toContain('did not name one of your offers');
  });

  it('shows the AI error message', async () => {
    const { page, fixture, text } = await createPage({ aiResult: () => Promise.reject(new Error('boom')) });
    page.toggle('p1');
    page.toggle('p2');
    await page.compare();
    fixture.detectChanges();
    expect(text()).toContain('Could not compare the offers.');
  });

  it('starts with the product of the ?product= query parameter', async () => {
    const { page } = await createPage({ query: 'p2' });
    expect(page.selectedIds()).toEqual(['p2']);
  });

  it('asks a visitor to log in before the cart', async () => {
    const { page, cartCreate } = await createPage({ loggedIn: false });
    page.askToAdd('p1');
    await page.confirmAdd();
    expect(cartCreate).not.toHaveBeenCalled();
    expect(page.noticeError()).toContain('log in');
  });

  it('adds a product to a new cart after the confirmation', async () => {
    const { page, cartCreate } = await createPage();
    page.askToAdd('p1');
    expect(cartCreate).not.toHaveBeenCalled();
    await page.confirmAdd();
    expect(cartCreate).toHaveBeenCalledTimes(1);
    expect(page.notice()).toContain('added to your cart');
  });

  it('shows the error state when the catalog cannot be loaded', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
        { provide: AiGateway, useValue: { runJson: vi.fn() } },
        { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => null } },
        { provide: ProductsRepository, useValue: { list: () => throwError(() => new Error('offline')) } },
        { provide: CartsRepository, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(OfferComparisonPage);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('We could not load the catalog.');
  });
});
