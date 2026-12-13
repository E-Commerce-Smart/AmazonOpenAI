import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { Quote } from '../models/quote.model';

/** Read/write the "quotes" collection:  private repo = inject(QuotesRepository);  */
@Injectable({ providedIn: 'root' })
export class QuotesRepository extends MockApiRepository<Quote> {
  protected readonly collection = 'quotes';
}
