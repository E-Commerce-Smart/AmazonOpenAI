// GENERATED from team/entities/payments.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.

/** Mock payment — Record of a MOCK payment (no real gateway). One payment can settle several orders/rentals/bookings. */
export interface Payment {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  userId: string;
  amount: number;
  currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  method: 'card' | 'cash-on-delivery' | 'cliq' | 'wallet';
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  mock: boolean; // always true in this project
  reference: string;
  targets: Array<{
    type: 'order' | 'rental' | 'booking';
    id: string;
  }>;
  cardLast4?: string;
  paidAt?: string;
}

/** Payload for creating a Payment (id and timestamps are added for you). */
export type NewPayment = Omit<Payment, 'id' | 'createdAt' | 'updatedAt'>;
