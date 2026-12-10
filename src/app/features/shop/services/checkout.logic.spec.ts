// OWNER: Wadea (wadea) — tests of the checkout maths of page #31.
import type { Product } from '@data/models/product.model';
import { buildEntry, type CartLine } from './cart.logic';
import {
  DELIVERY_FEE_PER_ORDER,
  buildOrder,
  checkoutTotals,
  groupByCompany,
  orderTotals,
  problemsOf,
  toCheckoutItems,
  type CustomerDetails,
} from './checkout.logic';

const today = '2026-12-09';

function makeProduct(changes: Record<string, unknown> = {}): Product {
  return {
    id: 'p1',
    companyId: 'c1',
    name: 'Gold chair',
    offerType: 'sale',
    status: 'published',
    salePrice: 20,
    currency: 'JOD',
    quantity: { total: 10, sold: 4 }, // 6 in stock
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
    imageSnapshot: 'chair.png',
    ...changes,
  };
}

function makeItems(lines: CartLine[], product: Product = makeProduct()) {
  return toCheckoutItems(lines.map((line) => buildEntry({ line, product, productRentals: [], today })));
}

const details: CustomerDetails = { recipientName: 'Sam', phone: '0791234567', email: 'sam@example.com', line1: 'Street 5', city: 'Amman', notes: '  Call me  ' };

describe('toCheckoutItems', () => {
  it('prices a line with the current product price', () => {
    const [item] = makeItems([makeLine()], makeProduct({ salePrice: 25 }));
    expect(item.unitPrice).toBe(25);
    expect(item.lineTotal).toBe(50);
    expect(item.priceChanged).toBe(true);
  });

  it('keeps the snapshot price when the price did not change', () => {
    const [item] = makeItems([makeLine()]);
    expect(item.lineTotal).toBe(40);
    expect(item.priceChanged).toBe(false);
  });

  it('ignores rent lines (they are paid in the rental checkout)', () => {
    expect(makeItems([makeLine({ lineId: 'rent-p1', mode: 'rent' })])).toEqual([]);
  });
});

describe('groups, problems and totals', () => {
  it('makes one group per company', () => {
    const items = makeItems([makeLine(), makeLine({ lineId: 'buy-p2', itemId: 'p2', companyId: 'c2' }), makeLine({ lineId: 'buy-p3', itemId: 'p3' })]);
    const groups = groupByCompany(items);
    expect(groups.map((group) => group.companyId)).toEqual(['c1', 'c2']);
    expect(groups[0].items).toHaveLength(2);
  });

  it('lists the lines that cannot be bought', () => {
    const items = makeItems([makeLine({ quantity: 9 })]);
    expect(problemsOf(items)).toEqual(['Gold chair: Only 6 in stock.']);
    expect(problemsOf(makeItems([makeLine()]))).toEqual([]);
  });

  it('adds the delivery fee to every order, but not for pick-up', () => {
    const [group] = groupByCompany(makeItems([makeLine()]));
    expect(orderTotals(group, 'delivery')).toEqual({ subtotal: 40, deliveryFee: DELIVERY_FEE_PER_ORDER, discount: 0, total: 43 });
    expect(orderTotals(group, 'pickup')).toEqual({ subtotal: 40, deliveryFee: 0, discount: 0, total: 40 });
  });

  it('adds up the totals of all orders', () => {
    const groups = groupByCompany(makeItems([makeLine(), makeLine({ lineId: 'buy-p2', itemId: 'p2', companyId: 'c2', quantity: 1 })]));
    expect(checkoutTotals(groups, 'delivery')).toEqual({ subtotal: 60, deliveryFee: 6, discount: 0, total: 66 });
    expect(checkoutTotals([], 'delivery')).toEqual({ subtotal: 0, deliveryFee: 0, discount: 0, total: 0 });
  });
});

describe('buildOrder', () => {
  const [group] = groupByCompany(makeItems([makeLine()]));
  const nowIso = '2026-12-09T10:00:00.000Z';

  it('creates a pending order with line snapshots and totals', () => {
    const order = buildOrder({ group, userId: 'u1', orderNo: 'ON-1-1', method: 'delivery', details, eventId: 'e1', nowIso });
    expect(order.status).toBe('pending');
    expect(order.orderNo).toBe('ON-1-1');
    expect(order.companyId).toBe('c1');
    expect(order.eventId).toBe('e1');
    expect(order.contactEmail).toBe('sam@example.com');
    expect(order.notes).toBe('Call me');
    expect(order.items).toEqual([{ productId: 'p1', name: 'Gold chair', imageUrl: 'chair.png', quantity: 2, unitPrice: 20, lineTotal: 40 }]);
    expect(order.totals).toEqual({ subtotal: 40, deliveryFee: 3, discount: 0, total: 43, currency: 'JOD' });
    expect(order.delivery).toEqual({ address: { recipientName: 'Sam', phone: '0791234567', line1: 'Street 5', city: 'Amman' }, method: 'delivery' });
    expect(order.statusHistory).toEqual([{ status: 'pending', at: nowIso, byUserId: 'u1' }]);
  });

  it('keeps the event of the cart, and leaves an empty event out', () => {
    const linked = buildOrder({ group, userId: 'u1', orderNo: 'ON-1-1', method: 'delivery', details, eventId: 'e1', nowIso });
    expect(linked.eventId).toBe('e1');
    const notLinked = buildOrder({ group, userId: 'u1', orderNo: 'ON-1-1', method: 'delivery', details, eventId: '', nowIso });
    expect(notLinked.eventId).toBeUndefined();
  });

  it('uses the delivery fee and the shipment of the Aramex choice instead of the flat fee', () => {
    const shipping = { carrier: 'aramex', price: 2.5, trackingNo: 'AWB1234567890', status: 'in-transit' } as const;
    const order = buildOrder({ group, userId: 'u1', orderNo: 'ON-1-1', method: 'delivery', details, delivery: { fee: 2.5, shipping }, nowIso });
    expect(order.totals).toEqual({ subtotal: 40, deliveryFee: 2.5, discount: 0, total: 42.5, currency: 'JOD' });
    expect(order.shipping).toEqual(shipping);
  });

  it('leaves the shipment out when there is none (flat fee, or pick-up)', () => {
    expect(buildOrder({ group, userId: 'u1', orderNo: 'ON-1-1', method: 'delivery', details, nowIso }).shipping).toBeUndefined();
    const pickup = buildOrder({ group, userId: 'u1', orderNo: 'ON-1-1', method: 'pickup', details, delivery: { fee: 0, shipping: null }, nowIso });
    expect(pickup.shipping).toBeUndefined();
    expect(pickup.totals.deliveryFee).toBe(0);
  });

  it('does not store the typed address for pick-up, and leaves an empty note out', () => {
    const order = buildOrder({ group, userId: 'u1', orderNo: 'ON-1-1', method: 'pickup', details: { ...details, notes: '   ' }, nowIso });
    expect(order.delivery.method).toBe('pickup');
    expect(order.delivery.address.line1).toBe('Pick-up from the seller');
    expect(order.totals.deliveryFee).toBe(0);
    expect(order.notes).toBeUndefined();
  });
});

describe('delivery fee of the totals', () => {
  const groups = groupByCompany(makeItems([makeLine(), makeLine({ lineId: 'buy-p2', itemId: 'p2', companyId: 'c2' })]));

  it('adds up the fee of every order when the Aramex choice is given', () => {
    const totals = checkoutTotals(groups, 'delivery', [{ fee: 1.25, shipping: null }, { fee: 3.75, shipping: null }]);
    expect(totals.deliveryFee).toBe(5);
  });

  it('keeps the flat fee when no delivery choice is given', () => {
    expect(orderTotals(groups[0], 'delivery').deliveryFee).toBe(DELIVERY_FEE_PER_ORDER);
    expect(checkoutTotals(groups, 'delivery').deliveryFee).toBe(DELIVERY_FEE_PER_ORDER * 2);
  });
});
