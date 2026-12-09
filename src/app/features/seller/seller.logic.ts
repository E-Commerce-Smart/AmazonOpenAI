import type { Booking } from '@data/models/booking.model';
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import { availableQuantity, rentalDays } from '@core/rental-engine/rental-engine';

export type RentalStatus = Rental['status'];
export type BookingStatus = Booking['status'];
export type OrderStatus = Order['status'];

export const RENTAL_STATUS_TRANSITIONS: Record<RentalStatus, RentalStatus[]> = {
  requested: ['approved', 'rejected'],
  approved: ['delivered', 'cancelled'],
  rejected: [],
  delivered: ['active', 'returned', 'late'],
  active: ['returned', 'late'],
  returned: ['completed'],
  late: ['returned'],
  cancelled: [],
  completed: [],
};

export const BOOKING_STATUS_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ['accepted', 'rejected'],
  accepted: ['completed', 'cancelled'],
  rejected: [],
  cancelled: [],
  completed: [],
};

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
  refunded: [],
};

export function canTransition<T extends string>(map: Record<T, T[]>, from: T, to: T): boolean {
  return map[from].includes(to);
}

export interface InventorySummary {
  total: number;
  sold: number;
  rented: number;
  available: number;
}

export function inventorySummary(product: Product, rentals: Rental[], date: string): InventorySummary {
  const nextDate = addDays(date, 1);
  const available = availableQuantity(product.quantity, rentals, date, nextDate);
  return {
    total: product.quantity.total,
    sold: product.quantity.sold,
    rented: Math.max(0, product.quantity.total - product.quantity.sold - available),
    available,
  };
}

export function minimumSafeQuantity(summary: Pick<InventorySummary, 'sold' | 'rented'>): number {
  return summary.sold + summary.rented;
}

export interface CalendarDay {
  key: string;
  dayNumber: number;
  inMonth: boolean;
}

export function monthGrid(year: number, monthIndex: number): CalendarDay[] {
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const gridStart = new Date(first);
  gridStart.setUTCDate(first.getUTCDate() - first.getUTCDay());

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setUTCDate(gridStart.getUTCDate() + index);
    return {
      key: toDateKey(date),
      dayNumber: date.getUTCDate(),
      inMonth: date.getUTCMonth() === monthIndex,
    };
  });
}

export function dateIsInRental(date: string, rental: Pick<Rental, 'startDate' | 'endDate'>): boolean {
  return date >= rental.startDate && date < rental.endDate;
}

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return toDateKey(value);
}

export function todayKey(now = new Date()): string {
  return toDateKey(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export interface RevenueSummary {
  sales: number;
  rentals: number;
  bookings: number;
  orderCount: number;
  averageOrderValue: number;
  total: number;
}

export interface RevenueRow {
  period: string;
  sales: number;
  rentals: number;
  bookings: number;
  total: number;
}

export function revenueSummary(
  orders: Order[],
  rentals: Rental[],
  bookings: Booking[],
  payments: Payment[],
  startDate: string,
  endDate: string,
): RevenueSummary {
  const paidTargets = paidTargetKeys(payments, startDate, endDate);
  const paidOrders = orders.filter((order) => inRange(order.createdAt, startDate, endDate) && paidTargets.has(`order:${order.id}`));
  const paidRentals = rentals.filter((rental) => inRange(rental.createdAt, startDate, endDate) && paidTargets.has(`rental:${rental.id}`));
  const paidBookings = bookings.filter((booking) => inRange(booking.createdAt, startDate, endDate) && paidTargets.has(`booking:${booking.id}`));

  const sales = sum(paidOrders.map((order) => order.totals.total));
  const rentalRevenue = sum(paidRentals.map((rental) => rental.rentCost));
  const bookingRevenue = sum(paidBookings.map((booking) => booking.price.total));
  const total = roundMoney(sales + rentalRevenue + bookingRevenue);

  return {
    sales,
    rentals: rentalRevenue,
    bookings: bookingRevenue,
    orderCount: paidOrders.length,
    averageOrderValue: paidOrders.length > 0 ? roundMoney(sales / paidOrders.length) : 0,
    total,
  };
}

export function revenueRows(
  orders: Order[],
  rentals: Rental[],
  bookings: Booking[],
  payments: Payment[],
  startDate: string,
  endDate: string,
): RevenueRow[] {
  const paidTargets = paidTargetKeys(payments, startDate, endDate);
  const rows = new Map<string, RevenueRow>();
  const ensure = (date: string): RevenueRow => {
    const period = date.slice(0, 10);
    const current = rows.get(period) ?? { period, sales: 0, rentals: 0, bookings: 0, total: 0 };
    rows.set(period, current);
    return current;
  };

  for (const order of orders) {
    if (!inRange(order.createdAt, startDate, endDate) || !paidTargets.has(`order:${order.id}`)) continue;
    ensure(order.createdAt).sales += order.totals.total;
  }
  for (const rental of rentals) {
    if (!inRange(rental.createdAt, startDate, endDate) || !paidTargets.has(`rental:${rental.id}`)) continue;
    ensure(rental.createdAt).rentals += rental.rentCost;
  }
  for (const booking of bookings) {
    if (!inRange(booking.createdAt, startDate, endDate) || !paidTargets.has(`booking:${booking.id}`)) continue;
    ensure(booking.createdAt).bookings += booking.price.total;
  }

  return [...rows.values()]
    .map((row) => ({
      ...row,
      sales: roundMoney(row.sales),
      rentals: roundMoney(row.rentals),
      bookings: roundMoney(row.bookings),
      total: roundMoney(row.sales + row.rentals + row.bookings),
    }))
    .sort((first, second) => first.period.localeCompare(second.period));
}

export function revenueRowsToCsv(rows: RevenueRow[]): string {
  const header = 'Date,Sales,Rentals,Bookings,Total';
  const body = rows.map((row) => [row.period, row.sales, row.rentals, row.bookings, row.total].join(','));
  return [header, ...body].join('\r\n');
}

export function rentalBilledDates(rental: Pick<Rental, 'startDate' | 'endDate'>): string[] {
  const days = rentalDays(rental.startDate, rental.endDate);
  return Array.from({ length: days }, (_, index) => addDays(rental.startDate, index));
}

function paidTargetKeys(payments: Payment[], startDate: string, endDate: string): Set<string> {
  const keys = new Set<string>();
  for (const payment of payments) {
    const paidDate = payment.paidAt ?? payment.createdAt;
    if (payment.status !== 'paid' || !inRange(paidDate, startDate, endDate)) continue;
    for (const target of payment.targets ?? []) keys.add(`${target.type}:${target.id}`);
  }
  return keys;
}

function inRange(value: string, startDate: string, endDate: string): boolean {
  const date = value.slice(0, 10);
  return date >= startDate && date <= endDate;
}

function sum(values: number[]): number {
  return roundMoney(values.reduce((total, value) => total + value, 0));
}

function roundMoney(value: number): number {
  return Math.round(value * 1000) / 1000;
}
