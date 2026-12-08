// GENERATED from team/entities/bookings.json — DO NOT EDIT BY HAND.
// Owner: Sara Aldoulat (sara-aldoulat). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Booking } from '../models/booking.model';

/** Read/write the "bookings" collection:  private repo = inject(BookingsRepository);  */
@Injectable({ providedIn: 'root' })
export class BookingsRepository extends MockApiRepository<Booking> {
  protected readonly collection = 'bookings';
}
