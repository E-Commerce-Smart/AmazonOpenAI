// GENERATED from team/entities/addresses.json — DO NOT EDIT BY HAND.
// Owner: Alaa (alaa). To change this shape: edit the JSON, then run `npm run gen`.

/** Saved address — Delivery addresses and event locations of a user. */
export interface Address {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  userId: string;
  label: string; // Home, Office...
  kind: 'delivery' | 'event';
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  country: string;
  location?: {
    lat: number;
    lng: number;
  };
  isDefault: boolean;
}

/** Payload for creating a Address (id and timestamps are added for you). */
export type NewAddress = Omit<Address, 'id' | 'createdAt' | 'updatedAt'>;
