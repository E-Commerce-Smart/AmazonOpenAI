// OWNER: Wadea (wadea) — small rules of page #35 Order Details (no Angular, easy to unit test).
import type { Order } from '@data/models/order.model';

/** The customer can cancel only an order that is still "pending" (not paid, the seller has not started). */
export function canCancelOrder(order: Order): boolean {
  return order.status === 'pending' && !order.paymentId;
}

/** An order that is still waiting for its payment can be paid from the details page. */
export function canPayOrder(order: Order): boolean {
  return order.status === 'pending' && !order.paymentId;
}

/** What changes in the database when the customer cancels the order. */
export function cancelOrderChanges(order: Order, userId: string, nowIso: string): Pick<Order, 'status' | 'statusHistory'> {
  if (!canCancelOrder(order)) throw new Error('This order can no longer be cancelled.');
  return {
    status: 'cancelled',
    statusHistory: [...(order.statusHistory ?? []), { status: 'cancelled', at: nowIso, byUserId: userId }],
  };
}
