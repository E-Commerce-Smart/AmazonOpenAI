// The prompt of the AI Dynamic Pricing Advisor. The AI gets finished statistics and suggests prices;
// the code limits the prices and the company always confirms.
import type { AiPrompt } from '@core/ai';
import { STATS_DAYS, type PriceSuggestion, type ProductStats } from './pricing-advisor.logic';

export interface PricingInput {
  productName: string;
  categoryId: string;
  city: string;
  condition: string;
  offerType: string;
  ratingAverage: number;
  ratingCount: number;
  currency: string;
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
    demandLevel: ['high', 'moderate', 'low', 'insufficient'].includes(String(answer['demandLevel']))
      ? answer['demandLevel'] as PriceSuggestion['demandLevel'] : 'insufficient',
    confidence: ['high', 'medium', 'low'].includes(String(answer['confidence']))
      ? answer['confidence'] as PriceSuggestion['confidence'] : 'low',
    demandAssessment: typeof answer['demandAssessment'] === 'string' && answer['demandAssessment'].trim()
      ? answer['demandAssessment'].trim().slice(0, MAX_TEXT_LENGTH) : 'There is not enough information for a detailed demand assessment.',
    reason: textOf(answer['reason'], 'reason'),
    factors: Array.isArray(answer['factors'])
      ? answer['factors'].filter((item): item is string => typeof item === 'string' && item.trim() !== '').slice(0, 4).map((item) => item.trim().slice(0, 120))
      : [],
    expectedEffect: typeof answer['expectedEffect'] === 'string' ? answer['expectedEffect'].trim().slice(0, MAX_TEXT_LENGTH) : '',
    nextStep: typeof answer['nextStep'] === 'string' ? answer['nextStep'].trim().slice(0, MAX_TEXT_LENGTH) : '',
  };
}

export const pricingAdvisorPrompt: AiPrompt<PricingInput, PriceSuggestion> = {
  feature: 'pricing-advisor',
  system:
    'You are a careful pricing advisor for an event equipment marketplace. Give a transparent, useful report using only the product details and finished statistics supplied. Do not invent market averages, competitor prices, sales trends, or causes that are not in the data. ' +
    'Answer ONLY with JSON: {"suggestedSalePrice":number or null,"suggestedRentPriceDaily":number or null,"demandLevel":"high|moderate|low|insufficient","confidence":"high|medium|low","demandAssessment":"2 short sentences","reason":"explain the recommendation and cite the relevant figures","factors":["up to 4 short facts based on input"],"expectedEffect":"one or two realistic sentences","nextStep":"one practical next step"}. ' +
    'Suggest prices only for price types the product already has. Keep changes small (5 to 15 %); application code enforces a 30 % maximum. Use only the given figures. ' +
    'Rules: occupancy of 60 % or more indicates high rental demand and may support a small rent increase. Occupancy under 25 % with at least one rental or sold unit indicates low demand and may support a small discount. Otherwise keep prices unchanged unless the supplied evidence clearly supports a change. ' +
    'If there are no rentals and no sold units, demand is insufficient even if stock is high: return null for both prices, low confidence, and recommend collecting more data. Never repeat a current price as a suggestion. Mention that this is an estimate from this product’s own history, not a market comparison.',
  buildPrompt: ({ productName, categoryId, city, condition, offerType, ratingAverage, ratingCount, currency, stats }) =>
    [
      `Product: ${productName}. Category id: ${categoryId}. City: ${city}. Condition: ${condition}. Offer type: ${offerType}. Prices are in ${currency}.`,
      `Last ${STATS_DAYS} days: ${stats.rentalsInPeriod} rental(s), ${stats.unitDaysRented} unit-days rented, occupancy ${stats.occupancyPercent} %.`,
      `Units in stock: ${stats.unitsInStock}. Units sold so far: ${stats.soldUnits}.`,
      `Current sale price: ${stats.currentSalePrice ?? 'none'}. Current daily rent price: ${stats.currentRentPriceDaily ?? 'none'}.`,
      `Customer rating: ${ratingCount > 0 ? `${ratingAverage} out of 5 from ${ratingCount} review(s)` : 'no reviews yet'}.`,
    ].join('\n'),
  parse: parsePricingOutput,
  mockAnswer: ({ stats }) => {
    const hasHistory = stats.rentalsInPeriod > 0 || stats.soldUnits > 0;
    const isBusy = stats.occupancyPercent >= 60;
    const isSlow = stats.occupancyPercent < 25 && hasHistory;
    const factor = isBusy ? 1.1 : isSlow ? 0.9 : 1;
    return {
      suggestedSalePrice: factor === 1 || stats.currentSalePrice === null ? null : Math.round(stats.currentSalePrice * factor * 1000) / 1000,
      suggestedRentPriceDaily: factor === 1 || stats.currentRentPriceDaily === null ? null : Math.round(stats.currentRentPriceDaily * factor * 1000) / 1000,
      demandLevel: !hasHistory ? 'insufficient' : isBusy ? 'high' : isSlow ? 'low' : 'moderate',
      confidence: !hasHistory ? 'low' : stats.rentalsInPeriod >= 5 || stats.soldUnits >= 5 ? 'medium' : 'low',
      demandAssessment: !hasHistory
        ? 'There is no rental or sales history to measure demand yet. Treat any price decision as uncertain.'
        : isBusy
          ? `Rental occupancy reached ${stats.occupancyPercent}% in the last ${STATS_DAYS} days, which indicates strong demand for this item.`
          : isSlow
            ? `Rental occupancy is ${stats.occupancyPercent}% and there is some rental or sales history, which suggests demand may be soft.`
            : `The available rental and sales figures show a moderate or mixed demand pattern for this item.`,
      reason: !hasHistory
        ? 'There are no recorded rentals or sold units, so there is not enough evidence to recommend a price change.'
        : isBusy
          ? `Occupancy is ${stats.occupancyPercent}% with ${stats.rentalsInPeriod} rental(s) in the last ${STATS_DAYS} days, supporting a cautious increase.`
          : isSlow
            ? `${stats.rentalsInPeriod} rental(s), ${stats.soldUnits} units sold, and ${stats.occupancyPercent}% occupancy suggest testing a small discount.`
            : 'The current activity does not cross the thresholds for a price change, so keeping the current price is safer.',
      factors: [
        `${stats.rentalsInPeriod} rental(s) in the last ${STATS_DAYS} days`,
        `${stats.occupancyPercent}% rental occupancy`,
        `${stats.unitsInStock} unit(s) currently in stock`,
        `${stats.soldUnits} unit(s) sold to date`,
      ],
      expectedEffect: isBusy
        ? 'A small increase could improve revenue per rental; monitor whether booking requests remain steady.'
        : isSlow
          ? 'A small discount may make the offer more attractive, though more bookings are not guaranteed.'
          : 'Keeping the price avoids reacting to weak or mixed evidence. Review again after more activity.',
      nextStep: !hasHistory
        ? 'Keep the current price and review this item after it receives its first rental or sale.'
        : 'Compare the next month of rental requests and completed sales before making another adjustment.',
    };
  },
};
