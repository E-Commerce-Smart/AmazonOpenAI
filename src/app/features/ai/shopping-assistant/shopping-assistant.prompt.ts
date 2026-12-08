// OWNER: Wadea (wadea) — the prompt of the AI Shopping Assistant. The AI only writes the reply and the search words;
// the page searches the real catalog itself, so nothing can be invented.
import type { AiPrompt } from '@core/ai';

export interface ChatLine {
  role: 'user' | 'assistant';
  text: string;
}

export interface ShoppingInput {
  message: string;
  history: ChatLine[];
  /** What the customer is looking at right now (from ?product=), or empty. */
  context: string;
}

export interface ShoppingOutput {
  reply: string;
  searchTerms: string[];
  /** How many units the customer needs. 0 = not said. */
  quantity: number;
}

const MAX_TERMS = 3;
const MAX_QUANTITY = 10_000;
const HISTORY_LINES_IN_PROMPT = 6;

export const SHOPPING_SYSTEM_PROMPT =
  'You are the shopping assistant of an event equipment marketplace (chairs, tables, sound, lighting, stages, decor, catering). ' +
  'Answer ONLY with JSON: {"reply":"one or two friendly sentences","searchTerms":["one to three short product words such as chairs"],"quantity":number}. ' +
  'quantity is how many units the customer needs, or 0 if not said. Never invent products, prices or availability: the shop searches its catalog itself.';

function historyText(history: ChatLine[]): string {
  return history
    .slice(-HISTORY_LINES_IN_PROMPT)
    .map((line) => `${line.role === 'user' ? 'Customer' : 'Assistant'}: ${line.text}`)
    .join('\n');
}

/** Checks the model's JSON and cleans it. Throws when the shape is wrong, so the gateway asks again. */
export function parseShoppingOutput(raw: unknown): ShoppingOutput {
  const answer = raw as Partial<ShoppingOutput> | null;
  if (!answer || typeof answer.reply !== 'string' || answer.reply.trim() === '') throw new Error('reply is missing');
  if (!Array.isArray(answer.searchTerms)) throw new Error('searchTerms is missing');

  const searchTerms = answer.searchTerms
    .filter((term): term is string => typeof term === 'string' && term.trim() !== '')
    .map((term) => term.trim())
    .slice(0, MAX_TERMS);
  const quantity = Number.isFinite(answer.quantity) ? Math.min(Math.max(0, Math.floor(Number(answer.quantity))), MAX_QUANTITY) : 0;
  return { reply: answer.reply.trim(), searchTerms, quantity };
}

/** The demo answer: the longest words of the message become the search words. */
export function mockShoppingAnswer(input: ShoppingInput): ShoppingOutput {
  const words = input.message.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  const searchTerms = [...new Set(words)].sort((first, second) => second.length - first.length).slice(0, 2);
  return { reply: 'Here are some items from our catalog that match your request.', searchTerms, quantity: 0 };
}

export const shoppingAssistantPrompt: AiPrompt<ShoppingInput, ShoppingOutput> = {
  feature: 'shopping-assistant',
  system: SHOPPING_SYSTEM_PROMPT,
  buildPrompt: (input) => {
    const context = input.context ? `The customer is looking at: ${input.context}\n` : '';
    const history = input.history.length > 0 ? `Conversation so far:\n${historyText(input.history)}\n` : '';
    return `${context}${history}Customer says: ${input.message}`;
  },
  parse: parseShoppingOutput,
  mockAnswer: mockShoppingAnswer,
};
