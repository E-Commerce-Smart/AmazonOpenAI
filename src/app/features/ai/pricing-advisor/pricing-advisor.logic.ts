// The maths of the AI Dynamic Pricing Advisor (no Angular, easy to unit test).
// The statistics and the limits of a price are calculated HERE. The AI only suggests; the company decides.
import { addDays, rentalDays } from '@core/rental-engine';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';

/** The statistics look at the last 90 days. */
export const STATS_DAYS = 90;
/** A suggested price may differ from the current price by at most this part (30 %), so a bad answer cannot do harm. */
export const MAX_PRICE_CHANGE = 0.3;

/** Rentals that were really on (not waiting, not refused, not cancelled). */
const COUNTED_STATUSES: Array<Rental['status']> = ['approved', 'delivered', 'active', 'late', 'returned', 'completed'];

export interface ProductStats {
  rentalsInPeriod: number;
  /** Units x days that were rented in the period. */
  unitDaysRented: number;
  occupancyPercent: number;
  unitsInStock: number;
  soldUnits: number;
  currentSalePrice: number | null;
  currentRentPriceDaily: number | null;
}

export interface PriceSuggestion {
  suggestedSalePrice: number | null;
  suggestedRentPriceDaily: number | null;
  demandLevel: 'high' | 'moderate' | 'low' | 'insufficient';
  confidence: 'high' | 'medium' | 'low';
  demandAssessment: string;
  reason: string;
  factors: string[];
  expectedEffect: string;
  nextStep: string;
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;
const later = (first: string, second: string): string => (first > second ? first : second);
const earlier = (first: string, second: string): string => (first < second ? first : second);

/** Days of the rental that fall inside [windowStart, windowEnd). The return day is not billed. */
export function daysInWindow(rental: Pick<Rental, 'startDate' | 'endDate'>, windowStart: string, windowEnd: string): number {
  const from = later(rental.startDate, windowStart);
  const to = earlier(rental.endDate, windowEnd);
  return to > from ? rentalDays(from, to) : 0;
}

export function statsFor(product: Product, rentals: Rental[], today: string): ProductStats {
  const windowStart = addDays(today, -STATS_DAYS);
  const counted = rentals
    .filter((rental) => COUNTED_STATUSES.includes(rental.status))
    .map((rental) => ({ rental, days: daysInWindow(rental, windowStart, today) }))
    .filter(({ days }) => days > 0);

  const unitDaysRented = counted.reduce((sum, { rental, days }) => sum + days * rental.quantity, 0);
  const unitsInStock = Math.max(0, product.quantity.total - product.quantity.sold);
  const availableUnitDays = unitsInStock * STATS_DAYS;
  const occupancy = availableUnitDays > 0 ? (unitDaysRented / availableUnitDays) * 100 : 0;

  return {
    rentalsInPeriod: counted.length,
    unitDaysRented,
    occupancyPercent: Math.min(100, Math.round(occupancy * 10) / 10),
    unitsInStock,
    soldUnits: product.quantity.sold,
    currentSalePrice: product.offerType !== 'rent' ? (product.salePrice ?? null) : null,
    currentRentPriceDaily: product.offerType !== 'sale' ? (product.rentPriceDaily ?? null) : null,
  };
}

/** A suggested price is only used when the product has that kind of price. It stays within 30 % of the current price. */
export function limitPrice(current: number | null, suggested: number | null): number | null {
  if (current === null || current <= 0 || suggested === null || !Number.isFinite(suggested)) return null;
  const lowest = current * (1 - MAX_PRICE_CHANGE);
  const highest = current * (1 + MAX_PRICE_CHANGE);
  return round3(Math.min(Math.max(suggested, lowest), highest));
}

/** Cleans the answer of the AI: prices are limited, and a price equal to the current one is not a suggestion. */
export function cleanSuggestion(raw: PriceSuggestion, stats: ProductStats): PriceSuggestion {
  const sale = limitPrice(stats.currentSalePrice, raw.suggestedSalePrice);
  const rent = limitPrice(stats.currentRentPriceDaily, raw.suggestedRentPriceDaily);
  return {
    ...raw,
    suggestedSalePrice: sale !== null && sale !== stats.currentSalePrice ? sale : null,
    suggestedRentPriceDaily: rent !== null && rent !== stats.currentRentPriceDaily ? rent : null,
    demandLevel: ['high', 'moderate', 'low', 'insufficient'].includes(raw.demandLevel) ? raw.demandLevel : 'insufficient',
    confidence: ['high', 'medium', 'low'].includes(raw.confidence) ? raw.confidence : 'low',
    demandAssessment: raw.demandAssessment || 'There is not enough information for a detailed demand assessment.',
    reason: raw.reason || 'There is not enough information to explain a price change.',
    factors: Array.isArray(raw.factors) ? raw.factors.filter((factor) => typeof factor === 'string' && factor.trim() !== '').slice(0, 4) : [],
    expectedEffect: raw.expectedEffect || 'The result is uncertain; compare future activity after any price change.',
    nextStep: raw.nextStep || 'Review this product again after collecting more rental or sales activity.',
  };
}

export function hasPriceChange(suggestion: PriceSuggestion): boolean {
  return suggestion.suggestedSalePrice !== null || suggestion.suggestedRentPriceDaily !== null;
}

/** What changes in the product when the company applies the suggestion. */
export function priceChanges(suggestion: PriceSuggestion): Partial<Pick<Product, 'salePrice' | 'rentPriceDaily'>> {
  return {
    ...(suggestion.suggestedSalePrice !== null ? { salePrice: suggestion.suggestedSalePrice } : {}),
    ...(suggestion.suggestedRentPriceDaily !== null ? { rentPriceDaily: suggestion.suggestedRentPriceDaily } : {}),
  };
}
