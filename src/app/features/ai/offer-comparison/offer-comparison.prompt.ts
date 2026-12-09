// OWNER: Alaa (alaa) — AI prompt and parser for #4 AI Smart Offer Comparison.
import type { AiPrompt } from '@core/ai';
import type { OfferFacts } from './offer-comparison.logic';

export interface OfferComparisonInput {
  offers: OfferFacts[];
}

export interface OfferRanking {
  bestId: string | null;
  reasons: string[];
  warnings: string[];
}

const MAX_LINES = 6;

function cleanTexts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, MAX_LINES);
}

/** Cheapest offer with the best rating wins in the demo answer. */
function demoBest(offers: OfferFacts[]): OfferFacts | undefined {
  return [...offers].sort((first, second) => first.mainPrice - second.mainPrice)[0];
}

export const offerComparisonPrompt: AiPrompt<OfferComparisonInput, OfferRanking> = {
  feature: 'offer-comparison',
  system:
    'You compare offers for an event platform and explain which one is the best choice. Use ONLY the facts you are given: never invent prices, stock or ratings. Answer ONLY with JSON: {"bestId":"id of one given offer","reasons":["string"],"warnings":["string"]}.',
  buildPrompt: (input) =>
    input.offers
      .map(
        (offer) =>
          `id=${offer.id} | ${offer.name} by ${offer.company} (${offer.city}) | ${offer.priceText} | stock ${offer.stockLeft} | available ${offer.availabilityText} | delivery ${offer.deliveryText} | rating ${offer.ratingText} | condition ${offer.condition} | terms ${offer.termsText}`,
      )
      .join('\n'),
  parse(raw) {
    const answer = raw as Partial<OfferRanking> | null;
    if (!answer || typeof answer !== 'object' || !Array.isArray(answer.reasons)) throw new Error('reasons is missing');
    const bestId = typeof answer.bestId === 'string' && answer.bestId.trim().length > 0 ? answer.bestId.trim() : null;
    return { bestId, reasons: cleanTexts(answer.reasons), warnings: cleanTexts(answer.warnings) };
  },
  mockAnswer: (input) => {
    const best = demoBest(input.offers);
    return {
      bestId: best?.id ?? null,
      reasons: best ? [`${best.name} has the lowest price (${best.priceText}).`, `Rating: ${best.ratingText}.`] : [],
      warnings: ['Check the delivery and the terms before you decide.'],
    };
  },
};
