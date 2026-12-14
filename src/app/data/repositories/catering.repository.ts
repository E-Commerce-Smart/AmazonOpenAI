import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { CateringOffer } from '../models/catering-offer.model';

/** Read/write the "catering" collection:  private repo = inject(CateringRepository);  */
@Injectable({ providedIn: 'root' })
export class CateringRepository extends MockApiRepository<CateringOffer> {
  protected readonly collection = 'catering';
}
