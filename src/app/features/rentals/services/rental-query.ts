// OWNER: Wadea (wadea) — reads the rental choice from a link such as /rentals/details/p1?start=2026-12-20&end=2026-12-23&quantity=2
// (the AI Availability Assistant sends customers here). Only values that look right are used.
import type { RentalChoice } from './rental-cart.service';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function choiceFromQuery(query: { get(name: string): string | null }): Partial<RentalChoice> {
  const startDate = query.get('start') ?? '';
  const endDate = query.get('end') ?? '';
  const quantity = Number(query.get('quantity'));
  return {
    ...(DATE_PATTERN.test(startDate) ? { startDate } : {}),
    ...(DATE_PATTERN.test(endDate) ? { endDate } : {}),
    ...(Number.isInteger(quantity) && quantity >= 1 ? { quantity } : {}),
  };
}
