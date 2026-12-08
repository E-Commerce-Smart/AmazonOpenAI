// GENERATED from team/entities/venues.json — DO NOT EDIT BY HAND.
// Owner: Sara Aldoulat (sara-aldoulat). To change this shape: edit the JSON, then run `npm run gen`.

/** Venue — Halls, meeting rooms, gardens, hotels and outdoor spaces. */
export interface Venue {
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
  images: string[];
  location: {
    city: string;
    address: string;
    lat?: number;
    lng?: number;
  };
  capacity: {
    min: number;
    max: number;
  };
  areaSqm: number;
  eventTypes: string[];
  amenities: string[];
  includedEquipment: string[];
  pricing: {
    model: 'per-hour' | 'per-day';
    price: number;
    currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  };
  bookingTerms: string;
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

/** Payload for creating a Venue (id and timestamps are added for you). */
export type NewVenue = Omit<Venue, 'id' | 'createdAt' | 'updatedAt'>;
