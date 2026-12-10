import type { Service } from '@data/models/service.model';

export type ServiceSort = 'newest' | 'price' | 'rating';

export interface ServiceFilters {
  search: string;
  kind: string;
  categoryId: string;
  city: string;
  maxPrice: string;
  minimumRating: string;
  sortBy: ServiceSort;
}

export function filterServices(services: Service[], filters: ServiceFilters): Service[] {
  const search = filters.search.trim().toLowerCase();
  const maximumPrice = Number(filters.maxPrice);
  const minimumRating = Number(filters.minimumRating);

  const filtered = services.filter((service) => {
    if (filters.kind && service.kind !== filters.kind) return false;
    if (filters.categoryId && service.categoryId !== filters.categoryId) return false;
    if (filters.city && !(service.coveredLocations ?? []).includes(filters.city)) return false;
    if (filters.maxPrice && service.pricing.basePrice > maximumPrice) return false;
    if ((service.rating?.average ?? 0) < minimumRating) return false;

    if (search) {
      const searchableText = [service.name, service.description, service.kind, service.company?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!searchableText.includes(search)) return false;
    }

    return true;
  });

  return filtered.sort((first, second) => {
    if (filters.sortBy === 'price') {
      return first.pricing.basePrice - second.pricing.basePrice || compareCreatedAt(first.createdAt, second.createdAt);
    }
    if (filters.sortBy === 'rating') {
      return (second.rating?.average ?? 0) - (first.rating?.average ?? 0) || compareCreatedAt(first.createdAt, second.createdAt);
    }
    return compareCreatedAt(first.createdAt, second.createdAt);
  });
}

function compareCreatedAt(first: string, second: string): number {
  const firstTime = Date.parse(first);
  const secondTime = Date.parse(second);
  const safeFirstTime = Number.isFinite(firstTime) ? firstTime : Number.NEGATIVE_INFINITY;
  const safeSecondTime = Number.isFinite(secondTime) ? secondTime : Number.NEGATIVE_INFINITY;
  if (safeFirstTime === safeSecondTime) return 0;
  return safeFirstTime > safeSecondTime ? -1 : 1;
}
