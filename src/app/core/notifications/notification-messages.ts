// OWNER: Wadea (wadea) — the texts of the notifications of the money path (orders, payments, rentals).
// Pure functions (no Angular), so the wording is easy to read and to test. Title max 100, body max 300 characters.
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import type { Rental } from '@data/models/rental.model';

export interface NotificationText {
  title: string;
  body: string;
}

export function orderReceivedText(order: Pick<Order, 'orderNo'>): NotificationText {
  return { title: 'Order received', body: `Your order ${order.orderNo} was received. Pay it to confirm it.` };
}

export function newOrderForSellerText(order: Pick<Order, 'orderNo'>): NotificationText {
  return { title: 'New order', body: `You have a new order: ${order.orderNo}.` };
}

export function orderCancelledForSellerText(order: Pick<Order, 'orderNo'>): NotificationText {
  return { title: 'Order cancelled', body: `The customer cancelled order ${order.orderNo}.` };
}

export function paymentPaidText(payment: Pick<Payment, 'amount' | 'currency' | 'reference'>): NotificationText {
  return { title: 'Payment received', body: `Your payment of ${payment.amount.toFixed(2)} ${payment.currency} was received (${payment.reference}).` };
}

export function paymentFailedText(): NotificationText {
  return { title: 'Payment failed', body: 'Your payment did not go through. Your order is still waiting: please try again.' };
}

export function rentalRequestedText(rental: Pick<Rental, 'rentalNo'>): NotificationText {
  return { title: 'Rental request sent', body: `Your rental request ${rental.rentalNo} was sent. The company will answer soon.` };
}

export function newRentalRequestText(rental: Pick<Rental, 'rentalNo'>): NotificationText {
  return { title: 'New rental request', body: `You have a new rental request: ${rental.rentalNo}.` };
}

export function rentalCancelledForSellerText(rental: Pick<Rental, 'rentalNo'>): NotificationText {
  return { title: 'Rental cancelled', body: `The customer cancelled rental ${rental.rentalNo}.` };
}

export function rentalReturnedEarlyForSellerText(rental: Pick<Rental, 'rentalNo'>): NotificationText {
  return { title: 'Equipment returned early', body: `The customer returned the equipment of rental ${rental.rentalNo} early.` };
}
