import { describe, expect, it } from 'vitest';
import type { Venue } from '@data/models/venue.model';
import { sortVenues } from './venues-listing.logic';

function venue(overrides: Partial<Venue>): Venue {
  return {
    id: 'venue-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    companyId: 'company-1',
    company: { name: 'Event Company', logoUrl: '' },
    name: 'Event Hall',
    description: 'Event space',
    images: [],
    location: { city: 'Amman', address: 'Main Street' },
    capacity: { min: 10, max: 100 },
    areaSqm: 100,
    eventTypes: ['wedding'],
    amenities: [],
    includedEquipment: [],
    pricing: { model: 'per-day', price: 100, currency: 'JOD' },
    bookingTerms: '',
    availability: { from: '2026-01-01', to: '2026-12-31' },
    rating: { average: 4, count: 2 },
    status: 'published',
    ...overrides,
  };
}

describe('sortVenues', () => {
  it('orders by stored creation date newest first and ignores later edits', () => {
    const older = venue({ id: 'older', createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' });
    const newest = venue({ id: 'newest', createdAt: '2026-05-01T00:00:00.000Z' });

    expect(sortVenues([older, newest], 'newest').map((item) => item.id)).toEqual(['newest', 'older']);
    expect(sortVenues([older, newest], 'newest').slice(0, 1).map((item) => item.id)).toEqual(['newest']);
  });

  it('uses price or rating only when that sort option is selected', () => {
    const newest = venue({ id: 'newest', createdAt: '2026-05-01T00:00:00.000Z', pricing: { model: 'per-day', price: 200, currency: 'JOD' } });
    const older = venue({ id: 'older', createdAt: '2025-01-01T00:00:00.000Z', pricing: { model: 'per-day', price: 50, currency: 'JOD' }, rating: { average: 5, count: 2 } });

    expect(sortVenues([newest, older], 'price').map((item) => item.id)).toEqual(['older', 'newest']);
    expect(sortVenues([newest, older], 'rating').map((item) => item.id)).toEqual(['older', 'newest']);
  });
});
