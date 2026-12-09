// OWNER: Wadea (wadea) — the prompt of the AI Dynamic Pricing Advisor. The AI gets finished statistics and suggests prices;
// the code limits the prices and the company always confirms.
import type { AiPrompt } from '@core/ai';
import { STATS_DAYS, type PriceSuggestion, type ProductStats } from './pricing-advisor.logic';

export interface PricingInput {
  productName: string;
  currency: string;
  /** Today's month (1-12), a hint for the season. */
  month: number;
  stats: ProductStats;
}

const MAX_TEXT_LENGTH = 300;

function priceOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function textOf(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`${field} is missing`);
  return value.trim().slice(0, MAX_TEXT_LENGTH);
}

export function parsePricingOutput(raw: unknown): PriceSuggestion {
  const answer = raw as Record<string, unknown> | null;
  if (!answer) throw new Error('empty answer');
  const suggestedSalePrice = priceOrNull(answer['suggestedSalePrice']);
  const suggestedRentPriceDaily = priceOrNull(answer['suggestedRentPriceDaily']);
  // Both prices null is a valid answer: "keep the price". The page shows the reason as a note.
  return {
    suggestedSalePrice,
    suggestedRentPriceDaily,
    reason: textOf(answer['reason'], 'reason'),
    expectedEffect: typeof answer['expectedEffect'] === 'string' ? answer['expectedEffect'].trim().slice(0, MAX_TEXT_LENGTH) : '',
  };
}

export const pricingAdvisorPrompt: AiPrompt<PricingInput, PriceSuggestion> = {
  feature: 'pricing-advisor',
  system:
    'You advise an equipment rental company on prices. You get finished statistics of one product. ' +
    'Answer ONLY with JSON: {"suggestedSalePrice":number or null,"suggestedRentPriceDaily":number or null,"reason":"one short sentence","expectedEffect":"one short sentence"}. ' +
    'Suggest a price only for a price the product already has. Keep changes small (5 to 15 %). Use only the numbers you are given. ' +
    'Rules: occupancy of 60 % or more means demand is high, so suggest a small INCREASE. Occupancy under 25 % with at least one rental or sale means demand is low, so suggest a small DISCOUNT. ' +
    'Many units in stock and no rentals and no sales at all means there is no data: answer null for both prices and say that in the reason. ' +
    'Never repeat the current price as a suggestion: use null when the price should stay.',
  buildPrompt: ({ productName, currency, month, stats }) =>
    [
      `Product: ${productName}. Prices are in ${currency}. Month of the year: ${month}.`,
      `Last ${STATS_DAYS} days: ${stats.rentalsInPeriod} rental(s), ${stats.unitDaysRented} unit-days rented, occupancy ${stats.occupancyPercent} %.`,
      `Units in stock: ${stats.unitsInStock}. Units sold so far: ${stats.soldUnits}.`,
      `Current sale price: ${stats.currentSalePrice ?? 'none'}. Current daily rent price: ${stats.currentRentPriceDaily ?? 'none'}.`,
    ].join('\n'),
  parse: parsePricingOutput,
  mockAnswer: ({ stats }) => {
    const isBusy = stats.occupancyPercent >= 50;
    const factor = isBusy ? 1.1 : 0.9;
    return {
      suggestedSalePrice: stats.currentSalePrice === null ? null : Math.round(stats.currentSalePrice * factor * 1000) / 1000,
      suggestedRentPriceDaily: stats.currentRentPriceDaily === null ? null : Math.round(stats.currentRentPriceDaily * factor * 1000) / 1000,
      reason: isBusy ? 'Demand is high, so a small increase is possible.' : 'Demand is low, so a small discount may bring more customers.',
      expectedEffect: isBusy ? 'Slightly more income with the same bookings.' : 'More bookings, a little less income per booking.',
    };
  },
};
