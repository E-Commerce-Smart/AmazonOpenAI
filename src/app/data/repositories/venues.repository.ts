import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Venue } from '../models/venue.model';

/** Read/write the "venues" collection:  private repo = inject(VenuesRepository);  */
@Injectable({ providedIn: 'root' })
export class VenuesRepository extends MockApiRepository<Venue> {
  protected readonly collection = 'venues';
}
