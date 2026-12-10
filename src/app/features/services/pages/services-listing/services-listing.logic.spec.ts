import { describe, expect, it } from 'vitest';
import type { Service } from '@data/models/service.model';
import { filterServices } from './services-listing.logic';

function service(overrides: Partial<Service>): Service {
  return {
    id: 'service-1',
    createdAt: '',
    updatedAt: '',
    companyId: 'company-1',
    company: { name: 'Petra Events', logoUrl: '' },
    categoryId: 'photo',
    kind: 'photography',
    name: 'Wedding photography',
    description: 'Photo coverage for weddings',
    images: [],
    pricing: { model: 'fixed', basePrice: 100, currency: 'JOD' },
    packages: [],
    scope: '',
    coveredLocations: ['Amman'],
    availability: { from: '2026-01-01', to: '2026-12-31' },
    rating: { average: 4.5, count: 2 },
    status: 'published',
    ...overrides,
  };
}

const defaultFilters = {
  search: '',
  kind: '',
  categoryId: '',
  city: '',
  maxPrice: '',
  minimumRating: '0',
  sortBy: 'price' as const,
};

describe('filterServices', () => {
  it('filters by search, kind, category, city, price, and rating', () => {
    const matching = service({ id: 'matching', pricing: { model: 'fixed', basePrice: 80, currency: 'JOD' } });
    const other = service({ id: 'other', categoryId: 'video', kind: 'other', name: 'Video coverage', coveredLocations: ['Irbid'] });

    const result = filterServices([matching, other], {
      ...defaultFilters,
      search: 'petra',
      kind: 'photography',
      categoryId: 'photo',
      city: 'Amman',
      maxPrice: '100',
      minimumRating: '4',
    });

    expect(result.map((row) => row.id)).toEqual(['matching']);
  });

  it('sorts without mutating the input rows', () => {
    const cheaper = service({ id: 'cheap', pricing: { model: 'fixed', basePrice: 50, currency: 'JOD' } });
    const expensive = service({ id: 'expensive', pricing: { model: 'fixed', basePrice: 150, currency: 'JOD' } });
    const rows = [expensive, cheaper];

    expect(filterServices(rows, { ...defaultFilters, sortBy: 'price' }).map((row) => row.id)).toEqual(['cheap', 'expensive']);
    expect(rows.map((row) => row.id)).toEqual(['expensive', 'cheap']);
  });
});
