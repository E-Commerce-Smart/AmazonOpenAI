// GENERATED from team/entities/companies.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Company } from '../models/company.model';

/** Read/write the "companies" collection:  private repo = inject(CompaniesRepository);  */
@Injectable({ providedIn: 'root' })
export class CompaniesRepository extends MockApiRepository<Company> {
  protected readonly collection = 'companies';
}
