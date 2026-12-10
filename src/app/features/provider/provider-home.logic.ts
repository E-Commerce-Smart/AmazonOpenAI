// OWNER: Wadea (wadea) — plain functions behind the provider home page (counts, rating, booking lists). No Angular here, so they are easy to test.
import type { Booking } from '@data/models/booking.model';

const MAX_LIST_LENGTH = 5;

/** Anything a provider offers (a service, a venue or a catering offer) has a status and a rating. */
export interface Offer {
  status: string;
  rating: { average: number; count: number };
}

export interface OfferCounts {
  total: number;
  published: number;
}

export interface RatingSummary {
  average: number | null; // null = nobody reviewed yet
  count: number;
}

export interface ProviderSummary {
  services: OfferCounts;
  venues: OfferCounts;
  catering: OfferCounts;
  rating: RatingSummary;
  pendingRequests: Booking[]; // all of them, oldest event date first
  upcomingBookings: Booking[]; // accepted and not past, soonest first
}

export function countOffers(offers: Offer[]): OfferCounts {
  return { total: offers.length, published: offers.filter((offer) => offer.status === 'published').length };
}

/** Average of all ratings, each offer counted by how many reviews it has. */
export function ratingSummary(offers: Offer[]): RatingSummary {
  const reviewed = offers.filter((offer) => offer.rating.count > 0);
  const count = reviewed.reduce((sum, offer) => sum + offer.rating.count, 0);
  if (count === 0) return { average: null, count: 0 };
  const total = reviewed.reduce((sum, offer) => sum + offer.rating.average * offer.rating.count, 0);
  return { average: Math.round((total / count) * 10) / 10, count };
}

const byDate = (a: Booking, b: Booking): number => a.date.localeCompare(b.date);

export function pendingRequests(bookings: Booking[]): Booking[] {
  return bookings.filter((booking) => booking.status === 'pending').sort(byDate);
}

/** `today` is a YYYY-MM-DD key; a booking today still counts as upcoming. */
export function upcomingBookings(bookings: Booking[], today: string): Booking[] {
  return bookings.filter((booking) => booking.status === 'accepted' && booking.date >= today).sort(byDate);
}

export function firstFew<T>(rows: T[]): T[] {
  return rows.slice(0, MAX_LIST_LENGTH);
}

export function summarize(
  services: Offer[],
  venues: Offer[],
  catering: Offer[],
  bookings: Booking[],
  today: string,
): ProviderSummary {
  return {
    services: countOffers(services),
    venues: countOffers(venues),
    catering: countOffers(catering),
    rating: ratingSummary([...services, ...venues, ...catering]),
    pendingRequests: pendingRequests(bookings),
    upcomingBookings: upcomingBookings(bookings, today),
  };
}

/** Today as YYYY-MM-DD in the local time zone (toISOString would give the UTC day). */
export function todayKey(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
