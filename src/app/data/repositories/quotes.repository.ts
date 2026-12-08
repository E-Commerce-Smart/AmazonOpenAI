// GENERATED from team/entities/quotes.json — DO NOT EDIT BY HAND.
// Owner: Sara Aldoulat (sara-aldoulat). To change this shape: edit the JSON, then run `npm run gen`.
import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Quote } from '../models/quote.model';

/** Read/write the "quotes" collection:  private repo = inject(QuotesRepository);  */
@Injectable({ providedIn: 'root' })
export class QuotesRepository extends MockApiRepository<Quote> {
  protected readonly collection = 'quotes';
}
