import { describe, expect, it } from 'vitest';
import type { Booking } from '@data/models/booking.model';
import { countOffers, pendingRequests, ratingSummary, summarize, todayKey, upcomingBookings } from './provider-home.logic';

function offer(status: string, average = 0, count = 0) {
  return { status, rating: { average, count } };
}

function booking(id: string, status: Booking['status'], date: string): Booking {
  return { id, status, date, refName: `Offer ${id}`, kind: 'venue', guests: 10, price: { total: 100, currency: 'JOD' } } as Booking;
}

describe('countOffers', () => {
  it('counts all offers and the published ones', () => {
    expect(countOffers([offer('published'), offer('draft'), offer('published')])).toEqual({ total: 3, published: 2 });
  });

  it('is zero for no offers', () => {
    expect(countOffers([])).toEqual({ total: 0, published: 0 });
  });
});

describe('ratingSummary', () => {
  it('has no average when nobody reviewed anything', () => {
    expect(ratingSummary([offer('published'), offer('draft')])).toEqual({ average: null, count: 0 });
  });

  it('weights each offer by its number of reviews and rounds to one decimal', () => {
    // (5 * 3 + 4 * 1) / 4 = 4.75 -> 4.8
    expect(ratingSummary([offer('published', 5, 3), offer('published', 4, 1), offer('draft', 0, 0)])).toEqual({ average: 4.8, count: 4 });
  });
});

describe('booking lists', () => {
  const rows = [booking('a', 'pending', '2026-12-20'), booking('b', 'pending', '2026-12-12'), booking('c', 'accepted', '2026-12-09'), booking('d', 'accepted', '2026-12-15'), booking('e', 'rejected', '2026-12-30')];

  it('lists pending requests with the soonest event first', () => {
    expect(pendingRequests(rows).map((row) => row.id)).toEqual(['b', 'a']);
  });

  it('lists accepted bookings that are not in the past (today still counts)', () => {
    expect(upcomingBookings(rows, '2026-12-10').map((row) => row.id)).toEqual(['d']);
    expect(upcomingBookings(rows, '2026-12-09').map((row) => row.id)).toEqual(['c', 'd']);
  });
});

describe('summarize and todayKey', () => {
  it('puts everything together', () => {
    const summary = summarize([offer('published', 4, 2)], [offer('draft')], [], [booking('a', 'pending', '2026-12-20')], '2026-12-10');
    expect(summary.services).toEqual({ total: 1, published: 1 });
    expect(summary.venues).toEqual({ total: 1, published: 0 });
    expect(summary.catering).toEqual({ total: 0, published: 0 });
    expect(summary.rating.average).toBe(4);
    expect(summary.pendingRequests).toHaveLength(1);
    expect(summary.upcomingBookings).toHaveLength(0);
  });

  it('formats the local day as YYYY-MM-DD', () => {
    expect(todayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
