// OWNER: Wadea (wadea) — tests of the cart service of page #30.
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { addDays } from '@core/rental-engine';
import { CartsRepository } from '@data/repositories/carts.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import type { CartLine } from './cart.logic';
import { ShopCartService, todayAsText } from './shop-cart.service';

const today = todayAsText();

const product = {
  id: 'p1',
  companyId: 'c1',
  name: 'Gold chair',
  offerType: 'both',
  status: 'published',
  rentPriceDaily: 4,
  currency: 'JOD',
  quantity: { total: 10, sold: 0 },
  availability: { from: today, to: addDays(today, 90) },
};

function makeLine(changes: Partial<CartLine> = {}): CartLine {
  return {
    lineId: 'buy-p1',
    itemType: 'product',
    itemId: 'p1',
    companyId: 'c1',
    mode: 'buy',
    quantity: 2,
    unitPriceSnapshot: 20,
    nameSnapshot: 'Gold chair',
    imageSnapshot: '',
    ...changes,
  };
}

function createService(options: { carts?: unknown[]; product?: unknown; events?: unknown[] } = {}) {
  const update = vi.fn().mockReturnValue(of({}));
  const listRentals = vi.fn().mockReturnValue(of([]));
  TestBed.configureTestingModule({
    providers: [
      { provide: CartsRepository, useValue: { list: () => of(options.carts ?? []), update } },
      { provide: ProductsRepository, useValue: { get: () => of(options.product === undefined ? product : options.product) } },
      { provide: RentalsRepository, useValue: { list: listRentals } },
      { provide: EventsRepository, useValue: { list: () => of(options.events ?? []) } },
    ],
  });
  return { service: TestBed.inject(ShopCartService), update, listRentals };
}

describe('ShopCartService', () => {
  it('loads the first cart of the user, or null when there is none', async () => {
    expect(await createService({ carts: [{ id: 'cart1', userId: 'u1', items: [] }] }).service.loadCart('u1')).toEqual({ id: 'cart1', userId: 'u1', items: [] });
    TestBed.resetTestingModule();
    expect(await createService({ carts: [] }).service.loadCart('u1')).toBeNull();
  });

  it('reads the rentals only for rent lines', async () => {
    const { service, listRentals } = createService();
    const rentLine = makeLine({ lineId: 'rent-p1', mode: 'rent', rentStart: addDays(today, 5), rentEnd: addDays(today, 8) });
    const entries = await service.loadEntries([makeLine(), rentLine]);
    expect(entries).toHaveLength(2);
    expect(listRentals).toHaveBeenCalledTimes(1);
    expect(listRentals).toHaveBeenCalledWith({ productId: 'p1' });
  });

  it('marks a line whose product is gone', async () => {
    const { service } = createService({ product: null });
    const [entry] = await service.loadEntries([makeLine()]);
    expect(entry.problem).toBe('This product is no longer available.');
  });

  it('saves the lines of the cart, also an empty list', async () => {
    const { service, update } = createService();
    await service.saveLines('cart1', []);
    expect(update).toHaveBeenCalledWith('cart1', { items: [] });
  });

  it('lists the events of the user as id and name, also when there are none', async () => {
    const { service } = createService({ events: [{ id: 'e1', name: 'Wedding', userId: 'u1' }] });
    expect(await service.loadMyEvents('u1')).toEqual([{ id: 'e1', name: 'Wedding' }]);
    TestBed.resetTestingModule();
    expect(await createService().service.loadMyEvents('u1')).toEqual([]);
  });

  it('links the cart to an event, and an empty text removes the link', async () => {
    const { service, update } = createService();
    await service.saveEvent('cart1', 'e1');
    expect(update).toHaveBeenCalledWith('cart1', { eventId: 'e1' });
    await service.saveEvent('cart1', '');
    expect(update).toHaveBeenLastCalledWith('cart1', { eventId: '' });
  });
});
