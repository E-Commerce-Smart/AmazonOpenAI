// GENERATED from team/entities/packages.json — DO NOT EDIT BY HAND.
// Owner: Sara Alrjoub (sara-alrjoub). To change this shape: edit the JSON, then run `npm run gen`.

/** Package — A company bundle of products/services/venue/catering for an event type, with a total price. */
export interface EventPackage {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  companyId: string;
  company: {
    name: string;
    logoUrl: string;
  };
  name: string;
  description: string;
  eventType: string;
  guestRange: {
    min: number;
    max: number;
  };
  items: Array<{
    itemType: 'product' | 'service' | 'venue' | 'catering';
    itemId: string;
    name: string;
    quantity: number;
    unitPrice: number;
  }>;
  totalPrice: number;
  currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  isAiGenerated: boolean;
  status: 'draft' | 'published' | 'hidden';
}

/** Payload for creating a EventPackage (id and timestamps are added for you). */
export type NewEventPackage = Omit<EventPackage, 'id' | 'createdAt' | 'updatedAt'>;
