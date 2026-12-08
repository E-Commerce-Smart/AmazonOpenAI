// Module #9 AI Seller Assistant — the prompt and the check of the answer. The AI writes the listing text;
// the real category and the saving are decided in seller-assistant.logic.ts and by the company.
import type { AiPrompt } from '@core/ai';
import { parseSpecs, type ListingAnswer, type Specification } from './seller-assistant.logic';

export interface ListingInput {
  /** The names of the real product categories. The AI must pick one of them. */
  categoryNames: string[];
  hasPhoto: boolean;
  /** Filled when the company improves a listing that already exists. */
  currentName?: string;
  currentDescription?: string;
}


const MAX_NAME_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_CATEGORY_LENGTH = 60;
const MAX_KEYWORDS = 12;
const MAX_KEYWORD_LENGTH = 30;
const MAX_SPEC_LENGTH = 100;
const MAX_PRICE = 1_000_000;

function requiredText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`${field} is missing`);
  return value.trim().slice(0, maxLength);
}

/** The model may answer specs as {"Color": "Gold"} or as a list of {label, value}: both are accepted. */
function specPairsOf(value: unknown): Array<[unknown, unknown]> {
  if (Array.isArray(value)) return value.map((item: Record<string, unknown> | null): [unknown, unknown] => [item?.['label'], item?.['value']]);
  if (typeof value === 'object' && value !== null) return Object.entries(value);
  return []; // a plain text or a number is not a list of specs
}

function specsOf(value: unknown): Specification[] {
  const text = specPairsOf(value)
    .filter((pair): pair is [string, string | number] => typeof pair[0] === 'string' && (typeof pair[1] === 'string' || typeof pair[1] === 'number'))
    .map(([label, specValue]) => `${label.slice(0, MAX_SPEC_LENGTH).replace(':', ' ')}: ${String(specValue).slice(0, MAX_SPEC_LENGTH)}`)
    .join('\n');
  return parseSpecs(text);
}

export function parseListingAnswer(raw: unknown): ListingAnswer {
  const answer = raw as Record<string, unknown> | null;
  if (!answer) throw new Error('empty answer');

  const keywords = Array.isArray(answer['keywords'])
    ? answer['keywords'].filter((word): word is string => typeof word === 'string' && word.trim() !== '').map((word) => word.trim().slice(0, MAX_KEYWORD_LENGTH))
    : [];
  const price = answer['priceSuggestion'];
  return {
    name: requiredText(answer['name'], 'name', MAX_NAME_LENGTH),
    description: requiredText(answer['description'], 'description', MAX_DESCRIPTION_LENGTH),
    categoryGuess: typeof answer['categoryGuess'] === 'string' ? answer['categoryGuess'].trim().slice(0, MAX_CATEGORY_LENGTH) : '',
    keywords: [...new Set(keywords)].slice(0, MAX_KEYWORDS),
    specs: specsOf(answer['specs']),
    priceSuggestion: typeof price === 'number' && Number.isFinite(price) && price > 0 && price <= MAX_PRICE ? price : null,
  };
}

export const sellerAssistantPrompt: AiPrompt<ListingInput, ListingAnswer> = {
  feature: 'seller-assistant',
  system:
    'You help a company that rents and sells event equipment to write a product listing. ' +
    'Answer ONLY with JSON: {"name":"short product name","description":"2 to 4 clear sentences","categoryGuess":"one name from the list you are given",' +
    '"keywords":["search word"],"specs":{"Color":"Gold"},"priceSuggestion":number in JOD or null}. ' +
    'Write only what you can see or what the company told you. Do not invent brands, measurements or a quantity. The price is only a starting idea.',
  buildPrompt: ({ categoryNames, hasPhoto, currentName, currentDescription }) =>
    [
      hasPhoto ? 'A photo of the product is attached.' : 'There is no photo: improve the current listing.',
      currentName ? `Current name: ${currentName}.` : '',
      currentDescription ? `Current description: ${currentDescription}` : '',
      `Categories you may choose from: ${categoryNames.join(', ') || 'none'}.`,
      'Write the listing.',
    ]
      .filter((line) => line !== '')
      .join('\n'),
  parse: parseListingAnswer,
  mockAnswer: ({ categoryNames, currentName, currentDescription }) => ({
    name: currentName || 'Gold Chiavari Chair',
    description: currentDescription || 'An elegant gold chair for weddings and parties. Light, stackable and easy to clean.',
    categoryGuess: categoryNames[0] ?? '',
    keywords: ['chair', 'gold', 'wedding', 'event seating'],
    specs: [{ label: 'Color', value: 'Gold' }, { label: 'Material', value: 'Metal frame' }, { label: 'Stackable', value: 'Yes' }],
    priceSuggestion: 25,
  }),
};
