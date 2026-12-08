// OWNER: Wadea (wadea) — the maths of the AI Rental Advisor (no Angular, easy to unit test).
// All money is calculated HERE with the rental engine. The AI only writes the sentence about the result.
import { quoteRental } from '@core/rental-engine';
import type { Product } from '@data/models/product.model';

/** Cost of moving the goods for one km and one trip (JOD). A rental needs two trips: there and back. */
export const TRANSPORT_RATE_PER_KM = 0.25;
export const RENT_TRIPS = 2;
export const BUY_TRIPS = 1;

export type Cheaper = 'rent' | 'buy' | 'same';

export interface AdvisorInput {
  days: number;
  quantity: number;
  distanceKm: number;
}

export interface Comparison {
  currency: Product['currency'];
  rentRent: number;
  rentDelivery: number;
  rentTransport: number;
  rentTotal: number;
  /** Refundable money held by the seller. It is NOT part of the cost. */
  rentDeposit: number;
  buyPrice: number;
  buyTransport: number;
  buyTotal: number;
  /** The first number of days from which buying is cheaper than renting. */
  breakEvenDays: number;
  cheaper: Cheaper;
  /** A message about the days chosen (outside the rules of the product), or null. */
  daysProblem: string | null;
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

/** Both options exist only for products that are for sale AND for rent. */
export function canCompare(product: Product): boolean {
  return product.offerType === 'both' && !!product.salePrice && !!product.rentPriceDaily;
}

export function transportCost(distanceKm: number, trips: number): number {
  return round3(distanceKm * TRANSPORT_RATE_PER_KM * trips);
}

/** Rent costs `fixed + daily x days`. Buying costs `buyTotal`. Find the first day when rent is not cheaper any more. */
export function breakEvenDays(input: { buyTotal: number; rentFixedCosts: number; rentPerDay: number }): number {
  const { buyTotal, rentFixedCosts, rentPerDay } = input;
  if (rentPerDay <= 0) return 0;
  const days = Math.ceil((buyTotal - rentFixedCosts) / rentPerDay);
  return Math.max(1, days);
}

function daysProblemOf(product: Product, days: number): string | null {
  const terms = product.rentalTerms;
  if (!terms) return null;
  if (days < terms.minDays) return `The minimum rental is ${terms.minDays} day(s).`;
  if (days > terms.maxDays) return `The maximum rental is ${terms.maxDays} day(s).`;
  return null;
}

/** Compares renting and buying for the same days, quantity and distance. Returns null when the product has no two options. */
export function compare(product: Product, input: AdvisorInput): Comparison | null {
  if (!canCompare(product)) return null;
  const { days, quantity, distanceKm } = input;
  const dailyPrice = product.rentPriceDaily ?? 0;
  const salePrice = product.salePrice ?? 0;

  // quoteRental counts the days between two dates (the return day is not billed), so any start day works.
  const quote = quoteRental({
    quantity,
    unitPriceDaily: dailyPrice,
    startDate: '2026-01-01',
    endDate: new Date(Date.UTC(2026, 0, 1 + days)).toISOString().slice(0, 10),
    deliveryFee: product.rentalTerms?.deliveryFee ?? 0,
    depositAmount: product.rentalTerms?.depositAmount ?? 0,
  });
  const rentTransport = transportCost(distanceKm, RENT_TRIPS);
  const rentTotal = round3(quote.rentCost + quote.deliveryFee + rentTransport);

  const buyPrice = round3(salePrice * quantity);
  const buyTransport = transportCost(distanceKm, BUY_TRIPS);
  const buyTotal = round3(buyPrice + buyTransport);

  const cheaper: Cheaper = rentTotal < buyTotal ? 'rent' : rentTotal > buyTotal ? 'buy' : 'same';
  return {
    currency: product.currency,
    rentRent: quote.rentCost,
    rentDelivery: quote.deliveryFee,
    rentTransport,
    rentTotal,
    rentDeposit: quote.depositAmount,
    buyPrice,
    buyTransport,
    buyTotal,
    breakEvenDays: breakEvenDays({ buyTotal, rentFixedCosts: quote.deliveryFee + rentTransport, rentPerDay: quantity * dailyPrice }),
    cheaper,
    daysProblem: daysProblemOf(product, days),
  };
}

/** A sentence written by code, shown when the AI is not available. The numbers never depend on the AI. */
export function fallbackRecommendation(comparison: Comparison, days: number): string {
  const { cheaper, currency, rentTotal, buyTotal, breakEvenDays: breakEven } = comparison;
  if (cheaper === 'same') return `Renting and buying cost the same (${rentTotal.toFixed(3)} ${currency}).`;
  if (cheaper === 'rent') {
    return `For ${days} day(s) renting is cheaper (${rentTotal.toFixed(3)} ${currency} instead of ${buyTotal.toFixed(3)} ${currency}). Buying pays off from day ${breakEven}.`;
  }
  return `For ${days} day(s) buying is cheaper (${buyTotal.toFixed(3)} ${currency} instead of ${rentTotal.toFixed(3)} ${currency}). Renting is only cheaper below ${breakEven} days.`;
}
