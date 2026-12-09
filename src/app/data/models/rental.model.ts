// GENERATED from team/entities/rentals.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.

/** Rental order — ONE product per rental record (so availability can be queried with ?productId=...). Overlap check = fetch active rentals of that product and compare dates on the client. */
export interface Rental {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  rentalNo: string;
  userId: string;
  companyId: string;
  productId: string;
  eventId?: string;
  product: {
    name: string;
    imageUrl: string;
  };
  quantity: number;
  startDate: string;
  endDate: string;
  days: number;
  unitPriceDaily: number;
  rentCost: number;
  deliveryFee: number;
  depositAmount: number;
  totalDue: number;
  currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  status: 'requested' | 'approved' | 'rejected' | 'delivered' | 'active' | 'returned' | 'late' | 'cancelled' | 'completed';
  delivery: {
    address: {
      recipientName: string;
      phone: string;
      line1: string;
      city: string;
    };
    scheduledDate?: string;
    deliveredAt?: string;
  };
  return: {
    dueDate: string;
    returnedAt?: string;
    earlyReturn: boolean;
    refundAmount?: number;
    conditionNotes?: string;
  };
  cancellationReason?: string; // why an admin or seller cancelled; set together with status 'cancelled' (use adminCancelChanges in @core/rental-engine)
  paymentId?: string;
  contractId?: string;
  statusHistory: Array<{
    status: string;
    at: string;
    byUserId: string;
  }>;
}

/** Payload for creating a Rental (id and timestamps are added for you). */
export type NewRental = Omit<Rental, 'id' | 'createdAt' | 'updatedAt'>;
