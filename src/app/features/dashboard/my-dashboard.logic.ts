// OWNER: Wadea (wadea) — plain functions behind the customer dashboard (counts, "coming up" list, recent orders). No Angular here, so they are easy to test.
import type { Booking } from '@data/models/booking.model';
import type { EventPlan } from '@data/models/event-plan.model';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';

const MAX_COMING_UP = 5;
const MAX_RECENT_ORDERS = 3;

// "In progress" = the customer still expects something to happen.
const ORDER_IN_PROGRESS: Order['status'][] = ['pending', 'confirmed', 'preparing', 'shipped'];
const RENTAL_OPEN: Rental['status'][] = ['requested', 'approved', 'delivered', 'active', 'late'];
const RENTAL_UPCOMING: Rental['status'][] = ['requested', 'approved', 'delivered', 'active'];
const BOOKING_OPEN: Booking['status'][] = ['pending', 'accepted'];
const EVENT_OPEN: EventPlan['status'][] = ['draft', 'planning', 'confirmed', 'live'];

export type ComingUpKind = 'event' | 'booking' | 'rental';

export interface ComingUpItem {
  id: string;
  kind: ComingUpKind;
  title: string;
  date: string; // YYYY-MM-DD
  status: string;
  link: string;
}

export interface DashboardSummary {
  ordersInProgress: number;
  openRentals: number;
  upcomingBookings: number;
  eventsPlanned: number;
  wishlistCount: number;
  comingUp: ComingUpItem[];
  recentOrders: Order[];
}

export function ordersInProgress(orders: Order[]): Order[] {
  return orders.filter((order) => ORDER_IN_PROGRESS.includes(order.status));
}

export function openRentals(rentals: Rental[]): Rental[] {
  return rentals.filter((rental) => RENTAL_OPEN.includes(rental.status));
}

/** A booking counts while it waits or is accepted, and its day is today or later. */
export function upcomingBookings(bookings: Booking[], today: string): Booking[] {
  return bookings.filter((booking) => BOOKING_OPEN.includes(booking.status) && booking.date >= today);
}

export function openEvents(events: EventPlan[], today: string): EventPlan[] {
  return events.filter((event) => EVENT_OPEN.includes(event.status) && event.endDate >= today);
}

/** Events, bookings and rentals that are still ahead, soonest first. */
export function comingUp(events: EventPlan[], bookings: Booking[], rentals: Rental[], today: string): ComingUpItem[] {
  const items: ComingUpItem[] = [
    ...openEvents(events, today).map((event) => ({ id: event.id, kind: 'event' as const, title: event.name, date: event.startDate, status: event.status, link: `/events/${event.id}` })),
    ...upcomingBookings(bookings, today).map((booking) => ({ id: booking.id, kind: 'booking' as const, title: booking.refName, date: booking.date, status: booking.status, link: '/bookings' })),
    ...rentals
      .filter((rental) => RENTAL_UPCOMING.includes(rental.status) && rental.endDate >= today)
      .map((rental) => ({ id: rental.id, kind: 'rental' as const, title: rental.product.name, date: rental.startDate, status: rental.status, link: `/rentals/${rental.id}` })),
  ];
  return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, MAX_COMING_UP);
}

export function recentOrders(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, MAX_RECENT_ORDERS);
}

export function summarize(orders: Order[], rentals: Rental[], bookings: Booking[], events: EventPlan[], wishlistCount: number, today: string): DashboardSummary {
  return {
    ordersInProgress: ordersInProgress(orders).length,
    openRentals: openRentals(rentals).length,
    upcomingBookings: upcomingBookings(bookings, today).length,
    eventsPlanned: openEvents(events, today).length,
    wishlistCount,
    comingUp: comingUp(events, bookings, rentals, today),
    recentOrders: recentOrders(orders),
  };
}

/** Today as YYYY-MM-DD in the local time zone (toISOString would give the UTC day). */
export function todayKey(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
