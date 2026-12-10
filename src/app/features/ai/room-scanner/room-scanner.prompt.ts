// Module #2 AI Room Scanner — the prompt and the check of the answer. The AI looks at the photos and says where
// things could go; real products and prices come from the catalog and from room-scanner.logic.ts.
import type { AiPrompt } from '@core/ai';
import { ITEM_KINDS, MAX_ITEM_QUANTITY, clampPercent, type ItemKind, type Placement } from './room-scanner.logic';

export interface ScanInput {
  photoCount: number;
}

export interface AskedProduct {
  kind: ItemKind;
  /** A short search for the catalog, like "round table". */
  query: string;
  quantity: number;
}

export interface ScanAnswer {
  roomType: string;
  /** A rough guess. null when the AI could not tell. The page always says "estimated". */
  estimatedAreaM2: number | null;
  placements: Placement[];
  products: AskedProduct[];
}

const MAX_PLACEMENTS = 12;
const MAX_PRODUCTS = 10;
const MAX_TEXT_LENGTH = 120;
const MAX_REASON_LENGTH = 300;
const MAX_AREA = 100_000;

function shortText(value: unknown, maxLength = MAX_TEXT_LENGTH): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function kindOf(value: unknown): ItemKind {
  const text = shortText(value).toLowerCase();
  return ITEM_KINDS.find((kind) => kind === text) ?? 'other';
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parsePlacement(raw: unknown): Placement | null {
  const item = raw as Record<string, unknown> | null;
  const name = shortText(item?.['item']);
  if (name === '' || !isNumber(item?.['x']) || !isNumber(item?.['y'])) return null;
  const photoIndex = item?.['photoIndex'];
  return {
    kind: kindOf(item?.['kind']),
    item: name,
    x: item['x'] as number,
    y: item['y'] as number,
    reason: shortText(item?.['reason'], MAX_REASON_LENGTH),
    photoIndex: isNumber(photoIndex) && photoIndex >= 0 ? Math.floor(photoIndex) : 0,
  };
}

function parseProduct(raw: unknown): AskedProduct | null {
  const item = raw as Record<string, unknown> | null;
  const query = shortText(item?.['query']);
  const quantity = item?.['quantity'];
  if (query === '' || !isNumber(quantity) || quantity < 1) return null;
  return { kind: kindOf(item?.['kind']), query, quantity: Math.min(Math.round(quantity), MAX_ITEM_QUANTITY) };
}

function listOf<T>(value: unknown, parseOne: (raw: unknown) => T | null, limit: number): T[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, limit).map(parseOne).filter((parsed): parsed is T => parsed !== null);
}

const PERCENT_MAX = 100;
const PER_THOUSAND_MAX = 1000;

/**
 * Models do not always answer in percent: some use fractions (0-1) and some a 0-1000 grid. If we only clamped such numbers
 * every dot would land in the same corner and hide the others. One scale is chosen for the whole answer, then every dot is clamped.
 */
function toPercentPlacements(placements: Placement[]): Placement[] {
  const biggest = Math.max(0, ...placements.flatMap((placement) => [placement.x, placement.y]));
  const hasFractions = placements.some((placement) => !Number.isInteger(placement.x) || !Number.isInteger(placement.y));
  let factor = 1;
  if (biggest > PERCENT_MAX && biggest <= PER_THOUSAND_MAX) factor = PERCENT_MAX / PER_THOUSAND_MAX;
  else if (biggest <= 1 && hasFractions) factor = PERCENT_MAX;
  return placements.map((placement) => ({ ...placement, x: clampPercent(placement.x * factor), y: clampPercent(placement.y * factor) }));
}

export function parseScanAnswer(raw: unknown): ScanAnswer {
  const answer = raw as Record<string, unknown> | null;
  if (!answer) throw new Error('empty answer');
  const placements = toPercentPlacements(listOf(answer['placements'], parsePlacement, MAX_PLACEMENTS));
  const products = listOf(answer['products'], parseProduct, MAX_PRODUCTS);
  if (placements.length === 0 && products.length === 0) throw new Error('no placement and no product');

  const area = answer['estimatedAreaM2'];
  return {
    roomType: shortText(answer['roomType']) || 'Room',
    estimatedAreaM2: isNumber(area) && area > 0 && area <= MAX_AREA ? Math.round(area) : null,
    placements,
    products,
  };
}

export const roomScannerPrompt: AiPrompt<ScanInput, ScanAnswer> = {
  feature: 'room-scanner',
  system:
    'You look at photos of a hall or room that will host an event and suggest where to put things. ' +
    `Answer ONLY with JSON: {"roomType":"short name","estimatedAreaM2":number or null,` +
    `"placements":[{"kind":"${ITEM_KINDS.join('|')}","item":"short name","x":0-100,"y":0-100,"photoIndex":0,"reason":"one short sentence"}],` +
    '"products":[{"kind":"same kinds","query":"one or two simple words to search a rental catalog","quantity":number}]}. ' +
    'x and y are percentages of the photo from 0 to 100, NOT pixels (x from the left, y from the top; the middle of the photo is 50 and 50). Give every item its own spot. photoIndex is the number of the photo, starting at 0. ' +
    'The area is only a rough guess. Do not write prices: the app finds real products and calculates the cost.',
  buildPrompt: ({ photoCount }) =>
    `${photoCount} photo(s) of the room are attached. Suggest the places for the stage, screens, lighting, sound and seating, and the products to search for.`,
  parse: parseScanAnswer,
  mockAnswer: ({ photoCount }) => ({
    roomType: 'Hall',
    estimatedAreaM2: 120,
    placements: [
      { kind: 'stage', item: 'Stage', x: 50, y: 22, reason: 'The far wall gives everyone a clear view.', photoIndex: 0 },
      { kind: 'screen', item: 'Screens', x: 50, y: 8, reason: 'Above the stage, seen from every seat.', photoIndex: 0 },
      { kind: 'chair', item: 'Chairs', x: 50, y: 60, reason: 'The open floor in the middle.', photoIndex: 0 },
      { kind: 'sound', item: 'Speakers', x: 12, y: 40, reason: 'On the sides, so the sound reaches the back.', photoIndex: Math.min(1, photoCount - 1) },
      { kind: 'lighting', item: 'Lights', x: 85, y: 12, reason: 'Near the ceiling, away from the screens.', photoIndex: 0 },
    ],
    products: [
      { kind: 'chair', query: 'chair', quantity: 60 },
      { kind: 'stage', query: 'stage', quantity: 1 },
      { kind: 'screen', query: 'screen', quantity: 2 },
      { kind: 'sound', query: 'speaker', quantity: 2 },
      { kind: 'lighting', query: 'light', quantity: 4 },
    ],
  }),
};
