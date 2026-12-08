// GENERATED from team/entities/contracts.json — DO NOT EDIT BY HAND.
// Owner: Alaa (alaa). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Contract } from '../models/contract.model';

/** Read/write the "contracts" collection:  private repo = inject(ContractsRepository);  */
@Injectable({ providedIn: 'root' })
export class ContractsRepository extends MockApiRepository<Contract> {
  protected readonly collection = 'contracts';
}
