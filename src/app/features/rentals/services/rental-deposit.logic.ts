// OWNER: Wadea (wadea) — rules of the rental DEPOSIT paid by card through Stripe (no Angular, easy to unit test).
import type { Rental } from '@data/models/rental.model';

/** After Stripe, the webhook marks the rental as paid a few seconds later: the page asks again every 2 seconds, at most 10 times. */
export const DEPOSIT_POLL_INTERVAL_MS = 2000;
export const DEPOSIT_MAX_POLLS = 10;

/** The deposit is still to be paid: the request is open, a deposit is due and no payment is saved yet. */
export function needsDeposit(rental: Rental): boolean {
  const isOpen = rental.status === 'requested' || rental.status === 'approved';
  return isOpen && rental.depositAmount > 0 && !rental.paymentId;
}

/** What Stripe must charge: only the rentals that still need their deposit. */
export function depositTargets(rentals: Rental[]): Array<{ type: 'rental'; id: string }> {
  return rentals.filter(needsDeposit).map((rental) => ({ type: 'rental' as const, id: rental.id }));
}
