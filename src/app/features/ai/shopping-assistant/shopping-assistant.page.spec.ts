// OWNER: Wadea (wadea) — tests of the AI Shopping Assistant page and its service.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AiError, AiGateway } from '@core/ai';
import { CatalogSearch } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { Product } from '@data/models/product.model';
import { CartsRepository } from '@data/repositories/carts.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import type { ShoppingCard } from './shopping-assistant.logic';
import { ShoppingAssistantPage } from './shopping-assistant.page';
import { ShoppingAssistantService } from './shopping-assistant.service';

const product = {
  id: 'p1',
  companyId: 'c1',
  name: 'Gold chair',
  images: [],
  offerType: 'both',
  salePrice: 20,
  rentPriceDaily: 4,
  currency: 'JOD',
  quantity: { total: 10, sold: 4 },
} as unknown as Product;

const productCard: ShoppingCard = { type: 'product', id: 'p1', name: 'Gold chair', priceText: '20.000 JOD', product };
const serviceCard: ShoppingCard = { type: 'service', id: 's1', name: 'DJ service', priceText: '', product: null };

async function createPage(options: { cards?: ShoppingCard[]; aiError?: Error; query?: Record<string, string>; events?: unknown[] } = {}) {
  const runJson = vi.fn().mockImplementation(() =>
    options.aiError ? Promise.reject(options.aiError) : Promise.resolve({ data: { reply: 'Here are chairs.', searchTerms: ['chairs'], quantity: 20 }, suggestedItems: [] }),
  );
  const assistant = {
    findCards: vi.fn().mockResolvedValue(options.cards ?? [productCard]),
    loadProduct: vi.fn().mockResolvedValue(product),
    loadEvents: vi.fn().mockResolvedValue(options.events ?? [{ id: 'e1', name: 'Wedding' }]),
    addToCart: vi.fn().mockResolvedValue(6),
    addToRequirements: vi.fn().mockResolvedValue(undefined),
  };
  const query = options.query ?? {};
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (name: string) => query[name] ?? null } } } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: AiGateway, useValue: { runJson } },
      { provide: ShoppingAssistantService, useValue: assistant },
    ],
  });
  const fixture = TestBed.createComponent(ShoppingAssistantPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, runJson, assistant, element: fixture.nativeElement as HTMLElement, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('ShoppingAssistantPage', () => {
  it('starts with a welcome message and loads the events of the user', async () => {
    const { page, assistant, text } = await createPage();
    expect(page.messages()).toHaveLength(1);
    expect(assistant.loadEvents).toHaveBeenCalledWith('u1');
    expect(text()).toContain('Tell me what you need');
  });

  it('shows the reply and only the items the catalog returned', async () => {
    const { fixture, page, runJson, assistant, text } = await createPage();
    await page.ask('I need 20 chairs');
    fixture.detectChanges();
    expect(runJson).toHaveBeenCalledTimes(1);
    expect(assistant.findCards).toHaveBeenCalledWith(['chairs']);
    expect(text()).toContain('Here are chairs.');
    expect(text()).toContain('Gold chair');
    expect(text()).toContain('AI suggestion — check before you rely on it');
  });

  it('shows the real alternatives under a product card and links to them', async () => {
    const withAlternatives: ShoppingCard = { ...productCard, alternatives: [{ id: 'p2', name: 'Silver chair', priceText: '18.000 JOD' }] };
    const { page, element, fixture } = await createPage({ cards: [withAlternatives] });
    await page.ask('chairs');
    fixture.detectChanges();
    const link = element.querySelector('.alternatives a');
    expect(link?.textContent).toContain('Silver chair');
    expect(link?.getAttribute('href')).toBe('/products/p2');
  });

  it('shows no "Other options" line when a card has no alternatives', async () => {
    const { page, element, fixture } = await createPage({ cards: [productCard] });
    await page.ask('chairs');
    fixture.detectChanges();
    expect(element.querySelector('.alternatives')).toBeNull();
  });

  it('says so when the catalog has nothing', async () => {
    const { page } = await createPage({ cards: [] });
    await page.ask('unicorns');
    expect(page.messages().at(-1)?.text).toContain('could not find a matching item');
    expect(page.cards()).toEqual([]);
  });

  it('shows a friendly message when the AI fails', async () => {
    const { page } = await createPage({ aiError: new AiError('timeout') });
    await page.ask('chairs');
    expect(page.error()).toBe(new AiError('timeout').message);
    expect(page.isBusy()).toBe(false);
  });

  it('shows a general message for an unknown error', async () => {
    const { page } = await createPage({ aiError: new Error('boom') });
    await page.ask('chairs');
    expect(page.error()).toBe('Something went wrong. Please try again.');
  });

  it('sends the conversation and the product being looked at', async () => {
    const { page, runJson } = await createPage({ query: { product: 'p1' } });
    await page.ask('chairs');
    await page.ask('cheaper');
    const secondInput = runJson.mock.calls[1][1];
    expect(secondInput.context).toBe('Gold chair');
    expect(secondInput.history.map((line: { text: string }) => line.text)).toEqual(['chairs', 'Here are chairs.']);
  });

  it('does not touch the cart before the customer confirms', async () => {
    const { page, assistant } = await createPage();
    await page.ask('chairs');
    page.askToConfirm('cart', productCard);
    expect(assistant.addToCart).not.toHaveBeenCalled();
    page.pending.set(null); // "No"
    await page.confirmPending();
    expect(assistant.addToCart).not.toHaveBeenCalled();
  });

  it('adds to the cart after the customer confirms, with the quantity he asked for', async () => {
    const { page, assistant } = await createPage();
    await page.ask('20 chairs');
    page.askToConfirm('cart', productCard);
    await page.confirmPending();
    expect(assistant.addToCart).toHaveBeenCalledWith('u1', product, 20);
    expect(page.notice()).toBe('6 × Gold chair added to your cart.');
    expect(page.noticeIsAboutCart()).toBe(true);
  });

  it('adds to the event requirements after confirming, only when an event is chosen', async () => {
    const { fixture, page, assistant, element } = await createPage({ query: { event: 'e1' } });
    await page.ask('chairs');
    fixture.detectChanges();
    const requirementButton = Array.from(element.querySelectorAll('button')).find((button) => button.textContent?.includes('event requirements'));
    expect(requirementButton?.disabled).toBe(false);
    page.askToConfirm('requirement', productCard);
    await page.confirmPending();
    expect(assistant.addToRequirements).toHaveBeenCalledWith('e1', product, 20);
  });

  it('disables "add to event requirements" until an event is chosen', async () => {
    const { fixture, page, element } = await createPage();
    await page.ask('chairs');
    fixture.detectChanges();
    const requirementButton = Array.from(element.querySelectorAll('button')).find((button) => button.textContent?.includes('event requirements'));
    expect(requirementButton?.disabled).toBe(true);
  });

  it('links a service to its page and a rentable product to the rental dates page', async () => {
    const { fixture, page, element } = await createPage({ cards: [serviceCard, productCard] });
    await page.ask('dj and chairs');
    fixture.detectChanges();
    expect(element.querySelector('a[href="/services/s1"]')).not.toBeNull();
    expect(element.querySelector('a[href="/rentals/details/p1"]')).not.toBeNull();
  });

  it('shows a message when saving fails', async () => {
    const { page, assistant } = await createPage();
    assistant.addToCart.mockRejectedValue(new Error('offline'));
    await page.ask('chairs');
    page.askToConfirm('cart', productCard);
    await page.confirmPending();
    expect(page.error()).toBe('We could not save that. Please try again.');
  });
});

describe('ShoppingAssistantService', () => {
  function createService(existingCart: unknown) {
    const create = vi.fn().mockReturnValue(of({}));
    const update = vi.fn().mockReturnValue(of({}));
    TestBed.configureTestingModule({
      providers: [
        { provide: CatalogSearch, useValue: {} },
        { provide: ProductsRepository, useValue: { get: () => of(product) } },
        { provide: CartsRepository, useValue: { list: () => of(existingCart ? [existingCart] : []), create, update } },
        { provide: EventsRepository, useValue: { list: () => of([]) } },
        { provide: EventRequirementsRepository, useValue: { create: vi.fn().mockReturnValue(of({})) } },
      ],
    });
    return { service: TestBed.inject(ShoppingAssistantService), create, update };
  }

  it('creates the cart the first time, never more than the stock', async () => {
    const { service, create } = createService(null);
    const added = await service.addToCart('u1', product, 100);
    expect(added).toBe(6);
    expect(create).toHaveBeenCalledWith({ userId: 'u1', items: [expect.objectContaining({ lineId: 'buy-p1', quantity: 6 })] });
  });

  it('adds to the quantity of a line that is already in the cart', async () => {
    const { service, update } = createService({ id: 'cart1', items: [{ lineId: 'buy-p1', quantity: 3 }] });
    await service.addToCart('u1', product, 2);
    expect(update).toHaveBeenCalledWith('cart1', { items: [expect.objectContaining({ lineId: 'buy-p1', quantity: 5 })] });
  });
});
