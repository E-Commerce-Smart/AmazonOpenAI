import { describe, expect, it } from 'vitest';
import type { Booking } from '@data/models/booking.model';
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import {
  BOOKING_STATUS_TRANSITIONS,
  ORDER_STATUS_TRANSITIONS,
  RENTAL_STATUS_TRANSITIONS,
  canTransition,
  dateIsInRental,
  inventorySummary,
  monthGrid,
  rentalBilledDates,
  revenueRows,
  revenueRowsToCsv,
  revenueSummary,
} from './seller.logic';

describe('seller logic', () => {
  it('allows only valid workflow transitions', () => {
    expect(canTransition(RENTAL_STATUS_TRANSITIONS, 'requested', 'approved')).toBe(true);
    expect(canTransition(RENTAL_STATUS_TRANSITIONS, 'requested', 'returned')).toBe(false);
    expect(canTransition(BOOKING_STATUS_TRANSITIONS, 'accepted', 'completed')).toBe(true);
    expect(canTransition(ORDER_STATUS_TRANSITIONS, 'preparing', 'shipped')).toBe(true);
    expect(canTransition(ORDER_STATUS_TRANSITIONS, 'pending', 'delivered')).toBe(false);
  });

  it('computes total, sold, rented and available without going negative', () => {
    const product = { quantity: { total: 12, sold: 2 } } as Product;
    const rentals = [
      { quantity: 3, startDate: '2026-12-01', endDate: '2026-12-05', status: 'approved' },
      { quantity: 2, startDate: '2026-12-03', endDate: '2026-12-04', status: 'active' },
    ] as Rental[];
    expect(inventorySummary(product, rentals, '2026-12-03')).toEqual({ total: 12, sold: 2, rented: 5, available: 5 });
  });

  it('builds a six-week month grid and treats rental end dates as return days', () => {
    expect(monthGrid(2026, 11)).toHaveLength(42);
    const rental = { startDate: '2026-12-20', endDate: '2026-12-23' } as Rental;
    expect(rentalBilledDates(rental)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
    expect(dateIsInRental('2026-12-22', rental)).toBe(true);
    expect(dateIsInRental('2026-12-23', rental)).toBe(false);
  });

  it('totals only paid records inside the selected range and exports CSV', () => {
    const orders = [{ id: 'o1', createdAt: '2026-12-02T10:00:00Z', totals: { total: 90 } }] as Order[];
    const rentals = [{ id: 'r1', createdAt: '2026-12-03T10:00:00Z', rentCost: 60 }] as Rental[];
    const bookings = [{ id: 'b1', createdAt: '2026-12-04T10:00:00Z', price: { total: 50 } }] as Booking[];
    const payments = [{
      status: 'paid',
      createdAt: '2026-12-05T10:00:00Z',
      targets: [{ type: 'order', id: 'o1' }, { type: 'rental', id: 'r1' }, { type: 'booking', id: 'b1' }],
    }] as Payment[];
    expect(revenueSummary(orders, rentals, bookings, payments, '2026-12-01', '2026-12-31')).toMatchObject({
      sales: 90,
      rentals: 60,
      bookings: 50,
      orderCount: 1,
      averageOrderValue: 90,
      total: 200,
    });
    const paidDay = '2026-12-05';
    const rows = revenueRows(orders, rentals, bookings, payments, paidDay, paidDay);
    expect(rows).toEqual([{ period: paidDay, sales: 90, rentals: 60, bookings: 50, total: 200 }]);
    expect(revenueRows(orders, rentals, bookings, payments, '2026-12-02', '2026-12-04')).toEqual([]);
    expect(revenueRowsToCsv(rows)).toContain('Date,Sales,Rentals,Bookings,Total');
    expect(revenueRowsToCsv(rows, 'rentals')).toBe('Date,Rentals\r\n2026-12-05,60');
  });
});
