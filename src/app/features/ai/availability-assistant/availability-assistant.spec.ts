// OWNER: Wadea (wadea) — tests of the AI Availability Assistant: the engine-based logic, the prompt and the page.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { AiError, AiGateway } from '@core/ai';
import { addDays } from '@core/rental-engine';
import type { Product } from '@data/models/product.model';
import {
  analyse,
  fallbackMessage,
  nearbyDateOptions,
  rentalLinkQuery,
  similarOptions,
  splitOption,
  type AvailabilityRequest,
  type Candidate,
} from './availability-assistant.logic';
import { availabilityPrompt, parseAvailabilityOutput } from './availability-assistant.prompt';
import { AvailabilityAssistantPage } from './availability-assistant.page';
import { AvailabilityAssistantService } from './availability-assistant.service';

const today = new Date().toISOString().slice(0, 10);
const start = addDays(today, 10);
const end = addDays(today, 13); // 3 billed days

function makeProduct(id: string, changes: Record<string, unknown> = {}): Product {
  return {
    id,
    companyId: 'c1',
    company: { name: 'Party Rentals', logoUrl: '' },
    categoryId: 'chairs',
    name: `Chair ${id}`,
    offerType: 'rent',
    status: 'published',
    currency: 'JOD',
    quantity: { total: 10, sold: 0 },
    rentPriceDaily: 4,
    availability: { from: today, to: addDays(today, 200) },
    ...changes,
  } as unknown as Product;
}

/** A product with 10 units where `booked` units are rented for the requested dates. */
function candidate(id: string, booked = 0, changes: Record<string, unknown> = {}): Candidate {
  const rentals = booked > 0 ? [{ quantity: booked, startDate: start, endDate: end, status: 'approved' }] : [];
  return { product: makeProduct(id, changes), rentals };
}

const request: AvailabilityRequest = { startDate: start, endDate: end, quantity: 4, today };

describe('analyse', () => {
  it('says available when the engine says so, and calculates no alternatives', () => {
    const result = analyse(candidate('a', 2), [candidate('b')], request);
    expect(result.isAvailable).toBe(true);
    expect(result.check.availableUnits).toBe(8);
    expect(result.dateOptions).toEqual([]);
    expect(result.similarOptions).toEqual([]);
  });

  it('a fully booked product shows the nearest free dates computed by the engine', () => {
    const result = analyse(candidate('a', 10), [], request);
    expect(result.isAvailable).toBe(false);
    expect(result.check.problems).toContain('This item is not available on these dates.');
    // The booking covers exactly the requested dates, so the nearest free window starts on its return day (that day is free).
    expect(result.dateOptions[0]).toEqual({ startDate: end, endDate: addDays(end, 3), availableUnits: 10 });
    expect(result.dateOptions).toHaveLength(3);
  });

  it('never suggests dates the engine does not allow (in the past)', () => {
    const soon: AvailabilityRequest = { ...request, startDate: addDays(today, 1), endDate: addDays(today, 4) };
    const busy = { product: makeProduct('a'), rentals: [{ quantity: 10, startDate: soon.startDate, endDate: soon.endDate, status: 'approved' }] };
    const options = nearbyDateOptions(busy, soon);
    expect(options.every((option) => option.startDate >= today)).toBe(true);
  });
});

describe('similarOptions', () => {
  it('lists other products of the same category that are free', () => {
    const requested = makeProduct('a');
    const options = similarOptions(requested, [candidate('b'), candidate('c', 10), candidate('d', 0, { categoryId: 'tables' }), candidate('a')], request);
    expect(options.map((option) => option.product.id)).toEqual(['b']);
    expect(options[0].availableUnits).toBe(10);
    expect(options[0].rentCost).toBe(48); // 4 units x 4 x 3 days
  });

  it('skips products that are not for rent or not published', () => {
    const options = similarOptions(makeProduct('a'), [candidate('b', 0, { status: 'hidden' }), candidate('c', 0, { offerType: 'sale' })], request);
    expect(options).toEqual([]);
  });
});

describe('splitOption', () => {
  it('takes what is free from the product and the rest from another company', () => {
    const requested = candidate('a', 7); // 3 free
    const other = candidate('b', 0, { companyId: 'c2' });
    const split = splitOption(requested, [other], request);
    expect(split?.firstUnits).toBe(3);
    expect(split?.secondUnits).toBe(1);
    expect(split?.second.product.id).toBe('b');
  });

  it('has no split when nothing is free, when it is enough, or when only the same company has stock', () => {
    expect(splitOption(candidate('a', 10), [candidate('b', 0, { companyId: 'c2' })], request)).toBeNull();
    expect(splitOption(candidate('a', 0), [candidate('b', 0, { companyId: 'c2' })], request)).toBeNull();
    expect(splitOption(candidate('a', 7), [candidate('b')], request)).toBeNull();
  });

  it('is part of the analysis of a product that is partly booked', () => {
    const result = analyse(candidate('a', 7), [candidate('b', 0, { companyId: 'c2' })], request);
    expect(result.splitOption?.firstUnits).toBe(3);
  });
});

describe('links and messages', () => {
  it('builds the query of the rental page', () => {
    expect(rentalLinkQuery('2026-12-20', '2026-12-23', 2)).toEqual({ start: '2026-12-20', end: '2026-12-23', quantity: 2 });
  });

  it('writes a sentence by code that only repeats the engine result', () => {
    expect(fallbackMessage(analyse(candidate('a'), [], request), 'Chair a')).toContain('is available');
    expect(fallbackMessage(analyse(candidate('a', 10), [], request), 'Chair a')).toContain('alternatives below');
    const bookedAllYear = { product: makeProduct('a'), rentals: [{ quantity: 10, startDate: today, endDate: addDays(today, 200), status: 'approved' }] };
    const nothing = analyse(bookedAllYear, [], request);
    expect(fallbackMessage(nothing, 'Chair a')).toContain('no alternative');
  });
});

describe('availabilityPrompt', () => {
  const input = { productName: 'Gold chair', startDate: start, endDate: end, quantity: 4, isAvailable: false, problems: ['Only 2 available on these dates.'], alternatives: ['same product from X to Y'] };

  it('gives the model the facts and forbids claiming availability', () => {
    const text = availabilityPrompt.buildPrompt(input);
    expect(text).toContain('NOT available');
    expect(text).toContain('Only 2 available');
    expect(text).toContain('same product from X to Y');
    expect(availabilityPrompt.system).toContain('Never claim');
  });

  it('accepts a good answer and rejects a bad one', () => {
    expect(parseAvailabilityOutput({ message: ' ok ' })).toEqual({ message: 'ok' });
    expect(() => parseAvailabilityOutput({})).toThrow('message is missing');
  });
});

async function createPage(options: { query?: Record<string, string>; aiError?: Error; candidates?: { requested: Candidate; others: Candidate[] }; loadError?: boolean } = {}) {
  const runJson = vi.fn().mockImplementation(() =>
    options.aiError ? Promise.reject(options.aiError) : Promise.resolve({ data: { message: 'It is not free, try the other dates.' }, suggestedItems: [] }),
  );
  const query = options.query ?? {};
  const products = [makeProduct('a'), makeProduct('b')];
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (name: string) => query[name] ?? null } } } },
      { provide: AiGateway, useValue: { runJson } },
      {
        provide: AvailabilityAssistantService,
        useValue: {
          loadRentableProducts: () => (options.loadError ? Promise.reject(new Error('offline')) : Promise.resolve(products)),
          loadCandidates: () => Promise.resolve(options.candidates ?? { requested: candidate('a', 10), others: [candidate('b')] }),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(AvailabilityAssistantPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, runJson, element: fixture.nativeElement as HTMLElement, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('AvailabilityAssistantPage', () => {
  it('checks at once when the link has the product and the dates', async () => {
    const { fixture, page, text } = await createPage({ query: { product: 'a', start, end, quantity: '4' } });
    fixture.detectChanges();
    expect(page.result()?.isAvailable).toBe(false);
    expect(text()).toContain('Not available');
  });

  it('shows the alternatives with links to the rental page that carry the dates', async () => {
    const { fixture, element } = await createPage({ query: { product: 'a', start, end, quantity: '4' } });
    fixture.detectChanges();
    expect(element.querySelector(`a[href="/rentals/details/b?start=${start}&end=${end}&quantity=4"]`)).not.toBeNull(); // similar product
    expect(element.querySelector('a[href^="/rentals/details/a?start="]')).not.toBeNull(); // other dates
    expect(element.textContent).toContain('Rent this instead');
  });

  it('asks the AI to phrase the answer only when the product is not available, and shows it', async () => {
    const { fixture, runJson, text } = await createPage({ query: { product: 'a', start, end, quantity: '4' } });
    fixture.detectChanges();
    expect(runJson).toHaveBeenCalledTimes(1);
    expect(runJson.mock.calls[0][1].isAvailable).toBe(false);
    expect(text()).toContain('It is not free, try the other dates.');
    expect(text()).toContain('AI suggestion — check before you rely on it');
  });

  it('does not call the AI when the product is available', async () => {
    const { page, runJson, text } = await createPage({
      query: { product: 'a', start, end, quantity: '4' },
      candidates: { requested: candidate('a', 0), others: [] },
    });
    expect(page.result()?.isAvailable).toBe(true);
    expect(runJson).not.toHaveBeenCalled();
    expect(text()).toContain('is available');
  });

  it('keeps the engine result and the sentence written by code when the AI fails', async () => {
    const { page } = await createPage({ query: { product: 'a', start, end, quantity: '4' }, aiError: new AiError('timeout') });
    expect(page.aiError()).toBe(new AiError('timeout').message);
    expect(page.result()).not.toBeNull();
    expect(page.message()).toContain('alternatives below');
  });

  it('sends nothing for wrong input', async () => {
    const { page, runJson } = await createPage();
    page.form.patchValue({ productId: 'a', startDate: end, endDate: start, quantity: 0 });
    await page.check();
    expect(page.result()).toBeNull();
    expect(runJson).not.toHaveBeenCalled();
    expect(page.form.errors?.['dateRange']).toBeTruthy();
  });

  it('shows the error state when the products cannot be loaded', async () => {
    const { page, text } = await createPage({ loadError: true });
    expect(page.loadError()).toBe('We could not load the products. Please try again.');
    expect(text()).toContain('We could not load the products');
  });
});
