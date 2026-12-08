// GENERATED from team/entities/rfqs.json — DO NOT EDIT BY HAND.
// Owner: Sara Aldoulat (sara-aldoulat). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Rfq } from '../models/rfq.model';

/** Read/write the "rfqs" collection:  private repo = inject(RfqsRepository);  */
@Injectable({ providedIn: 'root' })
export class RfqsRepository extends MockApiRepository<Rfq> {
  protected readonly collection = 'rfqs';
}
