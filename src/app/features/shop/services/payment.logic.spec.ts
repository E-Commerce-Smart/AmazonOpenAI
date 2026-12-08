// OWNER: Wadea (wadea) — tests of the payment rules of page #32.
import type { Order } from '@data/models/order.model';
import {
  PAYMENT_METHODS,
  buildPayment,
  currencyOf,
  orderChangesAfterPayment,
  parseOrderIds,
  paymentProblem,
  paymentStatusFor,
  soldQuantities,
  totalToPay,
} from './payment.logic';

function makeOrder(changes: Record<string, unknown> = {}): Order {
  return {
    id: 'o1',
    orderNo: 'ON-1-1',
    userId: 'u1',
    companyId: 'c1',
    items: [],
    totals: { subtotal: 40, deliveryFee: 3, discount: 0, total: 43, currency: 'JOD' },
    status: 'pending',
    statusHistory: [{ status: 'pending', at: '2026-12-09T10:00:00.000Z', byUserId: 'u1' }],
    ...changes,
  } as unknown as Order;
}

const nowIso = '2026-12-09T10:05:00.000Z';

describe('parseOrderIds', () => {
  it('splits the list and drops empty parts and repeated ids', () => {
    expect(parseOrderIds('a, b,,a')).toEqual(['a', 'b']);
    expect(parseOrderIds('')).toEqual([]);
    expect(parseOrderIds(null)).toEqual([]);
  });
});

describe('totals', () => {
  it('adds the totals of all orders', () => {
    expect(totalToPay([makeOrder(), makeOrder({ id: 'o2', totals: { total: 21.5, currency: 'JOD' } })])).toBe(64.5);
    expect(totalToPay([])).toBe(0);
  });

  it('takes the currency of the orders (JOD when there are none)', () => {
    expect(currencyOf([makeOrder({ totals: { total: 5, currency: 'USD' } })])).toBe('USD');
    expect(currencyOf([])).toBe('JOD');
  });
});

describe('paymentProblem', () => {
  it('has no problem for the pending orders of the user', () => {
    expect(paymentProblem([makeOrder()], 'u1')).toBeNull();
  });

  it('refuses when there is no order or it belongs to someone else', () => {
    expect(paymentProblem([], 'u1')).toBe('We could not find the order to pay.');
    expect(paymentProblem([makeOrder()], 'u2')).toBe('We could not find the order to pay.');
  });

  it('refuses an order that is already paid', () => {
    expect(paymentProblem([makeOrder({ status: 'confirmed', paymentId: 'pay1' })], 'u1')).toBe('This order was already paid.');
    expect(paymentProblem([makeOrder({ paymentId: 'pay1' })], 'u1')).toBe('This order was already paid.');
  });

  it('refuses orders in different currencies (one payment has one currency)', () => {
    const other = makeOrder({ id: 'o2', totals: { total: 5, currency: 'USD' } });
    expect(paymentProblem([makeOrder(), other], 'u1')).toContain('different currencies');
  });
});

describe('buildPayment', () => {
  it('creates a paid mock payment for card and wallet', () => {
    const payment = buildPayment({ orders: [makeOrder(), makeOrder({ id: 'o2' })], userId: 'u1', method: 'card', reference: 'MOCK-1', nowIso });
    expect(payment).toEqual({
      userId: 'u1',
      amount: 86,
      currency: 'JOD',
      method: 'card',
      status: 'paid',
      mock: true,
      reference: 'MOCK-1',
      targets: [{ type: 'order', id: 'o1' }, { type: 'order', id: 'o2' }],
      paidAt: nowIso,
    });
    expect(paymentStatusFor('wallet')).toBe('paid');
  });

  it('keeps cash on delivery pending, without a paid date', () => {
    const payment = buildPayment({ orders: [makeOrder()], userId: 'u1', method: 'cash-on-delivery', reference: 'MOCK-2', nowIso });
    expect(payment.status).toBe('pending');
    expect(payment.paidAt).toBeUndefined();
  });

  it('has no field for card data', () => {
    const payment = buildPayment({ orders: [makeOrder()], userId: 'u1', method: 'card', reference: 'MOCK-3', nowIso });
    expect(Object.keys(payment)).not.toContain('cardLast4');
    expect(PAYMENT_METHODS.map((option) => option.value)).toEqual(['card', 'wallet', 'cash-on-delivery']);
  });
});

describe('soldQuantities', () => {
  it('adds up the units of every product over all orders', () => {
    const first = makeOrder({ items: [{ productId: 'p1', quantity: 2 }, { productId: 'p2', quantity: 1 }] });
    const second = makeOrder({ id: 'o2', items: [{ productId: 'p1', quantity: 3 }] });
    expect([...soldQuantities([first, second])]).toEqual([['p1', 5], ['p2', 1]]);
    expect(soldQuantities([]).size).toBe(0);
  });
});

describe('orderChangesAfterPayment', () => {
  it('confirms the order, links the payment and adds to the history', () => {
    const changes = orderChangesAfterPayment(makeOrder(), 'pay1', 'u1', nowIso);
    expect(changes.status).toBe('confirmed');
    expect(changes.paymentId).toBe('pay1');
    expect(changes.statusHistory).toHaveLength(2);
    expect(changes.statusHistory?.[1]).toEqual({ status: 'confirmed', at: nowIso, byUserId: 'u1' });
  });
});
