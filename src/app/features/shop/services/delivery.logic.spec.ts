// OWNER: Wadea (wadea) — tests of how the delivery choice becomes fees and shipments.
import { describe, expect, it } from 'vitest';
import { deliveriesFor } from './delivery.logic';

const delivery = (price: number) => ({ method: 'delivery' as const, price, shipping: null });
const pickup = { method: 'pickup' as const, price: 0, shipping: null };

describe('deliveriesFor', () => {
  it('gives pick-up no fee and no shipment, for every order', () => {
    expect(deliveriesFor(pickup, [2, 3])).toEqual([{ fee: 0, shipping: null }, { fee: 0, shipping: null }]);
  });

  it('gives one order the whole price and an Aramex shipment with that price', () => {
    const [only] = deliveriesFor(delivery(2.5), [2]);
    expect(only.fee).toBe(2.5);
    expect(only.shipping).toMatchObject({ carrier: 'aramex', price: 2.5, status: 'created' });
    expect(only.shipping?.trackingNo).toMatch(/^AWB\d{10}$/);
  });

  it('shares the price between the orders by weight, and the fees add up to the price', () => {
    const fees = deliveriesFor(delivery(5), [1, 3]).map((item) => item.fee);
    expect(fees).toEqual([1.25, 3.75]);
  });

  it('gives the rounding rest to the last order', () => {
    const fees = deliveriesFor(delivery(5), [1, 1, 1]).map((item) => item.fee);
    expect(fees).toEqual([1.667, 1.667, 1.666]);
    expect(fees.reduce((sum, fee) => sum + fee, 0)).toBeCloseTo(5, 6);
  });

  it('gives every order its own tracking number', () => {
    const [first, second] = deliveriesFor(delivery(5), [1, 1]);
    expect(first.shipping?.trackingNo).not.toBe(second.shipping?.trackingNo);
  });
});
