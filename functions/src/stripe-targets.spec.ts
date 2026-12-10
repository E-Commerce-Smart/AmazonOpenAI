import { describe, expect, it } from 'vitest';
import { changesAfterPayment, toPayableItem } from './stripe-targets';

const ORDER_ROW = { userId: 'u1', orderNo: 'ORD-1', status: 'pending', totals: { total: 42.5, currency: 'JOD' } };
const RENTAL_ROW = { userId: 'u1', rentalNo: 'RN-1', status: 'requested', depositAmount: 20, currency: 'JOD' };

describe('toPayableItem', () => {
  it('reads the total of an order', () => {
    expect(toPayableItem('order', 'o1', ORDER_ROW)).toEqual({
      type: 'order', id: 'o1', userId: 'u1', label: 'Order ORD-1', amount: 42.5, currency: 'JOD', isPayable: true, paymentId: '',
    });
  });

  it('reads only the deposit of a rental', () => {
    const item = toPayableItem('rental', 'r1', RENTAL_ROW);
    expect(item?.amount).toBe(20);
    expect(item?.label).toBe('Rental deposit RN-1');
    expect(item?.isPayable).toBe(true);
  });

  it('says "not payable" when it was paid or has a wrong status', () => {
    expect(toPayableItem('order', 'o1', { ...ORDER_ROW, paymentId: 'p1' })?.isPayable).toBe(false);
    expect(toPayableItem('order', 'o1', { ...ORDER_ROW, paymentId: 'p1' })?.paymentId).toBe('p1');
    expect(toPayableItem('order', 'o1', { ...ORDER_ROW, status: 'cancelled' })?.isPayable).toBe(false);
    expect(toPayableItem('rental', 'r1', { ...RENTAL_ROW, status: 'rejected' })?.isPayable).toBe(false);
  });

  it('gives null for a missing row and survives a broken one', () => {
    expect(toPayableItem('order', 'o1', null)).toBeNull();
    expect(toPayableItem('order', 'o1', {})?.amount).toBe(0);
  });
});

describe('changesAfterPayment', () => {
  const NOW = '2026-12-10T10:00:00.000Z';

  it('confirms an order and adds to its history', () => {
    const changes = changesAfterPayment('order', { ...ORDER_ROW, statusHistory: [{ status: 'pending', at: 'x', byUserId: 'u1' }] }, 'cs_1', 'u1', NOW);
    expect(changes?.['status']).toBe('confirmed');
    expect(changes?.['paymentId']).toBe('cs_1');
    expect(changes?.['statusHistory']).toHaveLength(2);
  });

  it('only adds the payment to a rental', () => {
    expect(changesAfterPayment('rental', RENTAL_ROW, 'cs_1', 'u1', NOW)).toEqual({ paymentId: 'cs_1', updatedAt: NOW });
  });

  it('changes nothing when the row already has a payment', () => {
    expect(changesAfterPayment('order', { ...ORDER_ROW, paymentId: 'cs_0' }, 'cs_1', 'u1', NOW)).toBeNull();
    expect(changesAfterPayment('order', null, 'cs_1', 'u1', NOW)).toBeNull();
  });
});
