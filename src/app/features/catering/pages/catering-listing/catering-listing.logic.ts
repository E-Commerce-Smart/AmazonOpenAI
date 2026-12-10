import type { CateringOffer } from '@data/models/catering-offer.model';

export type CateringSort = 'newest' | 'price' | 'rating';

export function sortCateringOffers(offers: CateringOffer[], sortBy: CateringSort): CateringOffer[] {
  return [...offers].sort((first, second) => {
    if (sortBy === 'price') {
      return first.pricePerPerson - second.pricePerPerson || compareCreatedAt(first.createdAt, second.createdAt);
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
