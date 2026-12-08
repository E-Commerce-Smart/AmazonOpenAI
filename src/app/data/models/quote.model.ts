// GENERATED from team/entities/quotes.json — DO NOT EDIT BY HAND.
// Owner: Sara Aldoulat (sara-aldoulat). To change this shape: edit the JSON, then run `npm run gen`.

/** Supplier quote (bid) — A company bid on an RFQ, with a negotiation thread. */
export interface Quote {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  rfqId: string;
  companyId: string;
  company: {
    name: string;
    logoUrl: string;
  };
  lines: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>;
  fees: Array<{
    label: string;
    amount: number;
  }>;
  total: number;
  currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  validUntil: string;
  terms: string;
  thread: Array<{
    fromUserId: string;
    message: string;
    at: string;
  }>;
  status: 'submitted' | 'shortlisted' | 'accepted' | 'rejected' | 'withdrawn';
  attachmentUrl?: string;
}

/** Payload for creating a Quote (id and timestamps are added for you). */
export type NewQuote = Omit<Quote, 'id' | 'createdAt' | 'updatedAt'>;
