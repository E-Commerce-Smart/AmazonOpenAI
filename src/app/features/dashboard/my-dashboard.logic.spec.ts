import { describe, expect, it } from 'vitest';
import type { Booking } from '@data/models/booking.model';
import type { EventPlan } from '@data/models/event-plan.model';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import { comingUp, openRentals, ordersInProgress, recentOrders, summarize, todayKey, upcomingBookings } from './my-dashboard.logic';

const TODAY = '2026-12-10';

const order = (id: string, status: Order['status'], createdAt = '2026-12-01T10:00:00Z') => ({ id, status, createdAt, orderNo: `O-${id}`, totals: { total: 10, currency: 'JOD' } }) as Order;
const rental = (id: string, status: Rental['status'], startDate: string, endDate: string) => ({ id, status, startDate, endDate, product: { name: `Rental ${id}` } }) as Rental;
const booking = (id: string, status: Booking['status'], date: string) => ({ id, status, date, refName: `Booking ${id}` }) as Booking;
const event = (id: string, status: EventPlan['status'], startDate: string, endDate: string) => ({ id, status, startDate, endDate, name: `Event ${id}` }) as EventPlan;

describe('counts', () => {
  it('orders in progress are the ones that are not delivered, cancelled or refunded', () => {
    const rows = [order('a', 'pending'), order('b', 'shipped'), order('c', 'delivered'), order('d', 'cancelled'), order('e', 'refunded')];
    expect(ordersInProgress(rows).map((row) => row.id)).toEqual(['a', 'b']);
  });

  it('open rentals include late ones but not returned or cancelled ones', () => {
    const rows = [rental('a', 'active', '2026-12-01', '2026-12-12'), rental('b', 'late', '2026-12-01', '2026-12-05'), rental('c', 'returned', '2026-12-01', '2026-12-05'), rental('d', 'cancelled', '2026-12-01', '2026-12-05')];
    expect(openRentals(rows).map((row) => row.id)).toEqual(['a', 'b']);
  });

  it('bookings count while pending or accepted and not in the past (today still counts)', () => {
    const rows = [booking('a', 'pending', '2026-12-10'), booking('b', 'accepted', '2026-12-20'), booking('c', 'accepted', '2026-12-09'), booking('d', 'rejected', '2026-12-30')];
    expect(upcomingBookings(rows, TODAY).map((row) => row.id)).toEqual(['a', 'b']);
  });
});

describe('comingUp', () => {
  it('mixes events, bookings and rentals, soonest first, and skips finished or stopped ones', () => {
    const items = comingUp(
      [event('e1', 'planning', '2026-12-24', '2026-12-25'), event('e2', 'completed', '2026-12-20', '2026-12-21'), event('e3', 'cancelled', '2026-12-22', '2026-12-23'), event('e4', 'planning', '2026-11-01', '2026-11-02')],
      [booking('b1', 'accepted', '2026-12-15')],
      [rental('r1', 'approved', '2026-12-12', '2026-12-14'), rental('r2', 'returned', '2026-12-12', '2026-12-14')],
      TODAY,
    );
    expect(items.map((item) => `${item.kind}:${item.id}`)).toEqual(['rental:r1', 'booking:b1', 'event:e1']);
    expect(items[0].link).toBe('/rentals/r1');
    expect(items[2].link).toBe('/events/e1');
  });

  it('shows at most five items', () => {
    const rows = Array.from({ length: 8 }, (_, index) => booking(`b${index}`, 'pending', `2026-12-${String(11 + index).padStart(2, '0')}`));
    expect(comingUp([], rows, [], TODAY)).toHaveLength(5);
  });
});

describe('recentOrders and summarize', () => {
  it('keeps the three newest orders, newest first', () => {
    const rows = [order('a', 'pending', '2026-12-01T00:00:00Z'), order('b', 'pending', '2026-12-04T00:00:00Z'), order('c', 'pending', '2026-12-03T00:00:00Z'), order('d', 'pending', '2026-12-02T00:00:00Z')];
    expect(recentOrders(rows).map((row) => row.id)).toEqual(['b', 'c', 'd']);
  });

  it('puts everything together, and gives zeros for a brand-new customer', () => {
    expect(summarize([], [], [], [], 0, TODAY)).toEqual({ ordersInProgress: 0, openRentals: 0, upcomingBookings: 0, eventsPlanned: 0, wishlistCount: 0, comingUp: [], recentOrders: [] });
    const summary = summarize([order('a', 'pending')], [rental('r', 'active', '2026-12-01', '2026-12-12')], [booking('b', 'pending', '2026-12-15')], [event('e', 'planning', '2026-12-24', '2026-12-25')], 4, TODAY);
    expect([summary.ordersInProgress, summary.openRentals, summary.upcomingBookings, summary.eventsPlanned, summary.wishlistCount]).toEqual([1, 1, 1, 1, 4]);
  });

  it('formats the local day as YYYY-MM-DD', () => {
    expect(todayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
