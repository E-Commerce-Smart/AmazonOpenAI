// GENERATED from team/entities/orders.json — DO NOT EDIT BY HAND.
// Owner: Wadea (wadea). To change this shape: edit the JSON, then run `npm run gen`.

/** Purchase order — A purchase from ONE company (a mixed cart is split into one order per company). Items are embedded snapshots. */
export interface Order {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  orderNo: string;
  userId: string;
  companyId: string;
  eventId?: string;
  contactEmail?: string; // where the order emails go (set at checkout)
  notes?: string; // note of the customer for the seller (set at checkout)
  items: Array<{
    productId: string;
    name: string;
    imageUrl: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  totals: {
    subtotal: number;
    deliveryFee: number;
    discount: number;
    total: number;
    currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  };
  delivery: {
    address: {
      recipientName: string;
      phone: string;
      line1: string;
      city: string;
    };
    method: 'delivery' | 'pickup';
    expectedDate?: string;
  };
  shipping?: {
    carrier: 'aramex';
    price: number;
    trackingNo: string; // fake AWB of the mock carrier
    status: 'created' | 'picked-up' | 'in-transit' | 'out-for-delivery' | 'delivered';
  };
  status: 'pending' | 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
  paymentId?: string;
  stockReducedAt?: string; // set once, when the stock of the items was reduced, so a reload never reduces it twice
  statusHistory: Array<{
    status: string;
    at: string;
    byUserId: string;
  }>;
}

/** Payload for creating a Order (id and timestamps are added for you). */
export type NewOrder = Omit<Order, 'id' | 'createdAt' | 'updatedAt'>;
