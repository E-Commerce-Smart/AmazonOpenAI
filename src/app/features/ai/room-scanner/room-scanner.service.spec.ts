import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CatalogSearch } from '@core/ai';
import type { Product } from '@data/models/product.model';
import { CartsRepository } from '@data/repositories/carts.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import type { RoomItem } from './room-scanner.logic';
import { RoomScannerService } from './room-scanner.service';

const chair = { id: 'p1', companyId: 'c1', name: 'Gold chair', images: [], offerType: 'both', salePrice: 10, rentPriceDaily: 2, currency: 'JOD', quantity: { total: 100, sold: 0 } } as unknown as Product;
const dollarTable = { ...chair, id: 'p2', currency: 'USD' } as Product;

function create(options: { hits?: Record<string, string[]>; cart?: unknown } = {}) {
  const hits = options.hits ?? { chair: ['p1'] };
  const catalog = { search: vi.fn().mockImplementation((query: string) => Promise.resolve((hits[query] ?? []).map((id) => ({ type: 'product', id, name: id })))) };
  const catalogue: Record<string, Product> = { p1: chair, p2: dollarTable };
  const products = { get: vi.fn().mockImplementation((id: string) => (catalogue[id] ? of(catalogue[id]) : throwError(() => new Error('not found')))) };
  const carts = { list: vi.fn().mockReturnValue(of(options.cart ? [options.cart] : [])), create: vi.fn().mockReturnValue(of({})), update: vi.fn().mockReturnValue(of({})) };
  const requirements = { create: vi.fn().mockReturnValue(of({})) };
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogSearch, useValue: catalog },
      { provide: ProductsRepository, useValue: products },
      { provide: CartsRepository, useValue: carts },
      { provide: EventRequirementsRepository, useValue: requirements },
      { provide: EventsRepository, useValue: { list: vi.fn().mockReturnValue(of([])) } },
    ],
  });
  return { service: TestBed.inject(RoomScannerService), catalog, carts, requirements };
}

const itemFor = (product: Product | null, quantity = 10): RoomItem => ({ key: 'k', kind: 'chair', query: 'chair', quantity, product });

describe('RoomScannerService.matchProducts', () => {
  it('gives the item a real product', async () => {
    const { service } = create();

    const items = await service.matchProducts([{ kind: 'chair', query: 'chair', quantity: 10 }]);

    expect(items[0]).toMatchObject({ key: '0', product: chair, quantity: 10 });
  });

  it('never makes up a product: an unknown search gives null', async () => {
    const { service } = create({ hits: {} });

    const items = await service.matchProducts([{ kind: 'chair', query: 'unicorn throne', quantity: 1 }]);

    expect(items[0].product).toBeNull();
  });

  it('searches each word alone when the whole search finds nothing', async () => {
    const { service, catalog } = create({ hits: { table: ['p1'] } });

    const items = await service.matchProducts([{ kind: 'table', query: 'round table', quantity: 2 }]);

    expect(catalog.search.mock.calls.map((call) => call[0])).toEqual(['round table', 'round', 'table']);
    expect(items[0].product).toBe(chair);
  });

  it('does not use a product in another currency', async () => {
    const { service } = create({ hits: { table: ['p2'] } });

    expect((await service.matchProducts([{ kind: 'table', query: 'table', quantity: 2 }]))[0].product).toBeNull();
  });

  it('searches the same words only once', async () => {
    const { service, catalog } = create();

    await service.matchProducts([{ kind: 'chair', query: 'chair', quantity: 1 }, { kind: 'chair', query: 'chair', quantity: 2 }]);

    expect(catalog.search).toHaveBeenCalledTimes(1);
  });
});

describe('RoomScannerService.addToCart', () => {
  it('creates the cart with the buyable items only', async () => {
    const { service, carts } = create();
    const rentOnly = { ...chair, id: 'p3', offerType: 'rent', salePrice: undefined } as unknown as Product;

    const added = await service.addToCart('u1', [itemFor(chair, 10), itemFor(null), itemFor(rentOnly)]);

    expect(added).toBe(1);
    expect(carts.create).toHaveBeenCalledWith({ userId: 'u1', items: [expect.objectContaining({ lineId: 'buy-p1', quantity: 10 })] });
  });

  it('adds to the cart the user already has and never passes the stock', async () => {
    const { service, carts } = create({ cart: { id: 'cart1', items: [{ lineId: 'buy-p1', quantity: 95 }] } });

    await service.addToCart('u1', [itemFor(chair, 20)]);

    expect(carts.update).toHaveBeenCalledWith('cart1', { items: [expect.objectContaining({ lineId: 'buy-p1', quantity: 100 })] });
  });
});

describe('RoomScannerService.addToRequirements', () => {
  it('adds one line for each found product', async () => {
    const { service, requirements } = create();

    const added = await service.addToRequirements('e1', [itemFor(chair, 10), itemFor(null), itemFor(chair, 2)]);

    expect(added).toBe(2);
    expect(requirements.create).toHaveBeenCalledWith(expect.objectContaining({ eventId: 'e1', label: 'Gold chair', quantity: 10, estimatedCost: 100 }));
  });
});
