// OWNER: Wadea (wadea) — tests of the rental rules.
import {
  addDays,
  adminCancelChanges,
  canAdminCancel,
  canChangeStatus,
  canCustomerCancel,
  checkRentalRequest,
  earlyReturnRefund,
  lateFee,
  rentalPhase,
  type RentableProduct,
} from './index';

const TODAY = '2026-12-10';

function makeProduct(changes: Partial<RentableProduct> = {}): RentableProduct {
  return {
    offerType: 'rent',
    status: 'published',
    quantity: { total: 10, sold: 0 },
    rentPriceDaily: 10,
    rentalTerms: {
      minDays: 1,
      maxDays: 14,
      depositAmount: 20,
      deliveryFee: 5,
      lateFeePerDay: 4,
      earlyReturnPolicy: 'prorated',
      cancellationPolicy: 'Free until approved',
    },
    availability: { from: '2026-12-01', to: '2027-03-31', blockedDates: [] },
    ...changes,
  };
}

const request = { startDate: '2026-12-20', endDate: '2026-12-23', quantity: 2, today: TODAY };

describe('addDays', () => {
  it('moves a date forward and backward, also over month ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-12-20', -1)).toBe('2026-12-19');
  });
});

describe('checkRentalRequest', () => {
  it('task example: 20 -> 23 Dec, quantity 2, 10 per day = 3 days and 60 JOD rent', () => {
    const check = checkRentalRequest(makeProduct(), [], request);
    expect(check.canRent).toBe(true);
    expect(check.problems).toEqual([]);
    expect(check.quote).toMatchObject({ days: 3, rentCost: 60, deliveryFee: 5, depositAmount: 20, totalDue: 85 });
    expect(check.availableUnits).toBe(10);
  });

  it('a product that is only for sale, hidden or without a rent price cannot be rented', () => {
    for (const changes of [{ offerType: 'sale' as const }, { status: 'hidden' as const }, { rentPriceDaily: undefined }]) {
      const check = checkRentalRequest(makeProduct(changes), [], request);
      expect(check.canRent).toBe(false);
      expect(check.problems).toEqual(['This product is not available for rent.']);
    }
  });

  it('asks for dates when they are missing or not real dates', () => {
    expect(checkRentalRequest(makeProduct(), [], { ...request, startDate: '' }).problems).toEqual(['Choose a start date and a return date.']);
    expect(checkRentalRequest(makeProduct(), [], { ...request, endDate: '2026-13-45' }).problems).toEqual(['Choose a start date and a return date.']);
  });

  it('refuses a start date in the past and a return date that is not after the start', () => {
    expect(checkRentalRequest(makeProduct(), [], { ...request, startDate: '2026-12-09' }).problems).toContain('The start date cannot be in the past.');
    expect(checkRentalRequest(makeProduct(), [], { ...request, endDate: '2026-12-20' }).problems).toContain('The return date must be after the start date.');
  });

  it('keeps to the minimum and maximum days of the product', () => {
    const product = makeProduct();
    product.rentalTerms = { ...product.rentalTerms!, minDays: 2, maxDays: 5 };
    expect(checkRentalRequest(product, [], { ...request, endDate: '2026-12-21' }).problems).toEqual(['The minimum rental is 2 day(s).']);
    expect(checkRentalRequest(product, [], { ...request, endDate: '2026-12-30' }).problems).toEqual(['The maximum rental is 5 day(s).']);
  });

  it('refuses dates outside the days the item is offered, but allows returning on the day after the last day', () => {
    const product = makeProduct({ availability: { from: '2026-12-15', to: '2026-12-24', blockedDates: [] } });
    expect(checkRentalRequest(product, [], { ...request, startDate: '2026-12-14', endDate: '2026-12-16' }).problems[0]).toMatch(/can only be rented from/);
    expect(checkRentalRequest(product, [], { ...request, endDate: '2026-12-25' }).canRent).toBe(true); // last billed day is the 24th
    expect(checkRentalRequest(product, [], { ...request, endDate: '2026-12-26' }).canRent).toBe(false);
  });

  it('names the blocked days inside the rental, but not the return day', () => {
    const product = makeProduct({ availability: { from: '2026-12-01', to: '2027-03-31', blockedDates: ['2026-12-21', '2026-12-23'] } });
    expect(checkRentalRequest(product, [], request).problems).toEqual(['These days are not available: 2026-12-21.']);
  });

  it('subtracts rentals that hold stock and says how many are left', () => {
    const rentals = [{ quantity: 9, startDate: '2026-12-21', endDate: '2026-12-22', status: 'approved' }];
    const check = checkRentalRequest(makeProduct(), rentals, request);
    expect(check.availableUnits).toBe(1);
    expect(check.problems).toEqual(['Only 1 available on these dates.']);
    expect(check.canRent).toBe(false);
  });

  it('says "not available" when every unit is taken, and ignores requested or cancelled rentals', () => {
    const taken = [{ quantity: 10, startDate: '2026-12-19', endDate: '2026-12-24', status: 'active' }];
    expect(checkRentalRequest(makeProduct(), taken, request).problems).toEqual(['This item is not available on these dates.']);
    const notHolding = [{ quantity: 10, startDate: '2026-12-19', endDate: '2026-12-24', status: 'requested' }];
    expect(checkRentalRequest(makeProduct(), notHolding, request).canRent).toBe(true);
  });

  it('refuses a quantity below 1 or with decimals', () => {
    expect(checkRentalRequest(makeProduct(), [], { ...request, quantity: 0 }).problems).toEqual(['Enter a quantity of 1 or more.']);
    expect(checkRentalRequest(makeProduct(), [], { ...request, quantity: 1.5 }).canRent).toBe(false);
  });

  it('works for a product without rental terms (no fees)', () => {
    const check = checkRentalRequest(makeProduct({ rentalTerms: undefined }), [], request);
    expect(check.quote).toMatchObject({ rentCost: 60, deliveryFee: 0, depositAmount: 0, totalDue: 60 });
  });
});

describe('lateFee', () => {
  it('charges late days x fee per day x units', () => {
    expect(lateFee({ dueDate: '2026-12-23', returnedAt: '2026-12-25', lateFeePerDay: 4, quantity: 2 })).toBe(16);
  });
  it('is zero on time or early', () => {
    expect(lateFee({ dueDate: '2026-12-23', returnedAt: '2026-12-23', lateFeePerDay: 4, quantity: 2 })).toBe(0);
    expect(lateFee({ dueDate: '2026-12-23', returnedAt: '2026-12-21', lateFeePerDay: 4, quantity: 2 })).toBe(0);
  });
});

describe('earlyReturnRefund', () => {
  const rental = { startDate: '2026-12-20', endDate: '2026-12-25', quantity: 2, unitPriceDaily: 10 }; // 5 days = 100 JOD

  it('prorated: pays back the unused days', () => {
    expect(earlyReturnRefund({ ...rental, returnDate: '2026-12-22', policy: 'prorated' })).toBe(60); // 3 unused days x 10 x 2
  });
  it('no-refund pays back nothing', () => {
    expect(earlyReturnRefund({ ...rental, returnDate: '2026-12-22', policy: 'no-refund' })).toBe(0);
  });
  it('full-refund pays back the whole rent cost', () => {
    expect(earlyReturnRefund({ ...rental, returnDate: '2026-12-22', policy: 'full-refund' })).toBe(100);
  });
  it('returning on the return day (or later) refunds nothing', () => {
    expect(earlyReturnRefund({ ...rental, returnDate: '2026-12-25', policy: 'prorated' })).toBe(0);
    expect(earlyReturnRefund({ ...rental, returnDate: '2026-12-28', policy: 'full-refund' })).toBe(0);
  });
  it('the first day is always billed, even when the equipment comes back the same day', () => {
    expect(earlyReturnRefund({ ...rental, returnDate: '2026-12-20', policy: 'prorated' })).toBe(80); // 4 unused days
  });
});

describe('status flow', () => {
  it('moves forward step by step', () => {
    expect(canChangeStatus('requested', 'approved')).toBe(true);
    expect(canChangeStatus('active', 'late')).toBe(true);
    expect(canChangeStatus('late', 'returned')).toBe(true);
  });
  it('does not skip steps or go back', () => {
    expect(canChangeStatus('requested', 'active')).toBe(false);
    expect(canChangeStatus('returned', 'active')).toBe(false);
    expect(canChangeStatus('completed', 'requested')).toBe(false);
    expect(canChangeStatus('cancelled', 'approved')).toBe(false);
  });
  it('the customer can cancel only a requested rental', () => {
    expect(canCustomerCancel('requested')).toBe(true);
    expect(canCustomerCancel('approved')).toBe(false);
  });
});

describe('rentalPhase', () => {
  it('upcoming, active and past', () => {
    expect(rentalPhase({ startDate: '2026-12-20', endDate: '2026-12-23', status: 'approved' }, TODAY)).toBe('upcoming');
    expect(rentalPhase({ startDate: '2026-12-08', endDate: '2026-12-12', status: 'active' }, TODAY)).toBe('active');
    expect(rentalPhase({ startDate: '2026-12-01', endDate: '2026-12-05', status: 'active' }, TODAY)).toBe('past');
  });
  it('finished, cancelled and rejected rentals are always past', () => {
    for (const status of ['returned', 'completed', 'cancelled', 'rejected'] as const) {
      expect(rentalPhase({ startDate: '2026-12-20', endDate: '2026-12-23', status }, TODAY)).toBe('past');
    }
  });
});

describe('admin cancellation', () => {
  const requested = { status: 'requested' as const, statusHistory: [{ status: 'requested', at: '2026-12-01T09:00:00.000Z', byUserId: 'u1' }] };

  it('may cancel a requested or approved rental only', () => {
    expect(canAdminCancel('requested')).toBe(true);
    expect(canAdminCancel('approved')).toBe(true);
    for (const status of ['rejected', 'delivered', 'active', 'late', 'returned', 'completed', 'cancelled'] as const) expect(canAdminCancel(status)).toBe(false);
  });

  it('saves the reason and adds a status history line', () => {
    const changes = adminCancelChanges(requested, '  Company is closed  ', 'admin1', '2026-12-02T10:00:00.000Z');
    expect(changes.status).toBe('cancelled');
    expect(changes.cancellationReason).toBe('Company is closed');
    expect(changes.statusHistory).toHaveLength(2);
    expect(changes.statusHistory[1]).toEqual({ status: 'cancelled', at: '2026-12-02T10:00:00.000Z', byUserId: 'admin1' });
  });

  it('works when the database dropped an empty history', () => {
    const changes = adminCancelChanges({ status: 'approved' } as never, 'Reason', 'admin1', '2026-12-02T10:00:00.000Z');
    expect(changes.statusHistory).toHaveLength(1);
  });

  it('refuses an empty reason or a rental that already left', () => {
    expect(() => adminCancelChanges(requested, '   ', 'admin1', 'now')).toThrow('reason');
    expect(() => adminCancelChanges({ status: 'active', statusHistory: [] }, 'Reason', 'admin1', 'now')).toThrow('no longer');
  });
});
