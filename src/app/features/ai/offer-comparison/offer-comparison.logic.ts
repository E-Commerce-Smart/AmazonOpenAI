// AI #4 Smart Offer Comparison — the facts are calculated here from the catalog. The AI only explains them.
import type { Cart } from '@data/models/cart.model';
import type { Product } from '@data/models/product.model';

export const MIN_OFFERS = 2;
export const MAX_OFFERS = 5;

export interface OfferFacts {
  id: string;
  name: string;
  company: string;
  city: string;
  offerType: Product['offerType'];
  priceText: string;
  /** The lowest price the customer can pay today: sale price, or the daily rent price. Used to compare. */
  mainPrice: number;
  currency: string;
  stockLeft: number;
  availabilityText: string;
  deliveryText: string;
  ratingText: string;
  condition: string;
  termsText: string;
}

export function stockLeft(product: Product): number {
  return Math.max(0, product.quantity.total - product.quantity.sold);
}

function priceTextOf(product: Product): string {
  const parts: string[] = [];
  if (product.offerType !== 'rent' && product.salePrice !== undefined) parts.push(`Buy ${product.salePrice} ${product.currency}`);
  if (product.offerType !== 'sale' && product.rentPriceDaily !== undefined) parts.push(`Rent ${product.rentPriceDaily} ${product.currency}/day`);
  return parts.join(' · ') || 'No price';
}

function mainPriceOf(product: Product): number {
  const prices: number[] = [];
  if (product.offerType !== 'rent' && product.salePrice !== undefined) prices.push(product.salePrice);
  if (product.offerType !== 'sale' && product.rentPriceDaily !== undefined) prices.push(product.rentPriceDaily);
  return prices.length > 0 ? Math.min(...prices) : 0;
}

function termsTextOf(product: Product): string {
  const terms = product.rentalTerms;
  if (!terms) return 'Sale item: no rental terms.';
  return `${terms.minDays}-${terms.maxDays} days, deposit ${terms.depositAmount} ${product.currency}, ${terms.cancellationPolicy}`;
}

/** Every number and text that the table shows comes from here (never from the model). */
export function buildOfferFacts(product: Product): OfferFacts {
  const delivery = product.rentalTerms?.deliveryFee;
  return {
    id: product.id,
    name: product.name,
    company: product.company.name,
    city: product.location.city,
    offerType: product.offerType,
    priceText: priceTextOf(product),
    mainPrice: mainPriceOf(product),
    currency: product.currency,
    stockLeft: stockLeft(product),
    availabilityText: `${product.availability.from} to ${product.availability.to}`,
    deliveryText: delivery === undefined ? 'Not stated' : delivery === 0 ? 'Free' : `${delivery} ${product.currency}`,
    ratingText: product.rating.count > 0 ? `${product.rating.average.toFixed(1)} (${product.rating.count} reviews)` : 'No reviews yet',
    condition: product.condition,
    termsText: termsTextOf(product),
  };
}

/** Adds or removes an offer from the selection. The 6th offer is ignored. */
export function toggleSelection(selectedIds: string[], id: string): string[] {
  if (selectedIds.includes(id)) return selectedIds.filter((selectedId) => selectedId !== id);
  if (selectedIds.length >= MAX_OFFERS) return selectedIds;
  return [...selectedIds, id];
}

export function canCompare(selectedIds: string[]): boolean {
  return selectedIds.length >= MIN_OFFERS && selectedIds.length <= MAX_OFFERS;
}

/** Search the catalog list by words in name, company, city and tags. */
export function searchProducts(products: Product[], text: string): Product[] {
  const words = text.toLowerCase().split(/\s+/).filter((word) => word.length > 0);
  return products.filter((product) => {
    const haystack = `${product.name} ${product.company.name} ${product.location.city} ${(product.tags ?? []).join(' ')}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/** The best offer must be one of the offers the customer selected. Anything else is dropped. */
export function validBestId(bestId: string | null, selectedIds: string[]): string | null {
  return bestId !== null && selectedIds.includes(bestId) ? bestId : null;
}

/** Only sale offers with stock can go in the cart here. A rental needs dates: the product page asks for them. */
export function canAddToCart(product: Product): boolean {
  return product.offerType !== 'rent' && product.salePrice !== undefined && stockLeft(product) > 0;
}

/** Puts one piece of the product in the cart, never more than the stock. */
export function addOneToCartItems(items: Cart['items'], product: Product): Cart['items'] {
  const existing = items.find((item) => item.itemType === 'product' && item.itemId === product.id && item.mode === 'buy');
  if (existing) {
    const quantity = Math.min(existing.quantity + 1, stockLeft(product));
    return items.map((item) => (item.lineId === existing.lineId ? { ...item, quantity } : item));
  }
  return [
    ...items,
    {
      lineId: `buy-${product.id}`,
      itemType: 'product',
      itemId: product.id,
      companyId: product.companyId,
      mode: 'buy',
      quantity: 1,
      unitPriceSnapshot: product.salePrice ?? 0,
      nameSnapshot: product.name,
      imageSnapshot: product.images?.[0] ?? '',
    },
  ];
}
