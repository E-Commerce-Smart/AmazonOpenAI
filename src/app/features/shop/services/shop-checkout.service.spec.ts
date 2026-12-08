// OWNER: Wadea (wadea) — tests of the checkout service of page #31.
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import type { Cart } from '@data/models/cart.model';
import type { Product } from '@data/models/product.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { buildEntry, type CartLine } from './cart.logic';
import type { CustomerDetails } from './checkout.logic';
import { ShopCartService } from './shop-cart.service';
import { OrderUnavailableError, ShopCheckoutService } from './shop-checkout.service';

const today = '2026-12-09';
const details: CustomerDetails = { recipientName: 'Sam', phone: '0791234567', email: 'sam@example.com', line1: 'Street 5', city: 'Amman', notes: '' };

function makeProduct(changes: Record<string, unknown> = {}): Product {
  return { id: 'p1', companyId: 'c1', name: 'Gold chair', offerType: 'sale', status: 'published', salePrice: 20, currency: 'JOD', quantity: { total: 10, sold: 4 }, ...changes } as unknown as Product;
}

function makeLine(changes: Partial<CartLine> = {}): CartLine {
  return { lineId: 'buy-p1', itemType: 'product', itemId: 'p1', companyId: 'c1', mode: 'buy', quantity: 2, unitPriceSnapshot: 20, nameSnapshot: 'Gold chair', imageSnapshot: '', ...changes };
}

const rentLine = makeLine({ lineId: 'rent-p9', itemId: 'p9', mode: 'rent', rentStart: '2026-12-20', rentEnd: '2026-12-22' });

function createService(options: { product?: Product } = {}) {
  const create = vi.fn().mockImplementation((order) => of({ id: `id-${order.orderNo}`, ...order }));
  const saveLines = vi.fn().mockResolvedValue(undefined);
  const loadEntries = vi.fn().mockImplementation((lines: CartLine[]) =>
    Promise.resolve(lines.map((line) => buildEntry({ line, product: options.product ?? makeProduct(), productRentals: [], today }))),
  );
  TestBed.configureTestingModule({
    providers: [
      { provide: OrdersRepository, useValue: { create } },
      { provide: ShopCartService, useValue: { loadEntries, saveLines } },
    ],
  });
  return { service: TestBed.inject(ShopCheckoutService), create, saveLines, loadEntries };
}

function makeCart(items: CartLine[]): Cart {
  return { id: 'cart1', userId: 'u1', items } as unknown as Cart;
}

describe('ShopCheckoutService', () => {
  it('loads only the buy lines of the cart', async () => {
    const { service, loadEntries } = createService();
    const items = await service.loadItems(makeCart([makeLine(), rentLine]));
    expect(items).toHaveLength(1);
    expect(loadEntries).toHaveBeenCalledWith([expect.objectContaining({ lineId: 'buy-p1' })]);
    expect(await service.loadItems(null)).toEqual([]);
  });

  it('creates one pending order per company and keeps the rent lines in the cart', async () => {
    const { service, create, saveLines } = createService();
    const cart = makeCart([makeLine(), makeLine({ lineId: 'buy-p2', itemId: 'p2', companyId: 'c2' }), rentLine]);
    const orders = await service.placeOrders({ cart, userId: 'u1', method: 'delivery', details });
    expect(orders).toHaveLength(2);
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls.map(([order]) => order.companyId)).toEqual(['c1', 'c2']);
    expect(create.mock.calls[0][0].status).toBe('pending');
    expect(saveLines).toHaveBeenCalledWith('cart1', [expect.objectContaining({ lineId: 'rent-p9' })]);
  });

  it('refuses when the cart has no purchases', async () => {
    const { service, create } = createService();
    await expect(service.placeOrders({ cart: makeCart([rentLine]), userId: 'u1', method: 'pickup', details })).rejects.toThrow(OrderUnavailableError);
    expect(create).not.toHaveBeenCalled();
  });

  it('refuses and creates nothing when a line cannot be bought any more', async () => {
    const { service, create, saveLines } = createService({ product: makeProduct({ quantity: { total: 4, sold: 4 } }) });
    await expect(service.placeOrders({ cart: makeCart([makeLine()]), userId: 'u1', method: 'delivery', details })).rejects.toThrow('out of stock');
    expect(create).not.toHaveBeenCalled();
    expect(saveLines).not.toHaveBeenCalled();
  });
});
