import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CatalogSearch } from '@core/ai';
import type { Product } from '@data/models/product.model';
import { CartsRepository } from '@data/repositories/carts.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import type { DesignItem, DesignZone } from './event-designer.logic';
import { EventDesignerService } from './event-designer.service';

const chair = { id: 'p1', companyId: 'c1', name: 'Gold chair', images: [], offerType: 'both', salePrice: 10, rentPriceDaily: 2, currency: 'JOD', quantity: { total: 100, sold: 0 } } as unknown as Product;
const dollarTable = { ...chair, id: 'p2', name: 'Dollar table', currency: 'USD' } as Product;

function create(options: { hits?: Record<string, string[]>; cart?: unknown } = {}) {
  const hits = options.hits ?? { chair: ['p1'] };
  const catalog = { search: vi.fn().mockImplementation((query: string) => Promise.resolve((hits[query] ?? []).map((id) => ({ type: 'product', id, name: id })))) };
  const catalogue: Record<string, Product> = { p1: chair, p2: dollarTable };
  const products = { get: vi.fn().mockImplementation((id: string) => (catalogue[id] ? of(catalogue[id]) : throwError(() => new Error('not found')))) };
  const carts = {
    list: vi.fn().mockReturnValue(of(options.cart ? [options.cart] : [])),
    create: vi.fn().mockReturnValue(of({})),
    update: vi.fn().mockReturnValue(of({})),
  };
  const requirements = { create: vi.fn().mockReturnValue(of({})) };
  const events = { list: vi.fn().mockReturnValue(of([])) };
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogSearch, useValue: catalog },
      { provide: ProductsRepository, useValue: products },
      { provide: CartsRepository, useValue: carts },
      { provide: EventRequirementsRepository, useValue: requirements },
      { provide: EventsRepository, useValue: events },
    ],
  });
  return { service: TestBed.inject(EventDesignerService), catalog, carts, requirements, events };
}

const itemFor = (product: Product | null, quantity = 10): DesignItem => ({ key: 'k', kind: 'chair', query: 'chair', quantity, product, mode: 'buy' });
const zonesWith = (...items: DesignItem[]): DesignZone[] => [{ name: 'Seating', items }];

describe('EventDesignerService.matchProducts', () => {
  it('gives the item a real product and a mode', async () => {
    const { service } = create();

    const zones = await service.matchProducts([{ name: 'Seating', items: [{ kind: 'chair', query: 'chair', quantity: 10 }] }]);

    expect(zones[0].items[0]).toMatchObject({ key: '0-0', product: chair, mode: 'buy', quantity: 10 });
  });

  it('keeps product null when the catalog has nothing', async () => {
    const { service } = create({ hits: {} });

    const zones = await service.matchProducts([{ name: 'Seating', items: [{ kind: 'chair', query: 'chair', quantity: 10 }] }]);

    expect(zones[0].items[0].product).toBeNull();
  });

  it('searches each word alone when the whole search finds nothing', async () => {
    const { service, catalog } = create({ hits: { table: ['p1'] } });

    const zones = await service.matchProducts([{ name: 'Seating', items: [{ kind: 'table', query: 'round table', quantity: 2 }] }]);

    expect(catalog.search.mock.calls.map((call) => call[0])).toEqual(['round table', 'round', 'table']);
    expect(zones[0].items[0].product).toBe(chair);
  });

  it('does not use a product in another currency', async () => {
    const { service } = create({ hits: { table: ['p2'] } });

    const zones = await service.matchProducts([{ name: 'Seating', items: [{ kind: 'table', query: 'table', quantity: 2 }] }]);

    expect(zones[0].items[0].product).toBeNull();
  });

  it('searches the same words only once', async () => {
    const { service, catalog } = create();

    await service.matchProducts([{ name: 'A', items: [{ kind: 'chair', query: 'chair', quantity: 1 }] }, { name: 'B', items: [{ kind: 'chair', query: 'chair', quantity: 2 }] }]);

    expect(catalog.search).toHaveBeenCalledTimes(1);
  });
});

describe('EventDesignerService.addToCart', () => {
  it('creates the cart with the priced items and skips the others', async () => {
    const { service, carts } = create();

    const added = await service.addToCart('u1', zonesWith(itemFor(chair, 10), itemFor(null)), '2027-01-10', '2027-01-12');

    expect(added).toBe(1);
    expect(carts.create).toHaveBeenCalledWith({ userId: 'u1', items: [expect.objectContaining({ lineId: 'buy-p1', quantity: 10 })] });
  });

  it('adds to the cart the user already has and never passes the stock', async () => {
    const { service, carts } = create({ cart: { id: 'cart1', items: [{ lineId: 'buy-p1', quantity: 95 }] } });

    await service.addToCart('u1', zonesWith(itemFor(chair, 20)), '2027-01-10', '2027-01-12');

    expect(carts.update).toHaveBeenCalledWith('cart1', { items: [expect.objectContaining({ lineId: 'buy-p1', quantity: 100 })] });
  });
});

describe('EventDesignerService.addToRequirements', () => {
  it('adds one line for each priced item', async () => {
    const { service, requirements } = create();

    const added = await service.addToRequirements('e1', zonesWith(itemFor(chair, 10), itemFor(null), itemFor(chair, 2)), 2);

    expect(added).toBe(2);
    expect(requirements.create).toHaveBeenCalledTimes(2);
    expect(requirements.create).toHaveBeenCalledWith(expect.objectContaining({ eventId: 'e1', label: 'Gold chair', quantity: 10, estimatedCost: 100 }));
  });
});
