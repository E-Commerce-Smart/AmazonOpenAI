// GENERATED from team/entities/services.json — DO NOT EDIT BY HAND.
// Owner: Sara Aldoulat (sara-aldoulat). To change this shape: edit the JSON, then run `npm run gen`.

/** Service — Event services: planning, decoration, photography, technical setup, transport/delivery. */
export interface Service {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  companyId: string;
  company: {
    name: string;
    logoUrl: string;
  };
  categoryId: string;
  kind: 'planning' | 'decoration' | 'photography' | 'technical' | 'transport' | 'other';
  name: string;
  description: string;
  images: string[];
  pricing: {
    model: 'fixed' | 'per-hour' | 'per-day' | 'per-person';
    basePrice: number;
    currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  };
  packages: Array<{
    id: string;
    name: string;
    description: string;
    price: number;
    includes: string[];
  }>;
  scope: string;
  coveredLocations: string[];
  availability: {
    from: string;
    to: string;
    blockedDates?: string[]; // already-booked / unavailable days
  };
  rating: {
    average: number; // 0-5
    count: number;
  };
  status: 'draft' | 'pending-review' | 'published' | 'hidden' | 'rejected';
}

/** Payload for creating a Service (id and timestamps are added for you). */
export type NewService = Omit<Service, 'id' | 'createdAt' | 'updatedAt'>;
