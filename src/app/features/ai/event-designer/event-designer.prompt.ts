// Module #1 AI Event Designer — the prompt and the check of the answer. The AI names the things the event needs;
// the real products, prices and totals come from the catalog and from event-designer.logic.ts.
import type { AiPrompt } from '@core/ai';
import { ITEM_KINDS, MAX_ITEM_QUANTITY, type ItemKind } from './event-designer.logic';

export interface DesignInput {
  eventType: string;
  attendees: number;
  /** null when the person sent a photo of the place instead. */
  areaSquareMeters: number | null;
  hasPhoto: boolean;
  style: string;
  budget: number;
  currency: string;
}

export interface AskedItem {
  kind: ItemKind;
  /** A short search for the catalog, like "round table". */
  query: string;
  quantity: number;
}

export interface AskedZone {
  name: string;
  items: AskedItem[];
}

export interface DesignAnswer {
  zones: AskedZone[];
}

const MAX_ZONES = 8;
const MAX_ITEMS_PER_ZONE = 8;
const MAX_NAME_LENGTH = 60;
/** About how many guests sit at one table (used only for the demo answer). */
const GUESTS_PER_TABLE = 8;

function shortText(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_NAME_LENGTH) : '';
}

function kindOf(value: unknown): ItemKind {
  const text = shortText(value).toLowerCase();
  return ITEM_KINDS.find((kind) => kind === text) ?? 'other';
}

function parseItem(raw: unknown): AskedItem | null {
  const item = raw as Record<string, unknown> | null;
  const query = shortText(item?.['query']);
  const quantity = item?.['quantity'];
  if (query === '' || typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 1) return null;
  return { kind: kindOf(item?.['kind']), query, quantity: Math.min(Math.round(quantity), MAX_ITEM_QUANTITY) };
}

export function parseDesignAnswer(raw: unknown): DesignAnswer {
  const answer = raw as Record<string, unknown> | null;
  if (!answer || !Array.isArray(answer['zones'])) throw new Error('zones is missing');

  const zones: AskedZone[] = [];
  for (const rawZone of (answer['zones'] as Array<Record<string, unknown>>).slice(0, MAX_ZONES)) {
    const name = shortText(rawZone?.['name']);
    const rawItems = Array.isArray(rawZone?.['items']) ? (rawZone['items'] as unknown[]).slice(0, MAX_ITEMS_PER_ZONE) : [];
    const items = rawItems.map(parseItem).filter((item): item is AskedItem => item !== null);
    if (name !== '' && items.length > 0) zones.push({ name, items });
  }
  if (zones.length === 0) throw new Error('no usable zone');
  return { zones };
}

export const eventDesignerPrompt: AiPrompt<DesignInput, DesignAnswer> = {
  feature: 'event-designer',
  system:
    'You design the layout of an event. Group what the event needs in zones (for example Seating, Stage, Sound and lighting, Decor). ' +
    `Answer ONLY with JSON: {"zones":[{"name":"Seating","items":[{"kind":"${ITEM_KINDS.join('|')}","query":"one or two simple words to search a rental catalog","quantity":number}]}]}. ` +
    'Use simple search words like "chair", "round table", "led screen". Do not write prices: the app finds real products and calculates the cost.',
  buildPrompt: ({ eventType, attendees, areaSquareMeters, hasPhoto, style, budget, currency }) =>
    [
      `Event type: ${eventType}. Guests: ${attendees}. Style: ${style}. Budget: ${budget} ${currency}.`,
      areaSquareMeters !== null ? `The place is about ${areaSquareMeters} square meters.` : 'The area is not known.',
      hasPhoto ? 'A photo of the place is attached: use it to place the zones.' : 'There is no photo.',
      'List the zones and the items the event needs.',
    ].join('\n'),
  parse: parseDesignAnswer,
  mockAnswer: ({ attendees, style }) => ({
    zones: [
      {
        name: 'Seating',
        items: [
          { kind: 'chair', query: 'chair', quantity: attendees },
          { kind: 'table', query: 'table', quantity: Math.ceil(attendees / GUESTS_PER_TABLE) },
        ],
      },
      { name: 'Stage and screens', items: [{ kind: 'stage', query: 'stage', quantity: 1 }, { kind: 'screen', query: 'screen', quantity: 2 }] },
      { name: 'Sound and lighting', items: [{ kind: 'sound', query: 'speaker', quantity: 2 }, { kind: 'lighting', query: 'light', quantity: 4 }] },
      { name: 'Decor', items: [{ kind: 'decor', query: style.split(' ')[0] || 'decor', quantity: 1 }] },
    ],
  }),
};
