// OWNER: Wadea (wadea) — pure cart maths for page #30 (no Angular, easy to unit test).
import { checkRentalRequest, type RentalBlock } from '@core/rental-engine';
import type { Cart } from '@data/models/cart.model';
import type { Product } from '@data/models/product.model';

export type CartLine = Cart['items'][number];

/** One cart line together with what we know about its product right now. */
export interface CartEntry {
  line: CartLine;
  product: Product | null;
  /** The most units the user may have: stock for "buy", free units on the dates for "rent". */
  maxQuantity: number;
  /** A message when the line cannot be bought or rented as it is. `null` = all fine. */
  problem: string | null;
  /** The money of this line (rent lines: the rent only, delivery and deposit are listed below). */
  lineTotal: number;
  /** Rent lines only: delivery fee and refundable deposit of the line. */
  deliveryFee: number;
  depositAmount: number;
}

export interface CartSummary {
  subtotal: number;
  deliveryFee: number;
  depositAmount: number;
  total: number;
}

const NOT_AVAILABLE = 'This product is no longer available.';

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

export function buyLinesOf(items: CartLine[] | undefined): CartLine[] {
  return (items ?? []).filter((item) => item.mode === 'buy');
}

export function rentLinesOf(items: CartLine[] | undefined): CartLine[] {
  return (items ?? []).filter((item) => item.mode === 'rent');
}

/** Works out the limit, the problem and the money of one "buy" line. */
function buyEntryOf(line: CartLine, product: Product | null): CartEntry {
  const lineTotal = round3(line.quantity * line.unitPriceSnapshot);
  const base = { line, product, lineTotal, deliveryFee: 0, depositAmount: 0 };

  const canBeBought = !!product && product.status === 'published' && product.offerType !== 'rent';
  if (!product || !canBeBought) return { ...base, maxQuantity: 0, problem: NOT_AVAILABLE };

  const inStock = Math.max(0, product.quantity.total - product.quantity.sold);
  if (inStock === 0) return { ...base, maxQuantity: 0, problem: 'This product is out of stock.' };
  if (line.quantity > inStock) return { ...base, maxQuantity: inStock, problem: `Only ${inStock} in stock.` };
  return { ...base, maxQuantity: inStock, problem: null };
}

/** Works out the limit, the problem and the money of one "rent" line, with the rental rules. */
function rentEntryOf(line: CartLine, product: Product | null, productRentals: RentalBlock[], today: string): CartEntry {
  if (!product) return { line, product, maxQuantity: 0, problem: NOT_AVAILABLE, lineTotal: 0, deliveryFee: 0, depositAmount: 0 };

  const check = checkRentalRequest(product, productRentals, {
    startDate: line.rentStart ?? '',
    endDate: line.rentEnd ?? '',
    quantity: line.quantity,
    today,
  });
  return {
    line,
    product,
    maxQuantity: check.availableUnits,
    problem: check.canRent ? null : check.problems.join(' '),
    lineTotal: check.quote?.rentCost ?? 0,
    deliveryFee: check.quote?.deliveryFee ?? 0,
    depositAmount: check.quote?.depositAmount ?? 0,
  };
}

export function buildEntry(input: { line: CartLine; product: Product | null; productRentals: RentalBlock[]; today: string }): CartEntry {
  const { line, product, productRentals, today } = input;
  if (line.mode === 'rent') return rentEntryOf(line, product, productRentals, today);
  return buyEntryOf(line, product);
}

/** Adds up the lines of one group (all "buy" lines or all "rent" lines). */
export function summaryOf(entries: CartEntry[]): CartSummary {
  const sum = (field: 'lineTotal' | 'deliveryFee' | 'depositAmount'): number =>
    round3(entries.reduce((total, entry) => total + entry[field], 0));
  const subtotal = sum('lineTotal');
  const deliveryFee = sum('deliveryFee');
  const depositAmount = sum('depositAmount');
  return { subtotal, deliveryFee, depositAmount, total: round3(subtotal + deliveryFee + depositAmount) };
}

/** A group can go to checkout when it has lines and none of them has a problem. */
export function canCheckout(entries: CartEntry[]): boolean {
  return entries.length > 0 && entries.every((entry) => entry.problem === null);
}

export function canDecrease(entry: CartEntry): boolean {
  return entry.line.quantity > 1;
}

export function canIncrease(entry: CartEntry): boolean {
  return entry.line.quantity < entry.maxQuantity;
}

/** The same lines with a new quantity for one line. A quantity below 1 changes nothing. */
export function withQuantity(items: CartLine[], lineId: string, quantity: number): CartLine[] {
  if (!Number.isInteger(quantity) || quantity < 1) return items;
  return items.map((item) => (item.lineId === lineId ? { ...item, quantity } : item));
}

export function withoutLine(items: CartLine[], lineId: string): CartLine[] {
  return items.filter((item) => item.lineId !== lineId);
}
