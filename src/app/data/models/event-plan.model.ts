// GENERATED from team/entities/events.json — DO NOT EDIT BY HAND.
// Owner: Raghad (raghad). To change this shape: edit the JSON, then run `npm run gen`.

/** Customer event — An event a customer is planning. Orders / rentals / bookings / requirements point TO the event via eventId. */
export interface EventPlan {
  id: string; // assigned by MockAPI
  createdAt: string; // ISO datetime (set by repository)
  updatedAt: string; // ISO datetime (set by repository)
  userId: string;
  name: string;
  type: 'wedding' | 'conference' | 'exhibition' | 'birthday' | 'graduation' | 'corporate' | 'other';
  startDate: string;
  endDate: string;
  location: {
    name: string;
    address: string;
    city: string;
  };
  attendees: number;
  budget: {
    total: number;
    currency: 'JOD' | 'USD' | 'EUR' | 'SAR' | 'AED';
    allocations: Array<{
      category: string;
      planned: number;
      actual: number;
    }>;
  };
  description: string;
  venuePhotoUrl?: string;
  status: 'draft' | 'planning' | 'confirmed' | 'live' | 'completed' | 'cancelled';
  schedule: Array<{
    id: string;
    title: string;
    start: string; // HH:mm
    end: string; // HH:mm
    speaker?: string;
    type: 'session' | 'break' | 'setup' | 'other';
  }>;
  team: Array<{
    userId: string;
    email: string;
    role: 'owner' | 'organizer' | 'viewer';
    permissions: string[];
  }>;
  tasks: Array<{
    id: string;
    title: string;
    assigneeUserId?: string;
    dueDate?: string;
    done: boolean;
  }>;
}

/** Payload for creating a EventPlan (id and timestamps are added for you). */
export type NewEventPlan = Omit<EventPlan, 'id' | 'createdAt' | 'updatedAt'>;
