// OWNER: Wadea (wadea) — tests of the reminders (delivery day, return day, payment waiting).
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import { newRemindersOnly, remindersFor } from './reminders.logic';

const today = '2026-12-10';

function rental(changes: Partial<Rental>): Rental {
  return { id: 'r1', rentalNo: 'RN-1', status: 'approved', startDate: '2026-12-11', endDate: '2026-12-14', ...changes } as Rental;
}

function order(changes: Partial<Order>): Order {
  return { id: 'o1', orderNo: 'ON-1', status: 'pending', createdAt: '2026-12-08T10:00:00Z', ...changes } as Order;
}

describe('remindersFor', () => {
  it('reminds about a delivery that is today or tomorrow, and not later', () => {
    expect(remindersFor({ orders: [], rentals: [rental({ startDate: '2026-12-10' })], today })[0].body).toContain('starts today');
    expect(remindersFor({ orders: [], rentals: [rental({ startDate: '2026-12-11' })], today })[0].body).toContain('starts tomorrow');
    expect(remindersFor({ orders: [], rentals: [rental({ startDate: '2026-12-12' })], today })).toEqual([]);
  });

  it('reminds about a delivery only while the rental waits for it', () => {
    expect(remindersFor({ orders: [], rentals: [rental({ status: 'cancelled', startDate: today })], today })).toEqual([]);
    expect(remindersFor({ orders: [], rentals: [rental({ status: 'rejected', startDate: today })], today })).toEqual([]);
  });

  it('reminds about a return that is due today or tomorrow', () => {
    const due = remindersFor({ orders: [], rentals: [rental({ status: 'active', startDate: '2026-12-05', endDate: '2026-12-11' })], today });
    expect(due).toEqual([expect.objectContaining({ type: 'reminder', title: 'Return day', link: '/rentals/r1' })]);
    expect(due[0].body).toContain('tomorrow');
  });

  it('does not remind about the return of a rental that is already returned', () => {
    expect(remindersFor({ orders: [], rentals: [rental({ status: 'returned', startDate: '2026-12-05', endDate: today })], today })).toEqual([]);
  });

  it('warns about a late rental', () => {
    const reminders = remindersFor({ orders: [], rentals: [rental({ status: 'late', startDate: '2026-12-01', endDate: '2026-12-08' })], today });
    expect(reminders[0].title).toBe('Return overdue');
    expect(reminders[0].body).toContain('2026-12-08');
  });

  it('reminds about an order that waited a day for its payment', () => {
    const reminders = remindersFor({ orders: [order({})], rentals: [], today });
    expect(reminders).toEqual([expect.objectContaining({ type: 'payment', title: 'Payment waiting', link: '/shop/orders/o1' })]);
  });

  it('does not remind about a new, a paid or a cancelled order', () => {
    const newOrder = order({ createdAt: '2026-12-10T08:00:00Z' });
    const paidOrder = order({ paymentId: 'pay1' });
    const cancelledOrder = order({ status: 'cancelled' });
    expect(remindersFor({ orders: [newOrder, paidOrder, cancelledOrder], rentals: [], today })).toEqual([]);
  });
});

describe('newRemindersOnly', () => {
  const reminder = { type: 'reminder' as const, title: 'Delivery day', body: 'Your rental RN-1 starts today.', link: '/rentals/r1' };

  it('drops a reminder the person already has', () => {
    expect(newRemindersOnly([reminder], [{ title: 'Delivery day', body: 'Your rental RN-1 starts today.' }])).toEqual([]);
  });

  it('keeps a reminder with another text (another day or another rental)', () => {
    expect(newRemindersOnly([reminder], [{ title: 'Delivery day', body: 'Your rental RN-2 starts today.' }])).toEqual([reminder]);
  });
});
