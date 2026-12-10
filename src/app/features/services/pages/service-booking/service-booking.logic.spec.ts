import { describe, expect, it } from 'vitest';
import type { Service } from '@data/models/service.model';
import { estimateServicePrice, isServiceAvailable, serviceQuantityUnit } from './service-booking.logic';

function service(pricingModel: Service['pricing']['model'] = 'fixed'): Service {
  return {
    id: 'service-1',
    createdAt: '',
    updatedAt: '',
    companyId: 'company-1',
    company: { name: 'Petra Events', logoUrl: '' },
    categoryId: 'general',
    kind: 'other',
    name: 'Event service',
    description: '',
    images: [],
    pricing: { model: pricingModel, basePrice: 20, currency: 'JOD' },
    packages: [],
    scope: '',
    coveredLocations: [],
    availability: { from: '2026-12-10', to: '2026-12-20', blockedDates: ['2026-12-14'] },
    rating: { average: 0, count: 0 },
    status: 'published',
  };
}

describe('service booking calculations', () => {
  it('uses the service price model and selected package price', () => {
    const hourly = service('per-hour');
    expect(serviceQuantityUnit(hourly)).toBe('hours');
    expect(estimateServicePrice(hourly, 4, 3, '')).toBe(60);

    const perPerson = service('per-person');
    expect(estimateServicePrice(perPerson, 4, 1, '')).toBe(80);

    const packaged = { ...hourly, packages: [{ id: 'basic', name: 'Basic', description: '', price: 90, includes: [] }] };
    expect(serviceQuantityUnit(packaged)).toBeNull();
    expect(estimateServicePrice(packaged, 4, 3, 'basic')).toBe(90);
  });

  it('checks the full day range against availability and blocked dates', () => {
    const daily = service('per-day');
    expect(isServiceAvailable(daily, '2026-12-11', 2, 'days')).toBe(true);
    expect(isServiceAvailable(daily, '2026-12-13', 2, 'days')).toBe(false);
    expect(isServiceAvailable(daily, '2026-12-20', 2, 'days')).toBe(false);
  });
});
