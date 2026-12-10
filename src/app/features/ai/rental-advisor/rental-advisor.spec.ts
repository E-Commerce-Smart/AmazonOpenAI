// OWNER: Wadea (wadea) — tests of the AI Rental Advisor: the maths, the prompt and the page.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AiError, AiGateway } from '@core/ai';
import { addDays, quoteRental } from '@core/rental-engine';
import type { Product } from '@data/models/product.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import {
  BUY_TRIPS,
  RENT_TRIPS,
  TRANSPORT_RATE_PER_KM,
  breakEvenDays,
  canCompare,
  compare,
  fallbackRecommendation,
  transportCost,
} from './rental-advisor.logic';
import { parseAdvisorOutput, rentalAdvisorPrompt } from './rental-advisor.prompt';
import { RentalAdvisorPage } from './rental-advisor.page';

function makeProduct(changes: Record<string, unknown> = {}): Product {
  return {
    id: 'p1',
    name: 'Gold chair',
    offerType: 'both',
    status: 'published',
    salePrice: 50,
    rentPriceDaily: 4,
    currency: 'JOD',
    rentalTerms: { minDays: 1, maxDays: 30, depositAmount: 15, deliveryFee: 5, lateFeePerDay: 2, earlyReturnPolicy: 'no-refund', cancellationPolicy: '' },
    ...changes,
  } as unknown as Product;
}

describe('compare', () => {
  it('the rent total is the rental engine result plus transport', () => {
    const result = compare(makeProduct(), { days: 3, quantity: 2, distanceKm: 10 });
    const engine = quoteRental({ quantity: 2, unitPriceDaily: 4, startDate: '2026-12-01', endDate: addDays('2026-12-01', 3), deliveryFee: 5, depositAmount: 15 });
    expect(result?.rentRent).toBe(engine.rentCost); // 2 x 4 x 3 = 24
    expect(result?.rentDelivery).toBe(5);
    expect(result?.rentTransport).toBe(10 * TRANSPORT_RATE_PER_KM * RENT_TRIPS);
    expect(result?.rentTotal).toBe(24 + 5 + 5);
    expect(result?.rentDeposit).toBe(15);
  });

  it('the buy total is the price times the quantity plus one trip', () => {
    const result = compare(makeProduct(), { days: 3, quantity: 2, distanceKm: 10 });
    expect(result?.buyPrice).toBe(100);
    expect(result?.buyTransport).toBe(10 * TRANSPORT_RATE_PER_KM * BUY_TRIPS);
    expect(result?.buyTotal).toBe(102.5);
  });

  it('says renting is cheaper for a short rental and buying for a long one', () => {
    expect(compare(makeProduct(), { days: 3, quantity: 2, distanceKm: 10 })?.cheaper).toBe('rent');
    expect(compare(makeProduct(), { days: 30, quantity: 2, distanceKm: 10 })?.cheaper).toBe('buy');
  });

  it('finds the break-even day for a sample product', () => {
    // 1 chair: buy 50 + 2.5 transport = 52.5. Rent fixed = delivery 5 + transport 5 = 10, then 4 per day.
    // Rent cost on day n = 10 + 4n. Day 10 = 50 (cheaper), day 11 = 54 (not cheaper any more).
    const result = compare(makeProduct(), { days: 3, quantity: 1, distanceKm: 10 });
    expect(result?.breakEvenDays).toBe(11);
    expect(compare(makeProduct(), { days: 10, quantity: 1, distanceKm: 10 })?.cheaper).toBe('rent');
    expect(compare(makeProduct(), { days: 11, quantity: 1, distanceKm: 10 })?.cheaper).toBe('buy');
  });

  it('breakEvenDays is at least 1 and 0 when there is no daily price', () => {
    expect(breakEvenDays({ buyTotal: 5, rentFixedCosts: 20, rentPerDay: 4 })).toBe(1);
    expect(breakEvenDays({ buyTotal: 50, rentFixedCosts: 0, rentPerDay: 0 })).toBe(0);
  });

  it('warns about days outside the rental rules of the product', () => {
    expect(compare(makeProduct(), { days: 31, quantity: 1, distanceKm: 0 })?.daysProblem).toBe('The maximum rental is 30 day(s).');
    expect(compare(makeProduct(), { days: 5, quantity: 1, distanceKm: 0 })?.daysProblem).toBeNull();
  });

  it('has no comparison for a product that is only for sale or only for rent', () => {
    expect(canCompare(makeProduct({ offerType: 'sale' }))).toBe(false);
    expect(compare(makeProduct({ offerType: 'rent' }), { days: 3, quantity: 1, distanceKm: 0 })).toBeNull();
  });

  it('costs nothing to transport over 0 km', () => {
    expect(transportCost(0, 2)).toBe(0);
  });

  it('writes a sentence by code when the AI is not used', () => {
    const rentCheaper = compare(makeProduct(), { days: 3, quantity: 1, distanceKm: 10 });
    expect(rentCheaper && fallbackRecommendation(rentCheaper, 3)).toContain('renting is cheaper');
    const buyCheaper = compare(makeProduct(), { days: 20, quantity: 1, distanceKm: 10 });
    expect(buyCheaper && fallbackRecommendation(buyCheaper, 20)).toContain('buying is cheaper');
  });
});

describe('rentalAdvisorPrompt', () => {
  const comparison = compare(makeProduct(), { days: 3, quantity: 2, distanceKm: 10 });

  it('gives the model the finished numbers and tells it not to calculate', () => {
    const text = rentalAdvisorPrompt.buildPrompt({ productName: 'Gold chair', days: 3, quantity: 2, distanceKm: 10, comparison: comparison! });
    expect(text).toContain('Renting costs 34');
    expect(text).toContain('Buying costs 102.5');
    expect(rentalAdvisorPrompt.system).toContain('Do not calculate');
  });

  it('accepts a good answer and rejects a bad one', () => {
    expect(parseAdvisorOutput({ recommendation: '  Rent it.  ' })).toEqual({ recommendation: 'Rent it.' });
    expect(parseAdvisorOutput({ recommendation: 'x'.repeat(500) }).recommendation).toHaveLength(300);
    expect(() => parseAdvisorOutput({})).toThrow('recommendation is missing');
    expect(() => parseAdvisorOutput(null)).toThrow();
  });
});

async function createPage(options: { products?: Product[]; query?: Record<string, string>; aiError?: Error; listError?: boolean } = {}) {
  const runJson = vi.fn().mockImplementation(() =>
    options.aiError ? Promise.reject(options.aiError) : Promise.resolve({ data: { recommendation: 'Rent it for this short event.' }, suggestedItems: [] }),
  );
  const query = options.query ?? {};
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (name: string) => query[name] ?? null } } } },
      { provide: AiGateway, useValue: { runJson } },
      { provide: ProductsRepository, useValue: { list: () => (options.listError ? throwError(() => new Error('offline')) : of(options.products ?? [makeProduct(), makeProduct({ id: 'p2', name: 'Sale only', offerType: 'sale' })])) } },
    ],
  });
  const fixture = TestBed.createComponent(RentalAdvisorPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, runJson, element: fixture.nativeElement as HTMLElement, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('RentalAdvisorPage', () => {
  it('lists only products that can be rented and bought', async () => {
    const { page } = await createPage();
    expect(page.products().map((product) => product.id)).toEqual(['p1']);
  });

  it('shows no numbers before a product is chosen', async () => {
    const { text } = await createPage();
    expect(text()).not.toContain('Break-even');
  });

  it('shows both columns, the break-even day and the sentence written by code', async () => {
    const { fixture, page, text } = await createPage({ query: { product: 'p1', days: '3', quantity: '2' } });
    fixture.detectChanges();
    expect(page.comparison()?.rentTotal).toBe(page.comparison()?.rentRent! + 5 + 5);
    expect(text()).toContain('Break-even');
    expect(text()).toContain('renting is cheaper');
  });

  it('shows no numbers for wrong input', async () => {
    const { page } = await createPage({ query: { product: 'p1' } });
    page.form.controls.days.setValue(0);
    expect(page.comparison()).toBeNull();
    page.form.patchValue({ days: 3, quantity: 0 });
    expect(page.comparison()).toBeNull();
    page.form.patchValue({ quantity: 1, distanceKm: -5 });
    expect(page.comparison()).toBeNull();
  });

  it('uses the sentence of the AI after asking, and forgets it when the form changes', async () => {
    const { page, runJson } = await createPage({ query: { product: 'p1' } });
    await page.askAi();
    expect(runJson).toHaveBeenCalledTimes(1);
    expect(page.recommendation()).toBe('Rent it for this short event.');
    page.form.controls.days.setValue(20);
    expect(page.recommendation()).toContain('buying is cheaper');
  });

  it('keeps the numbers and shows a message when the AI fails', async () => {
    const { page } = await createPage({ query: { product: 'p1' }, aiError: new AiError('timeout') });
    await page.askAi();
    expect(page.aiError()).toBe(new AiError('timeout').message);
    expect(page.comparison()).not.toBeNull();
    expect(page.recommendation()).toContain('renting is cheaper');
  });

  it('links to rent and buy the chosen product', async () => {
    const { fixture, element } = await createPage({ query: { product: 'p1' } });
    fixture.detectChanges();
    expect(element.querySelector('a[href^="/rentals/details/p1"]')).not.toBeNull();
    expect(element.querySelector('a[href="/products/p1"]')).not.toBeNull();
  });

  it('sends the days and the quantity with the rent link', async () => {
    const { fixture, page, element } = await createPage({ query: { product: 'p1' } });
    page.form.patchValue({ days: 4, quantity: 3 });
    fixture.detectChanges();
    expect(element.querySelector('a[href="/rentals/details/p1?days=4&quantity=3"]')).not.toBeNull();
  });

  it('does not offer to rent when the days are outside the product rules', async () => {
    const { fixture, page, element } = await createPage({ query: { product: 'p1' } });
    page.form.controls.days.setValue(60);
    fixture.detectChanges();
    expect(element.querySelector('a[href^="/rentals/details/p1"]')).toBeNull();
    expect(element.textContent).toContain('The maximum rental is 30 day(s).');
  });

  it('shows the empty state and the error state', async () => {
    const empty = await createPage({ products: [makeProduct({ offerType: 'sale' })] });
    expect(empty.text()).toContain('Nothing to compare yet');
    TestBed.resetTestingModule();
    const failed = await createPage({ listError: true });
    expect(failed.page.loadError()).toBe('We could not load the products. Please try again.');
  });
});
