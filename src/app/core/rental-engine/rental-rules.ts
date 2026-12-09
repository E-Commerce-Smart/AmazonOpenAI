// OWNER: Wadea (wadea) — the RULES of renting, as plain functions (no Angular, easy to test).
// Pages never repeat these rules: they call checkRentalRequest(), lateFee(), earlyReturnRefund()...
// Decisions the team may change in ONE place (here):
//   - the late fee is charged per unit and per late day
//   - 'prorated' early return refunds the unused days, 'full-refund' refunds the whole rent cost, 'no-refund' refunds nothing
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import { availableQuantity, quoteRental, rentalDays, type RentalBlock, type RentalQuote } from './rental-engine';

const MS_PER_DAY = 86_400_000;
const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

function toTime(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

/** The date `days` days after (or before, when negative) the given date. Format YYYY-MM-DD. */
export function addDays(date: string, days: number): string {
  return new Date(toTime(date) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

function isValidDate(date: string): boolean {
  return DATE_FORMAT.test(date) && !Number.isNaN(toTime(date));
}

/** Every billed day of a rental: start date up to the day before the return day. */
function billedDays(startDate: string, endDate: string): string[] {
  const days: string[] = [];
  for (let day = startDate; toTime(day) < toTime(endDate); day = addDays(day, 1)) days.push(day);
  return days;
}

// ---------- Is this rental request allowed? ----------

/** The part of a product the rules need. */
export type RentableProduct = Pick<Product, 'offerType' | 'status' | 'quantity' | 'rentPriceDaily' | 'rentalTerms' | 'availability'>;

export interface RentalRequest {
  startDate: string;
  endDate: string;
  quantity: number;
  /** today as YYYY-MM-DD (given by the caller so the rules are easy to test) */
  today: string;
}

export interface RentalCheck {
  canRent: boolean;
  /** Messages written for the user. Empty when everything is fine. */
  problems: string[];
  /** Units free for these dates (0 when the dates are not valid). */
  availableUnits: number;
  /** The price breakdown, when the dates and the product allow a price. */
  quote: RentalQuote | null;
}

function checkProductCanBeRented(product: RentableProduct): string[] {
  const isRentable = product.offerType === 'rent' || product.offerType === 'both';
  if (!isRentable || product.status !== 'published' || !product.rentPriceDaily) return ['This product is not available for rent.'];
  return [];
}

function checkDates(product: RentableProduct, request: RentalRequest): string[] {
  const { startDate, endDate, today } = request;
  if (!isValidDate(startDate) || !isValidDate(endDate)) return ['Choose a start date and a return date.'];

  const problems: string[] = [];
  if (toTime(startDate) < toTime(today)) problems.push('The start date cannot be in the past.');
  if (toTime(endDate) <= toTime(startDate)) {
    problems.push('The return date must be after the start date.');
    return problems;
  }

  const days = rentalDays(startDate, endDate);
  const terms = product.rentalTerms;
  if (terms && days < terms.minDays) problems.push(`The minimum rental is ${terms.minDays} day(s).`);
  if (terms && days > terms.maxDays) problems.push(`The maximum rental is ${terms.maxDays} day(s).`);

  const lastBilledDay = addDays(endDate, -1);
  if (toTime(startDate) < toTime(product.availability.from) || toTime(lastBilledDay) > toTime(product.availability.to)) {
    problems.push(`This item can only be rented from ${product.availability.from} to ${product.availability.to}.`);
  }

  const blocked = billedDays(startDate, endDate).filter((day) => (product.availability.blockedDates ?? []).includes(day));
  if (blocked.length > 0) problems.push(`These days are not available: ${blocked.join(', ')}.`);
  return problems;
}

/**
 * Checks one rental request against the product and the rentals that already exist for it.
 * The page shows `problems` as they are and the `quote` when there are none.
 */
export function checkRentalRequest(product: RentableProduct, existingRentals: RentalBlock[], request: RentalRequest): RentalCheck {
  const productProblems = checkProductCanBeRented(product);
  if (productProblems.length > 0) return { canRent: false, problems: productProblems, availableUnits: 0, quote: null };

  const problems = checkDates(product, request);
  const datesAreFine = problems.length === 0;
  const availableUnits = datesAreFine ? availableQuantity(product.quantity, existingRentals, request.startDate, request.endDate) : 0;

  if (!Number.isInteger(request.quantity) || request.quantity < 1) {
    problems.push('Enter a quantity of 1 or more.');
  } else if (datesAreFine && availableUnits === 0) {
    problems.push('This item is not available on these dates.');
  } else if (datesAreFine && request.quantity > availableUnits) {
    problems.push(`Only ${availableUnits} available on these dates.`);
  }

  const quote = datesAreFine && request.quantity >= 1
    ? quoteRental({
        quantity: request.quantity,
        unitPriceDaily: product.rentPriceDaily ?? 0,
        startDate: request.startDate,
        endDate: request.endDate,
        deliveryFee: product.rentalTerms?.deliveryFee,
        depositAmount: product.rentalTerms?.depositAmount,
      })
    : null;
  return { canRent: problems.length === 0, problems, availableUnits, quote };
}

// ---------- Late fee and early return ----------

/** Fee for returning after the due date: late days x fee per day x units. Returning on time or early costs nothing. */
export function lateFee(input: { dueDate: string; returnedAt: string; lateFeePerDay: number; quantity: number }): number {
  const lateDays = rentalDays(input.dueDate, input.returnedAt);
  return Math.round(lateDays * input.lateFeePerDay * input.quantity * 1000) / 1000;
}

export type EarlyReturnPolicy = NonNullable<Product['rentalTerms']>['earlyReturnPolicy'];

/** How much rent is paid back when the equipment comes back before the return date. */
export function earlyReturnRefund(input: {
  startDate: string;
  endDate: string;
  returnDate: string;
  quantity: number;
  unitPriceDaily: number;
  policy: EarlyReturnPolicy;
}): number {
  const { startDate, endDate, returnDate, quantity, unitPriceDaily, policy } = input;
  const totalDays = rentalDays(startDate, endDate);
  const usedDays = Math.min(totalDays, Math.max(1, rentalDays(startDate, returnDate))); // the first day is always billed
  const unusedDays = totalDays - usedDays;

  if (policy === 'no-refund' || unusedDays === 0) return 0;
  const unusedCost = unusedDays * unitPriceDaily * quantity;
  const wholeCost = totalDays * unitPriceDaily * quantity;
  return Math.round((policy === 'full-refund' ? wholeCost : unusedCost) * 1000) / 1000;
}

// ---------- Status flow ----------

export type RentalStatus = Rental['status'];

/** Which status may follow which. The seller moves a rental forward; the customer may only cancel a requested one. */
export const RENTAL_STATUS_FLOW: Record<RentalStatus, RentalStatus[]> = {
  requested: ['approved', 'rejected', 'cancelled'],
  approved: ['delivered', 'cancelled'],
  rejected: [],
  delivered: ['active', 'returned'],
  active: ['returned', 'late'],
  late: ['returned'],
  returned: ['completed'],
  completed: [],
  cancelled: [],
};

export function canChangeStatus(from: RentalStatus, to: RentalStatus): boolean {
  return RENTAL_STATUS_FLOW[from].includes(to);
}

/** The customer can cancel only while the seller has not answered yet. */
export function canCustomerCancel(status: RentalStatus): boolean {
  return status === 'requested';
}

/** An admin may cancel only before the equipment leaves (requested or approved), the same flow as above. */
export function canAdminCancel(status: RentalStatus): boolean {
  return canChangeStatus(status, 'cancelled');
}

const MAX_CANCELLATION_REASON_LENGTH = 500;

/**
 * What to save when an admin cancels a rental: the new status, the reason, and one more line in the status history.
 * Throws when the status flow does not allow it or when the reason is empty (so a page can show the message).
 */
export function adminCancelChanges(
  rental: Pick<Rental, 'status' | 'statusHistory'>,
  reason: string,
  adminUserId: string,
  nowIso: string,
): Pick<Rental, 'status' | 'cancellationReason' | 'statusHistory'> {
  const cleanReason = reason.trim();
  if (cleanReason === '') throw new Error('Write a reason for the cancellation.');
  if (!canAdminCancel(rental.status)) throw new Error('This rental can no longer be cancelled.');
  return {
    status: 'cancelled',
    cancellationReason: cleanReason.slice(0, MAX_CANCELLATION_REASON_LENGTH),
    statusHistory: [...(rental.statusHistory ?? []), { status: 'cancelled', at: nowIso, byUserId: adminUserId }],
  };
}

// ---------- Which tab of "My Rentals"? ----------

export type RentalPhase = 'upcoming' | 'active' | 'past';

/** upcoming = has not started, active = is going on, past = finished, cancelled or rejected. */
export function rentalPhase(rental: Pick<Rental, 'startDate' | 'endDate' | 'status'>, today: string): RentalPhase {
  const isOver = ['returned', 'completed', 'cancelled', 'rejected'].includes(rental.status);
  if (isOver || toTime(rental.endDate) < toTime(today)) return 'past';
  if (toTime(rental.startDate) > toTime(today)) return 'upcoming';
  return 'active';
}
