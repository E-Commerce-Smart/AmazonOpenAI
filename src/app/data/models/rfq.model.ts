// GENERATED from team/entities/rfqs.json — DO NOT EDIT BY HAND.
// Owner: Sara Aldoulat (sara-aldoulat). To change this shape: edit the JSON, then run `npm run gen`.

/** Request for quotation — Customer request sent to several companies. Companies answer with `quotes`. */
export interface Rfq {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  userId: string;
  eventId?: string;
  title: string;
  description: string;
  items: Array<{
    description: string;
    categoryId?: string;
    quantity: number;
    mode: 'buy' | 'rent';
  }>;
  budget?: number;
  neededBy: string;
  invitedCompanyIds: string[];
  status: 'open' | 'closed' | 'awarded' | 'cancelled';
  awardedQuoteId?: string;
}

/** Payload for creating a Rfq (id and timestamps are added for you). */
export type NewRfq = Omit<Rfq, 'id' | 'createdAt' | 'updatedAt'>;
