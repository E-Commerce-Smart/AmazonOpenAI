// OWNER: Wadea (wadea) — the maths of the AI Availability Assistant (no Angular, easy to unit test).
// Availability and alternatives are calculated HERE with the rental engine. The AI never says what is free.
import { addDays, checkRentalRequest, rentalDays, type RentalBlock, type RentalCheck } from '@core/rental-engine';
import type { Product } from '@data/models/product.model';

export const MAX_DATE_SHIFT_DAYS = 14;
export const MAX_DATE_OPTIONS = 3;
export const MAX_SIMILAR_PRODUCTS = 3;

export interface AvailabilityRequest {
  startDate: string;
  endDate: string;
  quantity: number;
  today: string;
}

/** A product together with its rentals (the rentals decide how many units are free). */
export interface Candidate {
  product: Product;
  rentals: RentalBlock[];
}

export interface DateOption {
  startDate: string;
  endDate: string;
  availableUnits: number;
}

export interface SimilarOption {
  product: Product;
  availableUnits: number;
  /** Rent for the requested dates, or null when the engine has no price. */
  rentCost: number | null;
}

/** The requested product has some free units and another company can give the rest. */
export interface SplitOption {
  firstUnits: number;
  second: SimilarOption;
  secondUnits: number;
}

export interface AvailabilityResult {
  check: RentalCheck;
  isAvailable: boolean;
  dateOptions: DateOption[];
  similarOptions: SimilarOption[];
  splitOption: SplitOption | null;
}

export function checkCandidate(candidate: Candidate, request: AvailabilityRequest): RentalCheck {
  return checkRentalRequest(candidate.product, candidate.rentals, request);
}

/** The same number of days, moved a little earlier or later (the nearest moves first). Only dates the engine accepts. */
export function nearbyDateOptions(candidate: Candidate, request: AvailabilityRequest): DateOption[] {
  const length = rentalDays(request.startDate, request.endDate);
  const options: DateOption[] = [];
  for (let shift = 1; shift <= MAX_DATE_SHIFT_DAYS && options.length < MAX_DATE_OPTIONS; shift++) {
    for (const offset of [shift, -shift]) {
      const startDate = addDays(request.startDate, offset);
      const endDate = addDays(startDate, length);
      const check = checkCandidate(candidate, { ...request, startDate, endDate });
      if (check.canRent && options.length < MAX_DATE_OPTIONS) options.push({ startDate, endDate, availableUnits: check.availableUnits });
    }
  }
  return options;
}

function isOtherRentableProduct(requested: Product, other: Product): boolean {
  return other.id !== requested.id && other.categoryId === requested.categoryId;
}

/** Products of the same category that can be rented for the same dates and quantity. */
export function similarOptions(requested: Product, candidates: Candidate[], request: AvailabilityRequest): SimilarOption[] {
  return candidates
    .filter((candidate) => isOtherRentableProduct(requested, candidate.product))
    .map((candidate) => ({ candidate, check: checkCandidate(candidate, request) }))
    .filter(({ check }) => check.canRent)
    .map(({ candidate, check }) => ({ product: candidate.product, availableUnits: check.availableUnits, rentCost: check.quote?.rentCost ?? null }))
    .slice(0, MAX_SIMILAR_PRODUCTS);
}

/**
 * Splits the order: some units from the requested product and the rest from another company.
 * Only when the requested product has some free units but not enough.
 */
export function splitOption(requested: Candidate, candidates: Candidate[], request: AvailabilityRequest): SplitOption | null {
  const firstCheck = checkCandidate(requested, { ...request, quantity: 1 });
  const firstUnits = firstCheck.canRent ? firstCheck.availableUnits : 0;
  if (firstUnits === 0 || firstUnits >= request.quantity) return null;

  const missingUnits = request.quantity - firstUnits;
  const otherCompanies = candidates.filter(({ product }) => product.companyId !== requested.product.companyId);
  const [second] = similarOptions(requested.product, otherCompanies, { ...request, quantity: missingUnits });
  return second ? { firstUnits, second, secondUnits: missingUnits } : null;
}

/** Everything the page shows. Alternatives are only calculated when the product is not available. */
export function analyse(requested: Candidate, candidates: Candidate[], request: AvailabilityRequest): AvailabilityResult {
  const check = checkCandidate(requested, request);
  if (check.canRent) return { check, isAvailable: true, dateOptions: [], similarOptions: [], splitOption: null };
  return {
    check,
    isAvailable: false,
    dateOptions: nearbyDateOptions(requested, request),
    similarOptions: similarOptions(requested.product, candidates, request),
    splitOption: splitOption(requested, candidates, request),
  };
}

/** The link of "Rent this instead": the rental page opens with the dates already filled in. */
export function rentalLinkQuery(startDate: string, endDate: string, quantity: number): Record<string, string | number> {
  return { start: startDate, end: endDate, quantity };
}

/** A sentence written by code, shown when the AI is not available. It only repeats what the engine said. */
export function fallbackMessage(result: AvailabilityResult, productName: string): string {
  if (result.isAvailable) return `${productName} is available for these dates (${result.check.availableUnits} unit(s) free).`;
  const hasAlternatives = result.dateOptions.length + result.similarOptions.length > 0 || result.splitOption !== null;
  return hasAlternatives
    ? `${productName} is not available as requested, but there are alternatives below.`
    : `${productName} is not available as requested and we found no alternative nearby.`;
}
