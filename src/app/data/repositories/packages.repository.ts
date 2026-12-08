// GENERATED from team/entities/packages.json — DO NOT EDIT BY HAND.
// Owner: Sara Alrjoub (sara-alrjoub). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { EventPackage } from '../models/event-package.model';

/** Read/write the "packages" collection:  private repo = inject(PackagesRepository);  */
@Injectable({ providedIn: 'root' })
export class PackagesRepository extends MockApiRepository<EventPackage> {
  protected readonly collection = 'packages';
}
