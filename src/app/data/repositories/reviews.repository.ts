// GENERATED from team/entities/reviews.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Review } from '../models/review.model';

/** Read/write the "reviews" collection:  private repo = inject(ReviewsRepository);  */
@Injectable({ providedIn: 'root' })
export class ReviewsRepository extends MockApiRepository<Review> {
  protected readonly collection = 'reviews';
}
