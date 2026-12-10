// OWNER: Wadea (wadea) — tests of the rental deposit rules.
import { describe, expect, it } from 'vitest';
import type { Rental } from '@data/models/rental.model';
import { depositTargets, needsDeposit } from './rental-deposit.logic';

const rental = (changes: Partial<Rental> = {}): Rental => ({ id: 'r1', status: 'requested', depositAmount: 20, ...changes }) as Rental;

describe('needsDeposit', () => {
  it('is true for an open request with a deposit and no payment', () => {
    expect(needsDeposit(rental())).toBe(true);
    expect(needsDeposit(rental({ status: 'approved' }))).toBe(true);
  });

  it('is false when it is paid, has no deposit, or is not open any more', () => {
    expect(needsDeposit(rental({ paymentId: 'pay1' }))).toBe(false);
    expect(needsDeposit(rental({ depositAmount: 0 }))).toBe(false);
    for (const status of ['rejected', 'cancelled', 'delivered', 'returned'] as const) {
      expect(needsDeposit(rental({ status }))).toBe(false);
    }
  });
});

describe('depositTargets', () => {
  it('lists only the rentals that still need their deposit', () => {
    const list = [rental({ id: 'a' }), rental({ id: 'b', paymentId: 'pay1' }), rental({ id: 'c', status: 'cancelled' })];
    expect(depositTargets(list)).toEqual([{ type: 'rental', id: 'a' }]);
  });
});
