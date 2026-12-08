// GENERATED from team/entities/catering.json — DO NOT EDIT BY HAND.
// Owner: Sara Aldoulat (sara-aldoulat). To change this shape: edit the JSON, then run `npm run gen`.

/** Catering offer — Buffets, meals, desserts, drinks, coffee/hospitality, live stations and serving staff. */
export interface CateringOffer {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  companyId: string;
  company: {
    name: string;
    logoUrl: string;
  };
  categoryId: string;
  kind: 'buffet' | 'meal' | 'dessert' | 'beverage' | 'coffee' | 'live-station' | 'staff';
  name: string;
  description: string;
  images: string[];
  menu: Array<{
    name: string;
    description: string;
    dietaryTags: string[];
  }>;
  pricePerPerson: number;
  minimumOrderGuests: number;
  maxGuests: number;
  leadTimeHours: number;
  packages: Array<{
    id: string;
    name: string;
    pricePerPerson: number;
    items: string[];
  }>;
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

/** Payload for creating a CateringOffer (id and timestamps are added for you). */
export type NewCateringOffer = Omit<CateringOffer, 'id' | 'createdAt' | 'updatedAt'>;
