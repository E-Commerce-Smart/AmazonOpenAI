// Module #12 AI Package Builder — the prompt and the check of the answer. The AI only chooses from the list it is given;
// package-builder.logic.ts throws away every id that is not in the company's real catalog.
import type { AiPrompt } from '@core/ai';
import type { CatalogEntry, ItemKind, SuggestedItem } from './package-builder.logic';

export interface PackageInput {
  eventType: string;
  attendees: number;
  /** In JOD, or null when the company gave no budget. */
  budget: number | null;
  catalog: Array<Pick<CatalogEntry, 'id' | 'kind' | 'name' | 'unitPrice'>>;
}

export interface PackageAnswer {
  name: string;
  description: string;
  items: SuggestedItem[];
}

const MAX_ITEMS = 20;
const MAX_NAME_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 500;
const MOCK_PRODUCTS = 4;
const MOCK_SERVICES = 2;
const GUESTS_PER_UNIT = 10;

function kindOf(value: unknown): ItemKind | null {
  return value === 'product' || value === 'service' ? value : null;
}

function parseItem(raw: unknown): SuggestedItem | null {
  const item = raw as Record<string, unknown> | null;
  const kind = kindOf(item?.['kind']);
  const id = item?.['id'];
  if (!item || !kind || typeof id !== 'string' || id.trim() === '') return null;
  const quantity = Number(item['quantity']);
  return { id: id.trim(), kind, quantity: Number.isFinite(quantity) && quantity >= 1 ? Math.floor(quantity) : 1 };
}

export function parsePackageAnswer(raw: unknown): PackageAnswer {
  const answer = raw as Record<string, unknown> | null;
  const name = typeof answer?.['name'] === 'string' ? answer['name'].trim().slice(0, MAX_NAME_LENGTH) : '';
  if (!answer || name === '') throw new Error('the package has no name');

  const rawItems = Array.isArray(answer['items']) ? answer['items'].slice(0, MAX_ITEMS) : [];
  const items = rawItems.map(parseItem).filter((item): item is SuggestedItem => item !== null);
  if (items.length === 0) throw new Error('the package has no items');

  const description = typeof answer['description'] === 'string' ? answer['description'].trim().slice(0, MAX_DESCRIPTION_LENGTH) : '';
  return { name, description, items };
}

export const packageBuilderPrompt: AiPrompt<PackageInput, PackageAnswer> = {
  feature: 'package-builder',
  system:
    'You build an event package for a company from ITS OWN items. You get a list of items with id, kind, name and unit price. ' +
    'Answer ONLY with JSON: {"name":"short package name","description":"two sentences","items":[{"id":"...","kind":"product|service","quantity":number}]}. ' +
    'Use ONLY ids from the list, exactly as written, and only the kind given for that id. Never invent items or prices. ' +
    'Pick items that fit the event type and the number of guests, and keep the package near the budget when there is one. You only suggest: the company edits and decides.',
  buildPrompt: ({ eventType, attendees, budget, catalog }) =>
    `Event type: ${eventType}. Guests: ${attendees}. ${budget === null ? 'No budget given.' : `Budget: ${budget} JOD.`}\nItems of the company: ${JSON.stringify(catalog)}`,
  parse: parsePackageAnswer,
  mockAnswer: ({ eventType, attendees, catalog }) => {
    const products = catalog.filter((entry) => entry.kind === 'product').slice(0, MOCK_PRODUCTS);
    const services = catalog.filter((entry) => entry.kind === 'service').slice(0, MOCK_SERVICES);
    const quantity = Math.max(1, Math.ceil(attendees / GUESTS_PER_UNIT));
    return {
      name: `${eventType} package`,
      description: `A ready package for a ${eventType} with about ${attendees} guests, made from our own items.`,
      items: [
        ...products.map((entry): SuggestedItem => ({ id: entry.id, kind: 'product', quantity })),
        ...services.map((entry): SuggestedItem => ({ id: entry.id, kind: 'service', quantity: 1 })),
      ],
    };
  },
};
