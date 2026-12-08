// Module #2 AI Room Scanner — the rules and the maths (no Angular, easy to unit test).
// The AI only looks at the photos and says where things could go and what to search for. Real products, prices,
// quantities in stock and the cart lines are decided HERE from the catalog.
import type { Cart } from '@data/models/cart.model';
import type { NewEventRequirement } from '@data/models/event-requirement.model';
import type { Product } from '@data/models/product.model';

export type CartLine = Cart['items'][number];

/** What the AI may name. Anything else becomes 'other'. */
export const ITEM_KINDS = ['table', 'chair', 'stage', 'screen', 'lighting', 'sound', 'decor', 'other'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const MAX_PHOTOS = 3;
/** The platform prices are in JOD; products in another currency are not used. */
export const SCAN_CURRENCY = 'JOD';
export const MAX_ITEM_QUANTITY = 500;

/** One suggested place for something, on one photo. x and y are percentages of the photo (0 = left / top). */
export interface Placement {
  kind: ItemKind;
  /** Short name of the thing, like "Stage". */
  item: string;
  x: number;
  y: number;
  reason: string;
  photoIndex: number;
}

/** A thing to find in the catalog, with the real product we found for it (or none). */
export interface RoomItem {
  key: string;
  kind: ItemKind;
  query: string;
  quantity: number;
  product: Product | null;
}

/** A numbered dot drawn on a photo. The number is the place in the legend. */
export interface Marker {
  number: number;
  x: number;
  y: number;
  label: string;
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

export function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

export function stockOf(product: Product): number {
  return Math.max(0, product.quantity.total - product.quantity.sold);
}

export function canBuy(product: Product): boolean {
  return product.offerType !== 'rent' && !!product.salePrice && stockOf(product) > 0;
}

export function canRent(product: Product): boolean {
  return product.offerType !== 'sale' && !!product.rentPriceDaily && product.quantity.total > 0;
}

/** A product is useful when we can price it and it is in the platform currency. */
export function isUsable(product: Product): boolean {
  return product.currency === SCAN_CURRENCY && (canBuy(product) || canRent(product));
}

/** Only items that can be bought go to the cart. A product that can only be rented goes to the event requirements. */
export function isBuyable(item: RoomItem): boolean {
  return item.product !== null && canBuy(item.product);
}

/** The units we can really give: what the AI asked for, at least 1, at most what the product has. */
export function quantityOf(item: RoomItem): number {
  if (!item.product) return 0;
  const available = isBuyable(item) ? stockOf(item.product) : item.product.quantity.total;
  return Math.min(Math.max(1, item.quantity), available);
}

/** The price to buy the units. Rent-only items cost nothing here because rent depends on the days. */
export function costOf(item: RoomItem): number {
  if (!item.product || !isBuyable(item)) return 0;
  return round3(quantityOf(item) * (item.product.salePrice ?? 0));
}

export function buyTotal(items: RoomItem[]): number {
  return round3(items.reduce((total, item) => total + costOf(item), 0));
}

export function foundItems(items: RoomItem[]): RoomItem[] {
  return items.filter((item) => item.product !== null);
}

/** The first found product of the same kind, so the legend can link a place to a product. */
export function productItemFor(items: RoomItem[], kind: ItemKind): RoomItem | null {
  return foundItems(items).find((item) => item.kind === kind) ?? null;
}

/** The dots of one photo. Numbers follow the whole list, so the legend and every photo use the same numbers. */
export function markersOfPhoto(placements: Placement[], photoIndex: number, photoCount: number): Marker[] {
  const lastPhoto = Math.max(0, photoCount - 1);
  return placements
    .map((placement, index) => ({ placement, number: index + 1 }))
    .filter(({ placement }) => Math.min(placement.photoIndex, lastPhoto) === photoIndex)
    .map(({ placement, number }) => ({ number, x: clampPercent(placement.x), y: clampPercent(placement.y), label: placement.item }));
}

export function buyLineFor(item: RoomItem): CartLine | null {
  const product = item.product;
  if (!product || !isBuyable(item)) return null;
  return {
    lineId: `buy-${product.id}`,
    itemType: 'product',
    itemId: product.id,
    companyId: product.companyId,
    mode: 'buy',
    quantity: quantityOf(item),
    unitPriceSnapshot: product.salePrice ?? 0,
    nameSnapshot: product.name,
    imageSnapshot: (product.images ?? [])[0] ?? '',
  };
}

/** Puts the lines in the cart. A line that is already there gets more units, but never more than the stock. */
export function mergeCartLines(existing: CartLine[], newLines: CartLine[], stockOfLine: (line: CartLine) => number): CartLine[] {
  let merged = [...existing];
  for (const line of newLines) {
    const found = merged.find((item) => item.lineId === line.lineId);
    if (!found) {
      merged = [...merged, line];
      continue;
    }
    const quantity = Math.min(found.quantity + line.quantity, stockOfLine(line));
    merged = merged.map((item) => (item.lineId === line.lineId ? { ...item, quantity } : item));
  }
  return merged;
}

const REQUIREMENT_CATEGORY: Record<ItemKind, NewEventRequirement['category']> = {
  table: 'furniture',
  chair: 'furniture',
  stage: 'stage',
  screen: 'screens',
  lighting: 'sound-lighting',
  sound: 'sound-lighting',
  decor: 'decor',
  other: 'other',
};

/** A checklist line of the event that already points to the real product. The user can edit it later. */
export function requirementFor(eventId: string, item: RoomItem): NewEventRequirement | null {
  if (!item.product) return null;
  return {
    eventId,
    label: item.product.name,
    category: REQUIREMENT_CATEGORY[item.kind],
    quantity: quantityOf(item),
    priority: 'medium',
    status: 'linked',
    ...(isBuyable(item) ? { estimatedCost: costOf(item) } : {}),
    linkedItem: { type: 'product', id: item.product.id, mode: isBuyable(item) ? 'buy' : 'rent' },
  };
}

/** Everything the page shows after a scan. */
export interface ScanResult {
  /** The photos as small data URLs (already resized), in the order the user chose them. */
  photos: string[];
  roomType: string;
  estimatedAreaM2: number | null;
  placements: Placement[];
  items: RoomItem[];
}
