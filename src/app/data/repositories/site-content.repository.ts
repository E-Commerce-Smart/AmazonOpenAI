// GENERATED from team/entities/siteContent.json — DO NOT EDIT BY HAND.
// Owner: Taimaa (taimaa). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { SiteContent } from '../models/site-content.model';

/** Read/write the "siteContent" collection:  private repo = inject(SiteContentRepository);  */
@Injectable({ providedIn: 'root' })
export class SiteContentRepository extends MockApiRepository<SiteContent> {
  protected readonly collection = 'siteContent';
}
