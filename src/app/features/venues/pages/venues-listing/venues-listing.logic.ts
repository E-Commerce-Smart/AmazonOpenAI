import type { Venue } from '@data/models/venue.model';

export type VenueSort = 'newest' | 'price' | 'rating';

export function sortVenues(venues: Venue[], sortBy: VenueSort): Venue[] {
  return [...venues].sort((first, second) => {
    if (sortBy === 'price') {
      return first.pricing.price - second.pricing.price || compareCreatedAt(first.createdAt, second.createdAt);
    }
    if (sortBy === 'rating') {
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
  return safeSecondTime - safeFirstTime;
}
