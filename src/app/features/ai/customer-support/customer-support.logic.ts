// AI #14 Customer Support — what the AI is allowed to know and to link to is decided here, in code.
import type { Booking } from '@data/models/booking.model';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import type { SiteContent } from '@data/models/site-content.model';

export interface AppRoute {
  route: string;
  label: string;
}

/** The only pages the AI may send a customer to. */
export const KNOWN_ROUTES: AppRoute[] = [
  { route: '/shop/orders', label: 'My orders' },
  { route: '/shop/cart', label: 'My cart' },
  { route: '/rentals', label: 'My rentals' },
  { route: '/bookings', label: 'My bookings' },
  { route: '/events', label: 'My events' },
  { route: '/account/profile', label: 'My profile' },
  { route: '/account/addresses', label: 'My addresses' },
  { route: '/products', label: 'Products' },
  { route: '/services', label: 'Services' },
  { route: '/venues', label: 'Venues' },
  { route: '/catering', label: 'Catering' },
  { route: '/contact', label: 'Contact us' },
];

export interface FaqEntry {
  title: string;
  body: string;
}

export interface StatusLine {
  text: string;
  route: string;
}

const MAX_FAQ_ENTRIES = 12;
const MAX_FAQ_BODY = 300;
const LATEST_PER_KIND = 3;

/** The active FAQ texts, in their sort order, each one short. */
export function faqEntries(content: SiteContent[]): FaqEntry[] {
  return content
    .filter((item) => item.kind === 'faq' && item.isActive)
    .sort((first, second) => first.sortOrder - second.sortOrder)
    .slice(0, MAX_FAQ_ENTRIES)
    .map((item) => ({ title: item.title, body: item.body.slice(0, MAX_FAQ_BODY) }));
}

function newest<T extends { createdAt: string }>(rows: T[]): T[] {
  return [...rows].sort((first, second) => second.createdAt.localeCompare(first.createdAt)).slice(0, LATEST_PER_KIND);
}

/** One line per latest order, rental and booking of the logged-in customer. The statuses come from the database. */
export function statusLines(orders: Order[], rentals: Rental[], bookings: Booking[]): StatusLine[] {
  return [
    ...newest(orders).map((order) => ({ text: `Order ${order.orderNo} is ${order.status}`, route: `/shop/orders/${order.id}` })),
    ...newest(rentals).map((rental) => ({ text: `Rental ${rental.rentalNo} is ${rental.status}`, route: `/rentals/${rental.id}` })),
    ...newest(bookings).map((booking) => ({ text: `Booking ${booking.bookingNo} is ${booking.status}`, route: '/bookings' })),
  ];
}

/** A link from the AI is kept only when the route is a known page or the page of one of the customer's own records. */
export function cleanLink(route: string | null, lines: StatusLine[]): AppRoute | null {
  if (!route) return null;
  const known = KNOWN_ROUTES.find((item) => item.route === route);
  if (known) return known;
  const ownRecord = lines.find((line) => line.route === route);
  return ownRecord ? { route, label: 'Open details' } : null;
}

export const SUPPORT_RULES =
  'Never promise a refund, a change or an exception. Explain the normal rule from the FAQ and send the customer to the right page. If you do not know, say so and suggest "Contact us".';
