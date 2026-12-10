import { describe, expect, it } from 'vitest';
import type { Review } from '@data/models/review.model';
import { ratingFromVisibleReviews } from './product-details.logic';
import { productPhotos } from '../../components/product-photo.logic';
import { isPlaceholderProductPhoto } from '../../components/product-photo.logic';

const review = (rating: number) => ({ rating }) as Review;

describe('product details display data', () => {
  it('uses the visible product reviews to calculate the displayed rating', () => {
    expect(ratingFromVisibleReviews({ average: 4.8, count: 99 }, [review(5), review(4), review(3)]))
      .toEqual({ average: 4, count: 3 });
  });

  it('keeps the stored rating when no visible reviews exist', () => {
    expect(ratingFromVisibleReviews({ average: 4.2, count: 8 }, [])).toEqual({ average: 4.2, count: 8 });
  });

  it('does not present randomized demo photos as real product photos', () => {
    expect(isPlaceholderProductPhoto('https://picsum.photos/seed/chiavari-chair-gold-1/800/600')).toBe(true);
    expect(productPhotos(['', 'https://picsum.photos/seed/chair/800/600', 'https://cdn.example.com/chair.jpg']))
      .toEqual(['https://cdn.example.com/chair.jpg']);
  });
});
