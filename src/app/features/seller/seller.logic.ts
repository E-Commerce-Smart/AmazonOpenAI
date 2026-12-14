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
  const paidDates = paidTargetDates(payments);
  const paidOrders = orders.filter((order) => inRange(paidDates.get('order:' + order.id), startDate, endDate));
  const paidRentals = rentals.filter((rental) => inRange(paidDates.get('rental:' + rental.id), startDate, endDate));
  const paidBookings = bookings.filter((booking) => inRange(paidDates.get('booking:' + booking.id), startDate, endDate));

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
  const paidDates = paidTargetDates(payments);
  const rows = new Map<string, RevenueRow>();
  const ensure = (date: string): RevenueRow => {
    const period = date.slice(0, 10);
    const current = rows.get(period) ?? { period, sales: 0, rentals: 0, bookings: 0, total: 0 };
    rows.set(period, current);
    return current;
  };

  for (const order of orders) {
    const date = paidDates.get('order:' + order.id);
    if (date && inRange(date, startDate, endDate)) ensure(date).sales += order.totals.total;
  }
  for (const rental of rentals) {
    const date = paidDates.get('rental:' + rental.id);
    if (date && inRange(date, startDate, endDate)) ensure(date).rentals += rental.rentCost;
  }
  for (const booking of bookings) {
    const date = paidDates.get('booking:' + booking.id);
    if (date && inRange(date, startDate, endDate)) ensure(date).bookings += booking.price.total;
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

export type RevenueType = 'all' | 'sales' | 'rentals' | 'bookings';

export function revenueRowsToCsv(rows: RevenueRow[], type: RevenueType = 'all'): string {
  if (type === 'all') {
    const body = rows.map((row) => [row.period, row.sales, row.rentals, row.bookings, row.total].join(','));
    return ['Date,Sales,Rentals,Bookings,Total', ...body].join('\r\n');
  }
  const label = { sales: 'Sales', rentals: 'Rentals', bookings: 'Bookings' }[type];
  const body = rows.map((row) => [row.period, row[type]].join(','));
  return ['Date,' + label, ...body].join('\r\n');
}

export function rentalBilledDates(rental: Pick<Rental, 'startDate' | 'endDate'>): string[] {
  const days = rentalDays(rental.startDate, rental.endDate);
  return Array.from({ length: days }, (_, index) => addDays(rental.startDate, index));
}

function paidTargetDates(payments: Payment[]): Map<string, string> {
  const dates = new Map<string, string>();
  for (const payment of payments) {
    if (payment.status !== 'paid') continue;
    const paidDate = new Date(payment.paidAt ?? payment.createdAt);
    if (Number.isNaN(paidDate.getTime())) continue;
    const day = todayKey(paidDate);
    for (const target of payment.targets ?? []) {
      const key = target.type + ':' + target.id;
      const existing = dates.get(key);
      if (!existing || day < existing) dates.set(key, day);
    }
  }
  return dates;
}

function inRange(date: string | undefined, startDate: string, endDate: string): boolean {
  return date !== undefined && date >= startDate && date <= endDate;
}

function sum(values: number[]): number {
  return roundMoney(values.reduce((total, value) => total + value, 0));
}

function roundMoney(value: number): number {
  return Math.round(value * 1000) / 1000;
}
