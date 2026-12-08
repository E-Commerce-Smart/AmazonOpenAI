// OWNER: Wadea (wadea) — small plain functions for the "My Orders" page (easy to test, no Angular).
import type { Order } from '@data/models/order.model';

export type OrderFilter = 'all' | Order['status'];

export const ORDER_FILTERS: OrderFilter[] = ['all', 'pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'refunded'];

/** The orders of one filter, the newest first. */
export function filterOrders(orders: Order[], filter: OrderFilter): Order[] {
  const wanted = filter === 'all' ? orders : orders.filter((order) => order.status === filter);
  return [...wanted].sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}

/** An order that was created at checkout but not paid yet can still be paid. */
export function canPayNow(order: Order): boolean {
  return order.status === 'pending' && !order.paymentId;
}

/** `2026-12-09T10:05:00.000Z` becomes `2026-12-09`. */
export function dayOf(isoDateTime: string): string {
  return isoDateTime.slice(0, 10);
}
