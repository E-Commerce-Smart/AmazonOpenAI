// OWNER: Wadea (wadea) — which reminders a customer should get today (no Angular, easy to unit test).
// There is no server to send reminders at night, so the customer's dashboard asks for them when it opens.
import { addDays } from '@core/rental-engine';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import type { NotificationType } from './notifications.logic';

export interface Reminder {
  type: NotificationType;
  title: string;
  body: string;
  link: string;
}

/** A pending order that waited at least this many days for its payment gets a reminder. */
const PAYMENT_WAIT_DAYS = 1;
const RENTALS_WAITING_FOR_DELIVERY: Array<Rental['status']> = ['requested', 'approved'];
const RENTALS_WITH_THE_CUSTOMER: Array<Rental['status']> = ['delivered', 'active'];

function whenText(date: string, today: string): string {
  return date === today ? 'today' : 'tomorrow';
}

function isTodayOrTomorrow(date: string, today: string): boolean {
  return date === today || date === addDays(today, 1);
}

/** "Delivery day": an approved rental starts today or tomorrow. */
function deliveryReminders(rentals: Rental[], today: string): Reminder[] {
  return rentals
    .filter((rental) => RENTALS_WAITING_FOR_DELIVERY.includes(rental.status) && isTodayOrTomorrow(rental.startDate, today))
    .map((rental) => ({
      type: 'reminder' as const,
      title: 'Delivery day',
      body: `Your rental ${rental.rentalNo} starts ${whenText(rental.startDate, today)} (${rental.startDate}). Please be ready to receive it.`,
      link: `/rentals/${rental.id}`,
    }));
}

/** "Return day": the equipment is due back today or tomorrow, or it is already late. */
function returnReminders(rentals: Rental[], today: string): Reminder[] {
  const dueSoon = rentals.filter((rental) => RENTALS_WITH_THE_CUSTOMER.includes(rental.status) && isTodayOrTomorrow(rental.endDate, today));
  const late = rentals.filter((rental) => rental.status === 'late');
  return [
    ...dueSoon.map((rental) => ({
      type: 'reminder' as const,
      title: 'Return day',
      body: `Please return the equipment of rental ${rental.rentalNo} ${whenText(rental.endDate, today)} (${rental.endDate}).`,
      link: `/rentals/${rental.id}`,
    })),
    ...late.map((rental) => ({
      type: 'reminder' as const,
      title: 'Return overdue',
      body: `The equipment of rental ${rental.rentalNo} was due on ${rental.endDate}. Late fees may apply: please return it.`,
      link: `/rentals/${rental.id}`,
    })),
  ];
}

/** "Payment deadline": an order that was placed but never paid for. */
function paymentReminders(orders: Order[], today: string): Reminder[] {
  const lastDayToPlace = addDays(today, -PAYMENT_WAIT_DAYS);
  return orders
    .filter((order) => order.status === 'pending' && !order.paymentId && order.createdAt.slice(0, 10) <= lastDayToPlace)
    .map((order) => ({
      type: 'payment' as const,
      title: 'Payment waiting',
      body: `Your order ${order.orderNo} is still waiting for its payment.`,
      link: `/shop/orders/${order.id}`,
    }));
}

/** The text of a reminder holds the date, so the same reminder is never created twice for the same day. */
export function remindersFor(input: { orders: Order[]; rentals: Rental[]; today: string }): Reminder[] {
  const { orders, rentals, today } = input;
  return [...deliveryReminders(rentals, today), ...returnReminders(rentals, today), ...paymentReminders(orders, today)];
}

/** Keeps only the reminders the person does not have yet (same title and same text). */
export function newRemindersOnly(reminders: Reminder[], existing: Array<{ title: string; body: string }>): Reminder[] {
  return reminders.filter((reminder) => !existing.some((item) => item.title === reminder.title && item.body === reminder.body));
}
