// GENERATED from team/entities/eventRequirements.json — DO NOT EDIT BY HAND.
// Owner: Raghad (raghad). To change this shape: edit the JSON, then run `npm run gen`.

/** Event requirement — Checklist line of an event (e.g. 150 chairs). Can be linked to a real item once chosen. */
export interface EventRequirement {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  eventId: string;
  label: string;
  category: 'furniture' | 'sound-lighting' | 'screens' | 'stage' | 'decor' | 'photography' | 'catering' | 'venue' | 'other';
  quantity: number;
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'linked' | 'done';
  estimatedCost?: number;
  linkedItem?: {
    type: 'product' | 'service' | 'venue' | 'catering';
    id: string;
    mode?: 'buy' | 'rent';
    name?: string;
    unitPrice?: number;
    currency?: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
  };
}

/** Payload for creating a EventRequirement (id and timestamps are added for you). */
export type NewEventRequirement = Omit<EventRequirement, 'id' | 'createdAt' | 'updatedAt'>;
