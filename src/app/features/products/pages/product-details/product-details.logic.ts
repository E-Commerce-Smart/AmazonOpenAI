import type { Review } from '@data/models/review.model';

export interface ProductRating {
  average: number;
  count: number;
}

export function ratingFromVisibleReviews(fallback: ProductRating, reviews: Review[]): ProductRating {
  if (!reviews.length) return fallback;
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  return { average: Math.round((total / reviews.length) * 10) / 10, count: reviews.length };
}
