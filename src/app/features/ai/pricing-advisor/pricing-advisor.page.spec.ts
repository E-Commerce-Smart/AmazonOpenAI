// Tests of the AI Dynamic Pricing Advisor page.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { Product } from '@data/models/product.model';
import type { ProductStats } from './pricing-advisor.logic';
import { PricingAdvisorPage } from './pricing-advisor.page';
import { PricingAdvisorService } from './pricing-advisor.service';

const product = {
  id: 'p1', companyId: 'c1', categoryId: 'chairs', name: 'Gold chair', description: 'Event chair', images: [], condition: 'new',
  specifications: [], currency: 'JOD', offerType: 'both', salePrice: 100, rentPriceDaily: 10,
  location: { city: 'Amman' }, tags: [], availability: { from: '2026-01-01', to: '2027-01-01' },
  rating: { average: 4.5, count: 2 }, quantity: { total: 5, sold: 0 },
} as unknown as Product;

const stats: ProductStats = {
  rentalsInPeriod: 3,
  unitDaysRented: 45,
  occupancyPercent: 10,
  unitsInStock: 5,
  soldUnits: 0,
  currentSalePrice: 100,
  currentRentPriceDaily: 10,
};

async function createPage(options: { products?: Product[]; aiError?: Error; aiAnswer?: object; query?: Record<string, string>; companyId?: string | null } = {}) {
  const runJson = vi.fn().mockImplementation(() =>
    options.aiError
      ? Promise.reject(options.aiError)
      : Promise.resolve({ data: options.aiAnswer ?? {
        suggestedSalePrice: 500, suggestedRentPriceDaily: 9, demandLevel: 'low', confidence: 'medium',
        demandAssessment: 'Recent activity is low.', reason: 'Slow demand', factors: ['3 rentals in 90 days', '10% occupancy'],
        expectedEffect: 'More bookings', nextStep: 'Review after one month.',
      }, suggestedItems: [] }),
  );
  const advisor = {
    loadProducts: vi.fn().mockResolvedValue(options.products ?? [product]),
    loadStats: vi.fn().mockResolvedValue(stats),
    applyPrice: vi.fn().mockImplementation((item: Product) => Promise.resolve({ ...item, salePrice: 130, rentPriceDaily: 9 })),
  };
  const query = options.query ?? {};
  await TestBed.configureTestingModule({
    imports: [PricingAdvisorPage],
    providers: [
      { provide: AiGateway, useValue: { runJson } },
      { provide: PricingAdvisorService, useValue: advisor },
      { provide: AuthService, useValue: { profile: () => ({ id: 'u1', companyId: options.companyId === undefined ? 'c1' : options.companyId }) } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (key: string) => query[key] ?? null } } } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(PricingAdvisorPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, runJson, advisor };
}

describe('PricingAdvisorPage', () => {
  it('shows an empty state when the company has no products', async () => {
    const { fixture } = await createPage({ products: [] });
    expect(fixture.nativeElement.textContent).toContain('No products yet');
  });

  it('loads nothing when the user has no company', async () => {
    const { page, advisor } = await createPage({ companyId: null });
    expect(advisor.loadProducts).not.toHaveBeenCalled();
    expect(page.products()).toEqual([]);
  });

  it('selects the product from ?product= and shows its statistics', async () => {
    const { fixture, page } = await createPage({ query: { product: 'p1' } });
    expect(page.selectedProduct()?.id).toBe('p1');
    expect(fixture.nativeElement.textContent).toContain('Occupancy');
  });

  it('limits the AI price to 30 % and shows the suggestion', async () => {
    const { fixture, page } = await createPage({ query: { product: 'p1' } });
    await page.askForSuggestion();
    fixture.detectChanges();
    expect(page.suggestion()).toMatchObject({ suggestedSalePrice: 130, suggestedRentPriceDaily: 9 });
    expect(page.analysis()).toMatchObject({ demandLevel: 'low', confidence: 'medium', factors: ['3 rentals in 90 days', '10% occupancy'] });
    expect(fixture.nativeElement.textContent).toContain('What the data says');
    expect(fixture.nativeElement.textContent).toContain('Review after one month.');
  });

  it('does not save anything before the company confirms', async () => {
    const { page, advisor } = await createPage({ query: { product: 'p1' } });
    await page.askForSuggestion();
    expect(advisor.applyPrice).not.toHaveBeenCalled();
    page.dismiss();
    expect(page.suggestion()).toBeNull();
    expect(advisor.applyPrice).not.toHaveBeenCalled();
  });

  it('saves the price after the confirmation', async () => {
    const { page, advisor } = await createPage({ query: { product: 'p1' } });
    await page.askForSuggestion();
    await page.applyPrice();
    expect(advisor.applyPrice).toHaveBeenCalledTimes(1);
    expect(page.selectedProduct()?.salePrice).toBe(130);
    expect(page.suggestion()).toBeNull();
    expect(page.savedMessage()).toBe('The new price is saved.');
  });

  it('shows a friendly message when the AI fails', async () => {
    const { page } = await createPage({ query: { product: 'p1' }, aiError: new AiError('timeout') });
    await page.askForSuggestion();
    expect(page.aiError()).toBe(new AiError('timeout').message);
    expect(page.suggestion()).toBeNull();
  });

  it('shows "no change" as a note, not as an error, when the AI keeps the price', async () => {
    const { fixture, page } = await createPage({ query: { product: 'p1' }, aiAnswer: { suggestedSalePrice: null, suggestedRentPriceDaily: null, reason: 'No history yet.', expectedEffect: 'None.' } });
    await page.askForSuggestion();
    fixture.detectChanges();
    expect(page.aiError()).toBe('');
    expect(page.noChangeNote()).toContain('No history yet.');
    expect(page.suggestion()).toBeNull();
    expect(page.analysis()).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Demand analysis');
    expect(fixture.nativeElement.textContent).toContain('No price change is recommended');
  });

  it('shows an error when the price cannot be saved', async () => {
    const { page, advisor } = await createPage({ query: { product: 'p1' } });
    advisor.applyPrice.mockRejectedValue(new Error('offline'));
    await page.askForSuggestion();
    await page.applyPrice();
    expect(page.saveError()).toContain('could not save');
    expect(page.suggestion()).not.toBeNull();
  });
});
