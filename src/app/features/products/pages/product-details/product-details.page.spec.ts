import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { I18nService } from '@core/i18n/i18n.service';
import type { Product } from '@data/models/product.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { CommentsRepository } from '@data/repositories/comments.repository';
import { ReactionsRepository } from '@data/repositories/reactions.repository';
import { ProductCartService } from '../../services/product-cart.service';
import { ProductDetailsPage } from './product-details.page';

const sampleProduct = {
  id: 'p1',
  companyId: 'c1',
  company: { name: 'Amman Rentals', logoUrl: '' },
  categoryId: 'chairs',
  name: 'Gold chair',
  description: 'Checked and ready for events.',
  images: ['https://picsum.photos/seed/chair/800/600'],
  condition: 'new',
  specifications: [],
  offerType: 'both',
  salePrice: 18,
  rentPriceDaily: 2,
  rentPriceWeekly: 11,
  currency: 'JOD',
  quantity: { total: 10, sold: 2 },
  rentalTerms: { minDays: 1, maxDays: 14, depositAmount: 4, deliveryFee: 10, lateFeePerDay: 3, earlyReturnPolicy: 'no-refund', cancellationPolicy: 'Free cancellation.' },
  availability: { from: '2026-12-01', to: '2027-12-31', blockedDates: [] },
  location: { city: 'Amman' },
  tags: ['chair'],
  rating: { average: 4.8, count: 99 },
  status: 'published',
} as unknown as Product;

const visibleReviews = [
  { id: 'r1', targetId: 'p1', targetType: 'product', status: 'visible', rating: 5, body: 'Good chair', user: { displayName: 'Lina' } },
  { id: 'r2', targetId: 'p1', targetType: 'product', status: 'visible', rating: 3, body: 'Nice chair', user: { displayName: 'Omar' } },
];

async function createPage(options: { loading?: boolean; loadError?: boolean; notFound?: boolean } = {}) {
  const pendingProduct = new Subject<Product>();
  const products = {
    get: vi.fn(() => {
      if (options.loading) return pendingProduct.asObservable();
      if (options.loadError) return throwError(() => new Error('offline'));
      if (options.notFound) return throwError(() => ({ status: 404 }));
      return of(sampleProduct);
    }),
    list: vi.fn(() => of([sampleProduct])),
  };
  await TestBed.configureTestingModule({
    imports: [ProductDetailsPage],
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'p1' }) }, paramMap: of(convertToParamMap({ id: 'p1' })) } },
      { provide: AuthService, useValue: { profile: () => null } },
      { provide: I18nService, useValue: { formatMoney: (amount: number) => `JOD ${amount.toFixed(3)}` } },
      { provide: ProductsRepository, useValue: products },
      { provide: ReviewsRepository, useValue: { list: () => of(visibleReviews) } },
      { provide: RentalsRepository, useValue: { list: () => of([]) } },
      { provide: CommentsRepository, useValue: { list: () => of([]) } },
      { provide: ReactionsRepository, useValue: { list: () => of([]) } },
      { provide: ProductCartService, useValue: { add: vi.fn() } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(ProductDetailsPage);
  fixture.detectChanges();
  if (!options.loading) {
    await fixture.whenStable();
    await fixture.componentInstance.load();
  }
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, products, pendingProduct, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('ProductDetailsPage', () => {
  it('renders the loaded product, review-based rating and honest photo placeholder', async () => {
    const { page, text } = await createPage();
    expect(page.stock()).toBe(8);
    expect(page.displayedRating()).toEqual({ average: 4, count: 2 });
    expect(text()).toContain('Gold chair');
    expect(text()).toContain('Product photo needed');
    expect(text()).toContain('2 reviews');
  });

  it('shows a loading state while the product request is pending', async () => {
    const { page, pendingProduct, fixture } = await createPage({ loading: true });
    expect(page.loading()).toBe(true);
    pendingProduct.next(sampleProduct);
    pendingProduct.complete();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(page.product()?.id).toBe('p1');
    expect(page.loading()).toBe(false);
  });

  it('shows the empty state when the product does not exist', async () => {
    const { page, text } = await createPage({ notFound: true });
    expect(page.product()).toBeNull();
    expect(page.loading()).toBe(false);
    expect(text()).toContain('Product not found');
  });

  it('shows a retryable error when the product cannot be loaded', async () => {
    const { page, text } = await createPage({ loadError: true });
    expect(page.error()).toContain('Unable to load this product');
    expect(text()).toContain('Unable to load this product');
  });

  it('directs signed-out users to log in before starting a rental', async () => {
    const { page, fixture, text } = await createPage();
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const afterThreeDays = new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10);
    page.start.set(tomorrow);
    page.end.set(afterThreeDays);
    page.rentalsReady.set(true);
    fixture.detectChanges();
    expect(page.dateQuote()?.days).toBe(3);
    expect(page.dateQuote()?.totalDue).toBe(20); // 2 JOD x 3 days + 10 delivery + 4 refundable deposit
    expect(text()).toContain('Log in to rent');
  });
});
