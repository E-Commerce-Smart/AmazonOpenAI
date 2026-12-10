import { describe, expect, it } from 'vitest';
import type { CateringOffer } from '@data/models/catering-offer.model';
import { sortCateringOffers } from './catering-listing.logic';

function offer(overrides: Partial<CateringOffer>): CateringOffer {
  return {
    id: 'catering-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    companyId: 'company-1',
    company: { name: 'Catering Company', logoUrl: '' },
    categoryId: 'food',
    kind: 'buffet',
    name: 'Event buffet',
    description: 'Fresh event food',
    images: [],
    menu: [],
    pricePerPerson: 20,
    minimumOrderGuests: 10,
    maxGuests: 100,
    leadTimeHours: 24,
    packages: [],
    availability: { from: '2026-01-01', to: '2026-12-31' },
    rating: { average: 4, count: 2 },
    status: 'published',
    ...overrides,
  };
}

describe('sortCateringOffers', () => {
  it('orders by stored creation date newest first and ignores later edits', () => {
    const older = offer({ id: 'older', createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' });
    const newest = offer({ id: 'newest', createdAt: '2026-05-01T00:00:00.000Z' });

    expect(sortCateringOffers([older, newest], 'newest').map((item) => item.id)).toEqual(['newest', 'older']);
    expect(sortCateringOffers([older, newest], 'newest').slice(0, 1).map((item) => item.id)).toEqual(['newest']);
  });

  it('uses price or rating only when that sort option is selected', () => {
    const newest = offer({ id: 'newest', createdAt: '2026-05-01T00:00:00.000Z', pricePerPerson: 30 });
    const older = offer({ id: 'older', createdAt: '2025-01-01T00:00:00.000Z', pricePerPerson: 10, rating: { average: 5, count: 2 } });

    expect(sortCateringOffers([newest, older], 'price').map((item) => item.id)).toEqual(['older', 'newest']);
    expect(sortCateringOffers([newest, older], 'rating').map((item) => item.id)).toEqual(['older', 'newest']);
  });
});
