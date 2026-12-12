// OWNER: Wadea (wadea) — reads the rental choice from a link such as /rentals/details/p1?start=2026-12-20&end=2026-12-23&quantity=2
// The AI Availability Assistant sends `start` and `end`; the product page sends `startDate` and `endDate`.
// Both names work, so the customer never picks the dates twice. Only values that look right are used.
import type { RentalChoice } from './rental-cart.service';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS_FROM_LINK = 365;

export function choiceFromQuery(query: { get(name: string): string | null }): Partial<RentalChoice> {
  const startDate = query.get('start') ?? query.get('startDate') ?? '';
  const endDate = query.get('end') ?? query.get('endDate') ?? '';
  const quantity = Number(query.get('quantity'));
  return {
    ...(DATE_PATTERN.test(startDate) ? { startDate } : {}),
    ...(DATE_PATTERN.test(endDate) ? { endDate } : {}),
    ...(Number.isInteger(quantity) && quantity >= 1 ? { quantity } : {}),
  };
}

/** The number of rental days a link asks for (for example from the AI Rental Advisor), or 0 when there is none. */
export function daysFromQuery(query: { get(name: string): string | null }): number {
  const days = Number(query.get('days'));
  const isGoodNumber = Number.isInteger(days) && days >= 1 && days <= MAX_DAYS_FROM_LINK;
  return isGoodNumber ? days : 0;
}
