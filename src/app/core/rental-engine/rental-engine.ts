// OWNER: Wadea (wadea) — pure rental maths (no Angular, easy to unit test). Used by product details, cart,
// checkout, seller dashboard and the AI rental/availability assistants.
//
// DAY COUNTING RULE (confirm with the team): dates are `YYYY-MM-DD`; the END date is the RETURN day and is NOT billed.
//   2026-12-20 -> 2026-12-23  =  3 rental days.   Minimum 1 day.

const MS_DAY = 86_400_000;
const toUtc = (d: string) => Date.parse(`${d}T00:00:00Z`);

export function rentalDays(startDate: string, endDate: string): number {
  const days = Math.round((toUtc(endDate) - toUtc(startDate)) / MS_DAY);
  return Number.isFinite(days) ? Math.max(0, days) : 0;
}

export interface RentalQuote { days: number; rentCost: number; deliveryFee: number; depositAmount: number; totalDue: number; }

/** 10 chairs x 2 JOD x 3 days = 60 JOD rent. Deposit is refundable but is part of the amount due now. */
export function quoteRental(opts: { quantity: number; unitPriceDaily: number; startDate: string; endDate: string; deliveryFee?: number; depositAmount?: number }): RentalQuote {
  const days = rentalDays(opts.startDate, opts.endDate);
  const rentCost = round3(opts.quantity * opts.unitPriceDaily * days);
  const deliveryFee = opts.deliveryFee ?? 0;
  const depositAmount = opts.depositAmount ?? 0;
  return { days, rentCost, deliveryFee, depositAmount, totalDue: round3(rentCost + deliveryFee + depositAmount) };
}

/** Half-open ranges [start, end): back-to-back rentals (end == next start) do NOT overlap. */
export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return toUtc(aStart) < toUtc(bEnd) && toUtc(bStart) < toUtc(aEnd);
}

export interface RentalBlock { quantity: number; startDate: string; endDate: string; status: string; }
/** Statuses that hold stock. */
export const STOCK_HOLDING_STATUSES = ['approved', 'delivered', 'active', 'late'] as const;

/**
 * Units still free for [startDate, endDate). Worst case = the day with the most overlapping units.
 * `total - sold` is what exists; subtract the peak overlapping rented quantity.
 */
export function availableQuantity(product: { total: number; sold: number }, rentals: RentalBlock[], startDate: string, endDate: string): number {
  const blocks = rentals.filter((r) => (STOCK_HOLDING_STATUSES as readonly string[]).includes(r.status) && rangesOverlap(startDate, endDate, r.startDate, r.endDate));
  let peak = 0;
  for (let t = toUtc(startDate); t < toUtc(endDate); t += MS_DAY) {
    const day = blocks.filter((r) => toUtc(r.startDate) <= t && t < toUtc(r.endDate)).reduce((s, r) => s + r.quantity, 0);
    peak = Math.max(peak, day);
  }
  return Math.max(0, product.total - product.sold - peak);
}

const round3 = (n: number) => Math.round(n * 1000) / 1000; // JOD has 3 decimals
