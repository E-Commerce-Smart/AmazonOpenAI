// GENERATED from team/entities/services.json — DO NOT EDIT BY HAND.
// Owner: Sara Aldoulat (sara-aldoulat). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Service } from '../models/service.model';

/** Read/write the "services" collection:  private repo = inject(ServicesRepository);  */
@Injectable({ providedIn: 'root' })
export class ServicesRepository extends MockApiRepository<Service> {
  protected readonly collection = 'services';
}
