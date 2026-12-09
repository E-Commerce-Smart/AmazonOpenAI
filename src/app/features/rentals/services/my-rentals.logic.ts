// OWNER: Wadea (wadea) — small plain functions for the "My Rentals" page (easy to test, no Angular).
import { canChangeStatus, canCustomerCancel, earlyReturnRefund, rentalPhase, type EarlyReturnPolicy } from '@core/rental-engine';
import type { Rental } from '@data/models/rental.model';

export type RentalFilter = 'all' | 'active' | 'upcoming' | 'past';

export const RENTAL_FILTERS: RentalFilter[] = ['all', 'active', 'upcoming', 'past'];

/** The rentals of one tab, the newest start date first. */
export function filterRentals(rentals: Rental[], filter: RentalFilter, today: string): Rental[] {
  const wanted = filter === 'all' ? rentals : rentals.filter((rental) => rentalPhase(rental, today) === filter);
  return [...wanted].sort((first, second) => second.startDate.localeCompare(first.startDate));
}

/** The customer can send equipment back early only while he has it and the return day is still ahead. */
export function canReturnEarly(rental: Rental, today: string): boolean {
  const customerHasTheEquipment = rental.status === 'delivered' || rental.status === 'active';
  return customerHasTheEquipment && today < rental.endDate;
}

export function canCancel(rental: Rental): boolean {
  return canCustomerCancel(rental.status);
}

/** What changes in the database when the customer cancels a requested rental. */
export function cancelChanges(rental: Rental, userId: string, nowIso: string): Pick<Rental, 'status' | 'statusHistory'> {
  if (!canCancel(rental) || !canChangeStatus(rental.status, 'cancelled')) throw new Error('This rental can no longer be cancelled.');
  return { status: 'cancelled', statusHistory: [...(rental.statusHistory ?? []), { status: 'cancelled', at: nowIso, byUserId: userId }] };
}

/** How much rent comes back when the equipment is returned today (the rental engine knows the policies). */
export function earlyReturnPreview(rental: Rental, policy: EarlyReturnPolicy, today: string): number {
  return earlyReturnRefund({
    startDate: rental.startDate,
    endDate: rental.endDate,
    returnDate: today,
    quantity: rental.quantity,
    unitPriceDaily: rental.unitPriceDaily,
    policy,
  });
}

/** What changes in the database when the customer returns the equipment early. */
export function earlyReturnChanges(
  rental: Rental,
  input: { policy: EarlyReturnPolicy; today: string; userId: string; nowIso: string },
): Pick<Rental, 'status' | 'return' | 'statusHistory'> {
  if (!canReturnEarly(rental, input.today) || !canChangeStatus(rental.status, 'returned')) throw new Error('This rental cannot be returned early.');
  return {
    status: 'returned',
    return: {
      ...rental.return,
      returnedAt: input.today,
      earlyReturn: true,
      refundAmount: earlyReturnPreview(rental, input.policy, input.today),
    },
    statusHistory: [...(rental.statusHistory ?? []), { status: 'returned', at: input.nowIso, byUserId: input.userId }],
  };
}
