// OWNER: Wadea (wadea) — turns the delivery choice of the checkout into one delivery fee and one shipment per order.
// One checkout can create several orders (one per company), and every company ships its own parcel.
import { buildShipment, type DeliveryChoice } from '@shared/delivery';
import type { GroupDelivery } from './checkout.logic';

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

/**
 * The price on the screen is for the whole cart. It is shared between the orders by weight, so the fees of the orders
 * always add up to that price. The last order takes the rounding rest. Pick-up costs nothing and has no shipment.
 */
export function deliveriesFor(choice: DeliveryChoice, groupWeightsKg: number[]): GroupDelivery[] {
  if (choice.method === 'pickup') return groupWeightsKg.map(() => ({ fee: 0, shipping: null }));

  const totalWeight = groupWeightsKg.reduce((sum, weight) => sum + weight, 0);
  let paidSoFar = 0;
  return groupWeightsKg.map((weight, index) => {
    const isLast = index === groupWeightsKg.length - 1;
    const share = totalWeight > 0 ? round3((choice.price * weight) / totalWeight) : round3(choice.price / groupWeightsKg.length);
    const fee = isLast ? round3(choice.price - paidSoFar) : share;
    paidSoFar = round3(paidSoFar + fee);
    return { fee, shipping: buildShipment(fee) };
  });
}
