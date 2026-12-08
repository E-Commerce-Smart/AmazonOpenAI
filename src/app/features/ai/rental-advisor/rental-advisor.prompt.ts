// OWNER: Wadea (wadea) — the prompt of the AI Rental Advisor. The numbers come from code; the AI only writes one sentence.
import type { AiPrompt } from '@core/ai';
import type { Comparison } from './rental-advisor.logic';

export interface AdvisorPromptInput {
  productName: string;
  days: number;
  quantity: number;
  distanceKm: number;
  comparison: Comparison;
}

export interface AdvisorPromptOutput {
  recommendation: string;
}

const MAX_SENTENCE_LENGTH = 300;

export function parseAdvisorOutput(raw: unknown): AdvisorPromptOutput {
  const recommendation = (raw as Partial<AdvisorPromptOutput> | null)?.recommendation;
  if (typeof recommendation !== 'string' || recommendation.trim() === '') throw new Error('recommendation is missing');
  return { recommendation: recommendation.trim().slice(0, MAX_SENTENCE_LENGTH) };
}

export const rentalAdvisorPrompt: AiPrompt<AdvisorPromptInput, AdvisorPromptOutput> = {
  feature: 'rental-advisor',
  system:
    'You help a customer decide between renting and buying event equipment. You get the finished numbers. ' +
    'Answer ONLY with JSON: {"recommendation":"ONE short sentence"}. Use only the numbers you are given. Do not calculate or invent any number.',
  buildPrompt: ({ productName, days, quantity, distanceKm, comparison }) =>
    [
      `Product: ${productName}. ${quantity} unit(s) for ${days} day(s), delivery distance ${distanceKm} km.`,
      `Renting costs ${comparison.rentTotal} ${comparison.currency} (rent ${comparison.rentRent}, delivery ${comparison.rentDelivery}, transport ${comparison.rentTransport}), plus a refundable deposit of ${comparison.rentDeposit}.`,
      `Buying costs ${comparison.buyTotal} ${comparison.currency} (price ${comparison.buyPrice}, transport ${comparison.buyTransport}).`,
      `The cheaper option is: ${comparison.cheaper}. Buying is cheaper from day ${comparison.breakEvenDays}.`,
    ].join('\n'),
  parse: parseAdvisorOutput,
  mockAnswer: ({ comparison, days }) => ({
    recommendation:
      comparison.cheaper === 'buy'
        ? `For ${days} day(s) buying is the better value.`
        : `For ${days} day(s) renting is the better value.`,
  }),
};
