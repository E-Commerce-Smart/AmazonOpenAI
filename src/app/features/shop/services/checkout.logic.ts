// OWNER: Wadea (wadea) — pure checkout maths for page #31 (no Angular, easy to unit test).
// A cart with products of several companies becomes one order per company (see the Order model).
import type { NewOrder, Order } from '@data/models/order.model';
import type { CartEntry } from './cart.logic';

export type DeliveryMethod = 'delivery' | 'pickup';

/** Delivery fee of ONE order (every company delivers its own order). Pick-up is free. */
export const DELIVERY_FEE_PER_ORDER = 3;
const PICKUP_ADDRESS_LINE = 'Pick-up from the seller';

/** A "buy" line with the price the customer will really pay (the price of the product today). */
export interface CheckoutItem {
  entry: CartEntry;
  unitPrice: number;
  lineTotal: number;
  /** True when the product price is not the price that was in the cart. */
  priceChanged: boolean;
}

/** The items of one company = one order. */
export interface CheckoutGroup {
  companyId: string;
  items: CheckoutItem[];
}

export interface OrderTotals {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
}

export interface CustomerDetails {
  recipientName: string;
  phone: string;
  email: string;
  line1: string;
  city: string;
  notes: string;
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

/** Prices every "buy" line with the current product price, because the cart only keeps a snapshot. */
export function toCheckoutItems(entries: CartEntry[]): CheckoutItem[] {
  return entries
    .filter((entry) => entry.line.mode === 'buy')
    .map((entry) => {
      const unitPrice = entry.product?.salePrice ?? entry.line.unitPriceSnapshot;
      return {
        entry,
        unitPrice,
        lineTotal: round3(unitPrice * entry.line.quantity),
        priceChanged: unitPrice !== entry.line.unitPriceSnapshot,
      };
    });
}

export function groupByCompany(items: CheckoutItem[]): CheckoutGroup[] {
  const groups: CheckoutGroup[] = [];
  for (const item of items) {
    const existingGroup = groups.find((group) => group.companyId === item.entry.line.companyId);
    if (existingGroup) existingGroup.items.push(item);
    else groups.push({ companyId: item.entry.line.companyId, items: [item] });
  }
  return groups;
}

/** The messages of the lines that cannot be bought (out of stock, product removed...). */
export function problemsOf(items: CheckoutItem[]): string[] {
  return items.filter((item) => item.entry.problem).map((item) => `${item.entry.line.nameSnapshot}: ${item.entry.problem}`);
}

/** What one order pays for delivery and its shipment (Aramex). Without it the flat fee is used. */
export interface GroupDelivery {
  fee: number;
  shipping: Order['shipping'] | null;
}

export function orderTotals(group: CheckoutGroup, method: DeliveryMethod, delivery?: GroupDelivery): OrderTotals {
  const subtotal = round3(group.items.reduce((sum, item) => sum + item.lineTotal, 0));
  const flatFee = method === 'delivery' ? DELIVERY_FEE_PER_ORDER : 0;
  const deliveryFee = delivery ? delivery.fee : flatFee;
  return { subtotal, deliveryFee, discount: 0, total: round3(subtotal + deliveryFee) };
}

/** The totals of the whole checkout = the totals of all its orders added up. `deliveries` has one entry per group. */
export function checkoutTotals(groups: CheckoutGroup[], method: DeliveryMethod, deliveries?: GroupDelivery[]): OrderTotals {
  const all = groups.map((group, index) => orderTotals(group, method, deliveries?.[index]));
  const sum = (field: keyof OrderTotals): number => round3(all.reduce((total, totals) => total + totals[field], 0));
  return { subtotal: sum('subtotal'), deliveryFee: sum('deliveryFee'), discount: sum('discount'), total: sum('total') };
}

/** One order record. It starts as "pending": it is paid on the payment page. */
export function buildOrder(input: {
  group: CheckoutGroup;
  userId: string;
  orderNo: string;
  method: DeliveryMethod;
  details: CustomerDetails;
  eventId?: string;
  delivery?: GroupDelivery;
  nowIso: string;
}): NewOrder {
  const { group, userId, orderNo, method, details, eventId, delivery, nowIso } = input;
  const isPickup = method === 'pickup';
  const notes = details.notes.trim();

  return {
    orderNo,
    userId,
    companyId: group.companyId,
    // The cart saves "no event" as an empty text; the order keeps the field out instead.
    eventId: eventId || undefined,
    contactEmail: details.email,
    notes: notes === '' ? undefined : notes,
    items: group.items.map((item) => ({
      productId: item.entry.line.itemId,
      name: item.entry.line.nameSnapshot,
      imageUrl: item.entry.line.imageSnapshot,
      quantity: item.entry.line.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
    totals: { ...orderTotals(group, method, delivery), currency: group.items[0]?.entry.product?.currency ?? 'JOD' },
    delivery: {
      address: {
        recipientName: details.recipientName,
        phone: details.phone,
        line1: isPickup ? PICKUP_ADDRESS_LINE : details.line1,
        city: isPickup ? '' : details.city,
      },
      method,
    },
    shipping: delivery?.shipping ?? undefined,
    status: 'pending',
    statusHistory: [{ status: 'pending', at: nowIso, byUserId: userId }],
  };
}
