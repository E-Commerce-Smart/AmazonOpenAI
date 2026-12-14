import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';

export interface ProductTracking { orders: Order[]; rentals: Rental[]; active: boolean; }
/** Count each transaction once, even when an order contains several lines for one product. */
export function productTracking(orders: Order[], rentals: Rental[]): Map<string, ProductTracking> {
  const result = new Map<string, ProductTracking>();
  const forProduct = (id: string) => {
    const usage = result.get(id) ?? { orders: [], rentals: [], active: false };
    result.set(id, usage); return usage;
  };
  for (const order of orders) {
    for (const id of new Set((order.items ?? []).map(item => item.productId).filter(Boolean))) {
      const usage = forProduct(id); usage.orders.push(order);
      if (!['delivered', 'cancelled', 'refunded'].includes(order.status)) usage.active = true;
    }
  }
  for (const rental of rentals) {
    if (!rental.productId) continue;
    const usage = forProduct(rental.productId); usage.rentals.push(rental);
    if (!['returned', 'completed', 'cancelled', 'rejected'].includes(rental.status)) usage.active = true;
  }
  return result;
}
