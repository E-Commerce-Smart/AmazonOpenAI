import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Service } from '../models/service.model';

/** Read/write the "services" collection:  private repo = inject(ServicesRepository);  */
@Injectable({ providedIn: 'root' })
export class ServicesRepository extends MockApiRepository<Service> {
  protected readonly collection = 'services';
}
