import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Rfq } from '../models/rfq.model';

/** Read/write the "rfqs" collection:  private repo = inject(RfqsRepository);  */
@Injectable({ providedIn: 'root' })
export class RfqsRepository extends MockApiRepository<Rfq> {
  protected readonly collection = 'rfqs';
}
