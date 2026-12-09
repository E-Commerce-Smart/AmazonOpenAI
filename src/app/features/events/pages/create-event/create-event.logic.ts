import type { NewEventPlan } from '@data/models/event-plan.model';

export type EventType = NewEventPlan['type'];

export interface CreateEventValues {
  name: string;
  type: EventType;
  date: string;
  venueName: string;
  address: string;
  city: string;
  attendees: number;
  budget: number;
  description: string;
  venuePhotoUrl: string;
}

export interface EventOwner {
  id: string;
  email: string;
}

export function budgetPerGuest(budget: number, attendees: number): number | null {
  return budget >= 0 && attendees > 0 ? budget / attendees : null;
}

/** Makes a complete EventPlan payload from the smaller form used to start planning. */
export function createEventPayload(values: CreateEventValues, owner: EventOwner): NewEventPlan {
  const eventTime = `${values.date}T10:00:00.000Z`;
  const photoUrl = values.venuePhotoUrl.trim();

  return {
    userId: owner.id,
    name: values.name.trim(),
    type: values.type,
    startDate: eventTime,
    endDate: eventTime,
    location: { name: values.venueName.trim(), address: values.address.trim(), city: values.city.trim() },
    attendees: values.attendees,
    budget: { total: values.budget, currency: 'JOD', allocations: [] },
    description: values.description.trim(),
    ...(photoUrl ? { venuePhotoUrl: photoUrl } : {}),
    status: 'planning',
    schedule: [],
    team: [{ userId: owner.id, email: owner.email, role: 'owner', permissions: ['manage-event'] }],
    tasks: [],
  };
}
