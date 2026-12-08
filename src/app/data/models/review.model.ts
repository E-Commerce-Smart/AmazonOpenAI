// GENERATED from team/entities/reviews.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Rating & review — Star rating + written review for a product, service, venue, catering offer or company. */
export interface Review {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  userId: string;
  user: {
    displayName: string;
    avatarUrl?: string;
  };
  targetType: 'product' | 'service' | 'venue' | 'catering' | 'company';
  targetId: string;
  rating: number; // 1-5
  title?: string;
  body: string;
  images: string[];
  status: 'visible' | 'hidden' | 'flagged';
  helpfulCount: number;
}

/** Payload for creating a Review (id and timestamps are added for you). */
export type NewReview = Omit<Review, 'id' | 'createdAt' | 'updatedAt'>;
