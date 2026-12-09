// Page #40 My Reviews — the small pure functions of the page (easy to test).
import type { Review } from '@data/models/review.model';

export const MIN_REVIEW_LENGTH = 10;
export const MAX_REVIEW_LENGTH = 1000;

export interface ReviewFormValues {
  rating: number;
  body: string;
}

/** Only the reviews that the user wrote, newest first (a second check on top of the repository filter). */
export function ownReviews(reviews: Review[], userId: string): Review[] {
  return reviews.filter((review) => review.userId === userId).sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}

/** The only fields the user may change on a review: the rating and the text. */
export function buildReviewChanges(values: ReviewFormValues): Pick<Review, 'rating' | 'body'> {
  return { rating: Number(values.rating), body: values.body.trim() };
}

const TARGET_PAGES: Record<Review['targetType'], string> = {
  product: '/products',
  service: '/services',
  venue: '/venues',
  catering: '/catering',
  company: '/companies',
};

/** The page of the thing that was reviewed. */
export function targetLink(review: Review): string {
  return `${TARGET_PAGES[review.targetType]}/${review.targetId}`;
}
