// OWNER: Wadea (wadea) — pure maths and rules of the MOCK payment of page #32 (no Angular, easy to unit test).
// No card number is ever asked for or stored: the method is only a label.
import type { Order } from '@data/models/order.model';
import type { NewPayment, Payment } from '@data/models/payment.model';

// The shop pays only by card (Visa through Stripe). 'cash-on-delivery' and 'wallet' stay in the type so old payments still show.
export type PaymentMethod = 'card' | 'cash-on-delivery' | 'wallet';

export interface PaymentMethodOption {
  value: PaymentMethod;
  label: string;
  hint: string;
}

/** The only way to pay. Without Stripe (local development) the same card choice runs the demo payment. */
export const PAYMENT_METHODS: PaymentMethodOption[] = [
  { value: 'card', label: 'Visa / credit card', hint: 'Demo payment: no card details are asked for.' },
];

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

/** The page opens with `?order=id1,id2`. Empty parts and repeated ids are dropped. */
export function parseOrderIds(queryValue: string | null): string[] {
  const ids = (queryValue ?? '').split(',').map((id) => id.trim()).filter((id) => id !== '');
  return [...new Set(ids)];
}

export function totalToPay(orders: Order[]): number {
  return round3(orders.reduce((sum, order) => sum + order.totals.total, 0));
}

export function currencyOf(orders: Order[]): Payment['currency'] {
  return orders[0]?.totals.currency ?? 'JOD';
}

/** A message when these orders cannot be paid now. `null` = they can. */
export function paymentProblem(orders: Order[], userId: string): string | null {
  if (orders.length === 0) return 'We could not find the order to pay.';
  if (orders.some((order) => order.userId !== userId)) return 'We could not find the order to pay.';
  if (orders.some((order) => order.status !== 'pending' || order.paymentId)) return 'This order was already paid.';
  const currencies = new Set(orders.map((order) => order.totals.currency));
  if (currencies.size > 1) return 'These orders use different currencies. Pay them one by one from My orders.';
  return null;
}

/** Card and wallet are paid at once. Cash on delivery is paid to the courier, so it stays "pending". */
export function paymentStatusFor(method: PaymentMethod): Payment['status'] {
  return method === 'cash-on-delivery' ? 'pending' : 'paid';
}

export function buildPayment(input: { orders: Order[]; userId: string; method: PaymentMethod; reference: string; nowIso: string }): NewPayment {
  const { orders, userId, method, reference, nowIso } = input;
  const status = paymentStatusFor(method);
  return {
    userId,
    amount: totalToPay(orders),
    currency: currencyOf(orders),
    method,
    status,
    mock: true,
    reference,
    targets: orders.map((order) => ({ type: 'order', id: order.id })),
    paidAt: status === 'paid' ? nowIso : undefined,
  };
}

/** After the payment the seller can start: the order is "confirmed" and points to its payment. */
export function orderChangesAfterPayment(order: Order, paymentId: string, userId: string, nowIso: string): Partial<Order> {
  return {
    status: 'confirmed',
    paymentId,
    statusHistory: [...(order.statusHistory ?? []), { status: 'confirmed', at: nowIso, byUserId: userId }],
  };
}

/** How many units of every product the orders take out of the stock. */
export function soldQuantities(orders: Order[]): Map<string, number> {
  const quantities = new Map<string, number>();
  for (const order of orders) {
    for (const item of order.items ?? []) {
      quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
    }
  }
  return quantities;
}
