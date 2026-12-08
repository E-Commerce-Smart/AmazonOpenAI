// GENERATED from team/entities/contracts.json — DO NOT EDIT BY HAND.
// Owner: Alaa (alaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Digital contract & deposit — E-signed agreement for a rental or booking, with deposit state and before/after condition reports. */
export interface Contract {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  kind: 'rental' | 'booking';
  rentalId?: string;
  bookingId?: string;
  customerId: string;
  companyId: string;
  terms: {
    cancellationPolicy: string;
    paymentTerms: string;
    lateFeePerDay: number;
    notes?: string;
  };
  deposit: {
    amount: number;
    status: 'none' | 'held' | 'released' | 'forfeited';
  };
  signatures: Array<{
    userId: string;
    signedAt: string;
    signatureDataUrl: string; // base64 PNG of the drawn signature
  }>;
  conditionReports: Array<{
    phase: 'before-delivery' | 'after-return';
    notes: string;
    photos: string[];
    checkedByUserId: string;
    checkedAt: string;
  }>;
  status: 'draft' | 'awaiting-signature' | 'active' | 'completed' | 'cancelled';
}

/** Payload for creating a Contract (id and timestamps are added for you). */
export type NewContract = Omit<Contract, 'id' | 'createdAt' | 'updatedAt'>;
