// GENERATED from team/entities/rentals.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Rental } from '../models/rental.model';

/** Read/write the "rentals" collection:  private repo = inject(RentalsRepository);  */
@Injectable({ providedIn: 'root' })
export class RentalsRepository extends MockApiRepository<Rental> {
  protected readonly collection = 'rentals';
}
