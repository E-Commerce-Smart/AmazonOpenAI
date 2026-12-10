// OWNER: Wadea (wadea) — plain functions of the AI Shopping Assistant (no Angular, easy to unit test).
// Money and stock are calculated here, never by the model.
import type { Cart } from '@data/models/cart.model';
import type { NewEventRequirement } from '@data/models/event-requirement.model';
import type { Product } from '@data/models/product.model';

export type CartLine = Cart['items'][number];

export const MAX_CARDS = 6;
export const MAX_ALTERNATIVES = 2;
export const QUICK_REPLIES = ['Show cheaper options', 'I want to rent it', 'Show more options'];

/** One result card on the page. Services only link to their page; products can also be added. */
export interface ShoppingCard {
  type: 'product' | 'service';
  id: string;
  name: string;
  priceText: string;
  product: Product | null;
  /** Other real products of the same category, shown under a product card. */
  alternatives?: Alternative[];
}

export interface Alternative {
  id: string;
  name: string;
  priceText: string;
}

export function stockOf(product: Product): number {
  return Math.max(0, product.quantity.total - product.quantity.sold);
}

export function canBuy(product: Product): boolean {
  return product.offerType !== 'rent' && !!product.salePrice && stockOf(product) > 0;
}

export function canRent(product: Product): boolean {
  return product.offerType !== 'sale' && !!product.rentPriceDaily;
}

export function priceTextOf(product: Product): string {
  const parts: string[] = [];
  if (product.offerType !== 'rent' && product.salePrice) parts.push(`${product.salePrice.toFixed(3)} ${product.currency}`);
  if (product.offerType !== 'sale' && product.rentPriceDaily) parts.push(`${product.rentPriceDaily.toFixed(3)} ${product.currency} per day`);
  return parts.join(' · ');
}

/** The units to put in the cart: what the customer asked for, at least 1, at most what is in stock. */
export function quantityToAdd(askedQuantity: number, product: Product): number {
  return Math.min(Math.max(1, askedQuantity), stockOf(product));
}

export function buyLineFor(product: Product, quantity: number): CartLine {
  return {
    lineId: `buy-${product.id}`,
    itemType: 'product',
    itemId: product.id,
    companyId: product.companyId,
    mode: 'buy',
    quantity,
    unitPriceSnapshot: product.salePrice ?? 0,
    nameSnapshot: product.name,
    imageSnapshot: (product.images ?? [])[0] ?? '',
  };
}

/** Adds the line. If the product is already in the cart for buying, the quantities are added but never pass the stock. */
export function addBuyLine(items: CartLine[], line: CartLine, stock: number): CartLine[] {
  const existingLine = items.find((item) => item.lineId === line.lineId);
  if (!existingLine) return [...items, line];
  const newQuantity = Math.min(existingLine.quantity + line.quantity, stock);
  return items.map((item) => (item.lineId === line.lineId ? { ...item, quantity: newQuantity } : item));
}

/** A line of the event checklist that already points to the chosen product. The user can edit it later. */
export function requirementFor(eventId: string, product: Product, quantity: number, mode: 'buy' | 'rent'): NewEventRequirement {
  return {
    eventId,
    label: product.name,
    category: 'other',
    quantity,
    priority: 'medium',
    status: 'linked',
    linkedItem: { type: 'product', id: product.id, mode },
  };
}

/** Keeps the first card of every item and no more than MAX_CARDS. */
export function uniqueCards(cards: ShoppingCard[]): ShoppingCard[] {
  const seen = new Set<string>();
  const unique: ShoppingCard[] = [];
  for (const card of cards) {
    const key = `${card.type}:${card.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(card);
  }
  return unique.slice(0, MAX_CARDS);
}

/** The price the customer compares: the sale price when the product can be bought, else the daily rent. */
function comparePriceOf(product: Product): number {
  return canBuy(product) ? (product.salePrice ?? 0) : (product.rentPriceDaily ?? 0);
}

/**
 * Other published products of the same category that work the same way (buy or rent).
 * The closest price comes first, so the customer sees real options and never invented ones.
 */
export function alternativesFor(product: Product, candidates: Product[]): Product[] {
  const wantsToBuy = canBuy(product);
  const ownPrice = comparePriceOf(product);
  return candidates
    .filter((candidate) => candidate.id !== product.id && candidate.status === 'published' && candidate.categoryId === product.categoryId)
    .filter((candidate) => (wantsToBuy ? canBuy(candidate) : canRent(candidate)))
    .sort((first, second) => Math.abs(comparePriceOf(first) - ownPrice) - Math.abs(comparePriceOf(second) - ownPrice))
    .slice(0, MAX_ALTERNATIVES);
}
