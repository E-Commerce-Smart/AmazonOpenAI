// Module #1 AI Event Designer — the maths and the rules (no Angular, easy to unit test).
// The AI only names the things the event needs. Prices, quantities in stock, totals and cart lines are decided HERE,
// from the real products of the catalog.
import { rentalDays } from '@core/rental-engine';
import type { Cart } from '@data/models/cart.model';
import type { NewEventRequirement } from '@data/models/event-requirement.model';
import type { Product } from '@data/models/product.model';

export type CartLine = Cart['items'][number];
export type RequirementCategory = NewEventRequirement['category'];
export type BuyOrRent = 'buy' | 'rent';

/** What the AI may ask for. Anything else becomes 'other'. */
export const ITEM_KINDS = ['table', 'chair', 'stage', 'screen', 'lighting', 'sound', 'decor', 'other'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/** The platform prices are in JOD; products in another currency are not used, so a total never mixes currencies. */
export const DESIGN_CURRENCY = 'JOD';
/** One kind of item may be asked at most this many times (a wrong answer cannot fill the cart with thousands). */
export const MAX_ITEM_QUANTITY = 500;

/** One thing the AI asked for, with the real product we found for it (or none). */
export interface DesignItem {
  key: string;
  kind: ItemKind;
  query: string;
  /** What the AI asked for. The units that count are given by quantityOf(). */
  quantity: number;
  product: Product | null;
  mode: BuyOrRent;
}

export interface DesignZone {
  name: string;
  items: DesignItem[];
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

export function stockOf(product: Product): number {
  return Math.max(0, product.quantity.total - product.quantity.sold);
}

export function canBuy(product: Product): boolean {
  return product.offerType !== 'rent' && !!product.salePrice && stockOf(product) > 0;
}

export function canRent(product: Product): boolean {
  return product.offerType !== 'sale' && !!product.rentPriceDaily && product.quantity.total > 0;
}

/** A product is useful for the design when we can price it and it is in the platform currency. */
export function isUsable(product: Product): boolean {
  return product.currency === DESIGN_CURRENCY && (canBuy(product) || canRent(product));
}

/** Buying is the first choice; a product that can only be rented starts as a rent item. */
export function defaultModeOf(product: Product): BuyOrRent {
  return canBuy(product) ? 'buy' : 'rent';
}

/** Units we can really give: never more than the product has. */
export function availableUnits(product: Product, mode: BuyOrRent): number {
  return mode === 'buy' ? stockOf(product) : product.quantity.total;
}

/** The units used for the price and the cart: what the AI asked for, at least 1, at most what is available. */
export function quantityOf(item: DesignItem): number {
  if (!item.product) return 0;
  return Math.min(Math.max(1, item.quantity), availableUnits(item.product, item.mode));
}

/** Rent days of the event. The return day is not billed (see rental engine) and the minimum is 1 day. */
export function eventDays(startDate: string, endDate: string): number {
  return Math.max(1, rentalDays(startDate, endDate));
}

export function costOf(item: DesignItem, days: number): number {
  if (!item.product) return 0;
  const units = quantityOf(item);
  if (item.mode === 'rent') return round3(units * (item.product.rentPriceDaily ?? 0) * days);
  return round3(units * (item.product.salePrice ?? 0));
}

export function zoneSubtotal(zone: DesignZone, days: number): number {
  return round3(zone.items.reduce((total, item) => total + costOf(item, days), 0));
}

export function designTotal(zones: DesignZone[], days: number): number {
  return round3(zones.reduce((total, zone) => total + zoneSubtotal(zone, days), 0));
}

export function isOverBudget(total: number, budget: number): boolean {
  return total > budget;
}

/** The items we found a real product for. Only these are priced, added to the cart or to the requirements. */
export function pricedItems(zones: DesignZone[]): DesignItem[] {
  return zones.flatMap((zone) => zone.items).filter((item) => item.product !== null);
}

export function withMode(zones: DesignZone[], itemKey: string, mode: BuyOrRent): DesignZone[] {
  return zones.map((zone) => ({ ...zone, items: zone.items.map((item) => (item.key === itemKey ? { ...item, mode } : item)) }));
}

export function cartLineFor(item: DesignItem, startDate: string, endDate: string): CartLine | null {
  const product = item.product;
  if (!product) return null;
  const isRent = item.mode === 'rent';
  return {
    lineId: isRent ? `rent-${product.id}-${startDate}-${endDate}` : `buy-${product.id}`,
    itemType: 'product',
    itemId: product.id,
    companyId: product.companyId,
    mode: item.mode,
    quantity: quantityOf(item),
    ...(isRent ? { rentStart: startDate, rentEnd: endDate } : {}),
    unitPriceSnapshot: (isRent ? product.rentPriceDaily : product.salePrice) ?? 0,
    nameSnapshot: product.name,
    imageSnapshot: (product.images ?? [])[0] ?? '',
  };
}

/** Puts the lines in the cart. A line that is already there gets more units, but never more than the product has. */
export function mergeCartLines(existing: CartLine[], newLines: CartLine[], limitOf: (line: CartLine) => number): CartLine[] {
  let merged = [...existing];
  for (const line of newLines) {
    const found = merged.find((item) => item.lineId === line.lineId);
    if (!found) {
      merged = [...merged, line];
      continue;
    }
    const quantity = Math.min(found.quantity + line.quantity, limitOf(line));
    merged = merged.map((item) => (item.lineId === line.lineId ? { ...item, quantity } : item));
  }
  return merged;
}

const REQUIREMENT_CATEGORY: Record<ItemKind, RequirementCategory> = {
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
export function requirementFor(eventId: string, item: DesignItem, days: number): NewEventRequirement | null {
  if (!item.product) return null;
  return {
    eventId,
    label: item.product.name,
    category: REQUIREMENT_CATEGORY[item.kind],
    quantity: quantityOf(item),
    priority: 'medium',
    status: 'linked',
    estimatedCost: costOf(item, days),
    linkedItem: { type: 'product', id: item.product.id, mode: item.mode },
  };
}
