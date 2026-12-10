// OWNER: Wadea (wadea) — small rules of page #33 Order Confirmation (no Angular, easy to unit test).
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';

/** After Stripe, the webhook confirms the order a few seconds later: the page asks again every 2 seconds, at most 10 times. */
export const STRIPE_POLL_INTERVAL_MS = 2000;
export const STRIPE_MAX_POLLS = 10;

/** True while the customer came back from Stripe but the webhook has not confirmed an order yet. */
export function isWaitingForStripe(orders: Order[]): boolean {
  return orders.some((order) => order.status === 'pending' && !order.paymentId);
}

/** A confirmed order whose stock was not reduced yet (the mock payment reduces it at once, so it is already marked). */
export function needsStockReduction(order: Order): boolean {
  return order.status === 'confirmed' && !order.stockReducedAt;
}

/** The page opens as /shop/confirmation/<id>?order=<id1,id2>. The id in the path always comes first. */
export function orderIdsOf(pathId: string, queryValue: string | null): string[] {
  const queryIds = (queryValue ?? '').split(',').map((id) => id.trim()).filter((id) => id !== '');
  return [...new Set([pathId, ...queryIds])];
}

/** The orders of the user, with the order of the path first. Orders of other users look as if they do not exist. */
export function ownOrders(orders: Order[], userId: string): Order[] {
  return orders.filter((order) => order.userId === userId);
}

/** One sentence about the money, written for the customer. */
export function paymentNote(payment: Payment | null): string {
  if (!payment) return '';
  if (payment.method === 'cash-on-delivery') return 'You pay the courier when the order arrives.';
  return payment.status === 'paid' ? 'Your payment was received.' : 'Your payment is waiting.';
}

export function nextSteps(order: Order): string[] {
  const isPickup = order.delivery.method === 'pickup';
  return [
    'The seller checks your order and prepares it.',
    isPickup
      ? 'You will be told when it is ready. Pick it up from the seller.'
      : `It is delivered to ${order.delivery.address.line1}, ${order.delivery.address.city}.`,
    'Follow the status in My orders.',
  ];
}
