// GENERATED from team/entities/addresses.json — DO NOT EDIT BY HAND.
// Owner: Alaa (alaa). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Address } from '../models/address.model';

/** Read/write the "addresses" collection:  private repo = inject(AddressesRepository);  */
@Injectable({ providedIn: 'root' })
export class AddressesRepository extends MockApiRepository<Address> {
  protected readonly collection = 'addresses';
}
