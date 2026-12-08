// OWNER: Wadea (wadea) — tests of the cart maths of page #30.
import { addDays } from '@core/rental-engine';
import type { Product } from '@data/models/product.model';
import {
  buildEntry,
  buyLinesOf,
  canCheckout,
  canDecrease,
  canIncrease,
  rentLinesOf,
  summaryOf,
  withQuantity,
  withoutLine,
  type CartLine,
} from './cart.logic';

const today = '2026-12-09';
const start = addDays(today, 5);
const end = addDays(today, 8); // 3 rental days

function makeProduct(changes: Record<string, unknown> = {}): Product {
  return {
    id: 'p1',
    companyId: 'c1',
    name: 'Gold chair',
    offerType: 'both',
    status: 'published',
    salePrice: 20,
    rentPriceDaily: 4,
    currency: 'JOD',
    quantity: { total: 10, sold: 4 }, // 6 in stock
    rentalTerms: { minDays: 1, maxDays: 30, depositAmount: 15, deliveryFee: 5, lateFeePerDay: 2, earlyReturnPolicy: 'no-refund', cancellationPolicy: '' },
    availability: { from: today, to: addDays(today, 90) },
    ...changes,
  } as unknown as Product;
}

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

function makeRentLine(changes: Partial<CartLine> = {}): CartLine {
  return makeLine({ lineId: 'rent-p1', mode: 'rent', rentStart: start, rentEnd: end, unitPriceSnapshot: 4, ...changes });
}

describe('cart lines of one kind', () => {
  it('splits buy lines and rent lines', () => {
    const items = [makeLine(), makeRentLine()];
    expect(buyLinesOf(items).map((line) => line.mode)).toEqual(['buy']);
    expect(rentLinesOf(items).map((line) => line.mode)).toEqual(['rent']);
    expect(buyLinesOf(undefined)).toEqual([]);
  });
});

describe('buildEntry for a "buy" line', () => {
  it('uses the stock as the limit and prices quantity x price', () => {
    const entry = buildEntry({ line: makeLine(), product: makeProduct(), productRentals: [], today });
    expect(entry.maxQuantity).toBe(6);
    expect(entry.problem).toBeNull();
    expect(entry.lineTotal).toBe(40);
  });

  it('reports when the quantity is more than the stock', () => {
    const entry = buildEntry({ line: makeLine({ quantity: 9 }), product: makeProduct(), productRentals: [], today });
    expect(entry.problem).toBe('Only 6 in stock.');
    expect(entry.maxQuantity).toBe(6);
  });

  it('reports out of stock, a missing product and an unpublished product', () => {
    const soldOut = makeProduct({ quantity: { total: 4, sold: 4 } });
    expect(buildEntry({ line: makeLine(), product: soldOut, productRentals: [], today }).problem).toBe('This product is out of stock.');
    expect(buildEntry({ line: makeLine(), product: null, productRentals: [], today }).problem).toBe('This product is no longer available.');
    const hidden = makeProduct({ status: 'hidden' });
    expect(buildEntry({ line: makeLine(), product: hidden, productRentals: [], today }).problem).toBe('This product is no longer available.');
  });

  it('does not let a rent-only product be bought', () => {
    const entry = buildEntry({ line: makeLine(), product: makeProduct({ offerType: 'rent' }), productRentals: [], today });
    expect(entry.problem).toBe('This product is no longer available.');
  });
});

describe('buildEntry for a "rent" line', () => {
  it('prices the rent and adds delivery and deposit from the rental rules', () => {
    const entry = buildEntry({ line: makeRentLine(), product: makeProduct(), productRentals: [], today });
    expect(entry.problem).toBeNull();
    expect(entry.lineTotal).toBe(24); // 2 chairs x 4 JOD x 3 days
    expect(entry.deliveryFee).toBe(5);
    expect(entry.depositAmount).toBe(15);
    expect(entry.maxQuantity).toBe(6);
  });

  it('lowers the limit when other rentals hold units on those dates', () => {
    const busy = [{ quantity: 4, startDate: start, endDate: end, status: 'approved' }];
    const entry = buildEntry({ line: makeRentLine({ quantity: 3 }), product: makeProduct(), productRentals: busy, today });
    expect(entry.maxQuantity).toBe(2);
    expect(entry.problem).toBe('Only 2 available on these dates.');
  });

  it('reports dates that are in the past now', () => {
    const entry = buildEntry({ line: makeRentLine({ rentStart: addDays(today, -2), rentEnd: addDays(today, 1) }), product: makeProduct(), productRentals: [], today });
    expect(entry.problem).toContain('The start date cannot be in the past.');
  });

  it('reports a missing product', () => {
    const entry = buildEntry({ line: makeRentLine(), product: null, productRentals: [], today });
    expect(entry.problem).toBe('This product is no longer available.');
    expect(entry.lineTotal).toBe(0);
  });
});

describe('summaryOf and canCheckout', () => {
  it('adds up the lines of a group', () => {
    const first = buildEntry({ line: makeRentLine(), product: makeProduct(), productRentals: [], today });
    const second = buildEntry({ line: makeRentLine({ lineId: 'rent-p2', quantity: 1 }), product: makeProduct(), productRentals: [], today });
    expect(summaryOf([first, second])).toEqual({ subtotal: 36, deliveryFee: 10, depositAmount: 30, total: 76 });
    expect(summaryOf([])).toEqual({ subtotal: 0, deliveryFee: 0, depositAmount: 0, total: 0 });
  });

  it('allows checkout only for a group with lines and no problems', () => {
    const fine = buildEntry({ line: makeLine(), product: makeProduct(), productRentals: [], today });
    const broken = buildEntry({ line: makeLine({ quantity: 9 }), product: makeProduct(), productRentals: [], today });
    expect(canCheckout([fine])).toBe(true);
    expect(canCheckout([fine, broken])).toBe(false);
    expect(canCheckout([])).toBe(false);
  });
});

describe('quantity limits and changes', () => {
  it('cannot go below 1 or above the limit', () => {
    const atLimit = buildEntry({ line: makeLine({ quantity: 6 }), product: makeProduct(), productRentals: [], today });
    const atOne = buildEntry({ line: makeLine({ quantity: 1 }), product: makeProduct(), productRentals: [], today });
    expect(canIncrease(atLimit)).toBe(false);
    expect(canDecrease(atLimit)).toBe(true);
    expect(canDecrease(atOne)).toBe(false);
    expect(canIncrease(atOne)).toBe(true);
  });

  it('changes the quantity of one line only', () => {
    const items = [makeLine(), makeRentLine()];
    const changed = withQuantity(items, 'buy-p1', 5);
    expect(changed[0].quantity).toBe(5);
    expect(changed[1].quantity).toBe(2);
  });

  it('ignores a quantity below 1 or a fraction', () => {
    const items = [makeLine()];
    expect(withQuantity(items, 'buy-p1', 0)).toBe(items);
    expect(withQuantity(items, 'buy-p1', 1.5)).toBe(items);
  });

  it('removes one line', () => {
    expect(withoutLine([makeLine(), makeRentLine()], 'buy-p1').map((line) => line.lineId)).toEqual(['rent-p1']);
  });
});
