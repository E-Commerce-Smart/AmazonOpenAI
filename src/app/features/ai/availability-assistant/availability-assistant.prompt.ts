// OWNER: Wadea (wadea) — the prompt of the AI Availability Assistant. The engine decides what is free;
// the AI only phrases the answer from the finished facts.
import type { AiPrompt } from '@core/ai';

export interface AvailabilityPromptInput {
  productName: string;
  startDate: string;
  endDate: string;
  quantity: number;
  isAvailable: boolean;
  problems: string[];
  /** One short line for every alternative the engine found, e.g. "same product from 2026-12-12 to 2026-12-15". */
  alternatives: string[];
}

export interface AvailabilityPromptOutput {
  message: string;
}

const MAX_MESSAGE_LENGTH = 400;

export function parseAvailabilityOutput(raw: unknown): AvailabilityPromptOutput {
  const message = (raw as Partial<AvailabilityPromptOutput> | null)?.message;
  if (typeof message !== 'string' || message.trim() === '') throw new Error('message is missing');
  return { message: message.trim().slice(0, MAX_MESSAGE_LENGTH) };
}

export const availabilityPrompt: AiPrompt<AvailabilityPromptInput, AvailabilityPromptOutput> = {
  feature: 'availability-assistant',
  system:
    'You explain the availability of rental equipment to a customer. You get the finished facts. ' +
    'Answer ONLY with JSON: {"message":"two short sentences"}. Say only what the facts say. ' +
    'Never claim that something is available if the facts do not say so. Never invent dates, products or numbers.',
  buildPrompt: (input) =>
    [
      `Request: ${input.quantity} × ${input.productName} from ${input.startDate} to ${input.endDate}.`,
      input.isAvailable ? 'Result: AVAILABLE.' : `Result: NOT available. Reasons: ${input.problems.join(' ') || 'none given'}`,
      input.alternatives.length > 0 ? `Alternatives found:\n- ${input.alternatives.join('\n- ')}` : 'No alternatives were found.',
    ].join('\n'),
  parse: parseAvailabilityOutput,
  mockAnswer: (input) => ({
    message: input.isAvailable ? 'Good news: it is available for your dates.' : 'It is not available as requested. Please look at the alternatives.',
  }),
};
