// OWNER: Wadea (wadea) — tests of the My Rentals logic.
import type { Rental } from '@data/models/rental.model';
import { canCancel, canReturnEarly, cancelChanges, earlyReturnChanges, earlyReturnPreview, filterRentals } from './my-rentals.logic';

const TODAY = '2026-12-22';

function makeRental(changes: Partial<Rental> = {}): Rental {
  return {
    id: 'r1',
    rentalNo: 'RN-1',
    userId: 'u1',
    companyId: 'c1',
    productId: 'p1',
    product: { name: 'Chair', imageUrl: '' },
    quantity: 2,
    startDate: '2026-12-20',
    endDate: '2026-12-25', // 5 days
    days: 5,
    unitPriceDaily: 10,
    rentCost: 100,
    deliveryFee: 0,
    depositAmount: 0,
    totalDue: 100,
    currency: 'JOD',
    status: 'active',
    delivery: { address: { recipientName: 'Sami', phone: '0791234567', line1: 'Street 1', city: 'Amman' } },
    return: { dueDate: '2026-12-25', earlyReturn: false },
    statusHistory: [{ status: 'requested', at: '2026-12-01T10:00:00.000Z', byUserId: 'u1' }],
    createdAt: '',
    updatedAt: '',
    ...changes,
  } as Rental;
}

describe('filterRentals', () => {
  const active = makeRental({ id: 'a', status: 'active' });
  const upcoming = makeRental({ id: 'u', status: 'approved', startDate: '2026-12-30', endDate: '2027-01-02' });
  const past = makeRental({ id: 'p', status: 'completed', startDate: '2026-11-01', endDate: '2026-11-03' });
  const all = [past, active, upcoming];

  it('"all" shows everything, newest start date first', () => {
    expect(filterRentals(all, 'all', TODAY).map((rental) => rental.id)).toEqual(['u', 'a', 'p']);
  });

  it('each tab shows its own rentals', () => {
    expect(filterRentals(all, 'active', TODAY).map((rental) => rental.id)).toEqual(['a']);
    expect(filterRentals(all, 'upcoming', TODAY).map((rental) => rental.id)).toEqual(['u']);
    expect(filterRentals(all, 'past', TODAY).map((rental) => rental.id)).toEqual(['p']);
  });

  it('does not change the list it was given', () => {
    filterRentals(all, 'all', TODAY);
    expect(all.map((rental) => rental.id)).toEqual(['p', 'a', 'u']);
  });
});

describe('cancel', () => {
  it('only a requested rental can be cancelled', () => {
    expect(canCancel(makeRental({ status: 'requested' }))).toBe(true);
    expect(canCancel(makeRental({ status: 'approved' }))).toBe(false);
  });

  it('cancelChanges sets the status and adds a history line', () => {
    const changes = cancelChanges(makeRental({ status: 'requested' }), 'u1', '2026-12-22T09:00:00.000Z');
    expect(changes.status).toBe('cancelled');
    expect(changes.statusHistory.at(-1)).toEqual({ status: 'cancelled', at: '2026-12-22T09:00:00.000Z', byUserId: 'u1' });
    expect(changes.statusHistory).toHaveLength(2);
  });

  it('refuses to cancel a rental that was already approved', () => {
    expect(() => cancelChanges(makeRental({ status: 'approved' }), 'u1', 'now')).toThrow('can no longer be cancelled');
  });
});

describe('early return', () => {
  it('is possible only with the equipment at the customer and before the return day', () => {
    expect(canReturnEarly(makeRental({ status: 'active' }), TODAY)).toBe(true);
    expect(canReturnEarly(makeRental({ status: 'delivered' }), TODAY)).toBe(true);
    expect(canReturnEarly(makeRental({ status: 'requested' }), TODAY)).toBe(false);
    expect(canReturnEarly(makeRental({ status: 'late' }), TODAY)).toBe(false);
    expect(canReturnEarly(makeRental({ status: 'active' }), '2026-12-25')).toBe(false);
  });

  it('the preview follows the policy of the engine (prorated: 3 unused days x 10 x 2 = 60)', () => {
    const rental = makeRental();
    expect(earlyReturnPreview(rental, 'prorated', TODAY)).toBe(60); // used 2 days (20-22), 3 unused
    expect(earlyReturnPreview(rental, 'no-refund', TODAY)).toBe(0);
    expect(earlyReturnPreview(rental, 'full-refund', TODAY)).toBe(100);
  });

  it('earlyReturnChanges marks the rental returned with the refund and keeps the old return data', () => {
    const changes = earlyReturnChanges(makeRental(), { policy: 'prorated', today: TODAY, userId: 'u1', nowIso: '2026-12-22T09:00:00.000Z' });
    expect(changes.status).toBe('returned');
    expect(changes.return).toEqual({ dueDate: '2026-12-25', returnedAt: TODAY, earlyReturn: true, refundAmount: 60 });
    expect(changes.statusHistory.at(-1)?.status).toBe('returned');
  });

  it('refuses an early return that is not allowed', () => {
    expect(() => earlyReturnChanges(makeRental({ status: 'requested' }), { policy: 'prorated', today: TODAY, userId: 'u1', nowIso: 'now' })).toThrow('cannot be returned early');
  });
});
