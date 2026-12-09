import { describe, expect, it } from 'vitest';
import { budgetPerGuest, createEventPayload } from './create-event.logic';

describe('budgetPerGuest', () => {
  it('calculates the live budget estimate only from usable values', () => {
    expect(budgetPerGuest(1200, 60)).toBe(20);
    expect(budgetPerGuest(0, 10)).toBe(0);
    expect(budgetPerGuest(100, 0)).toBeNull();
    expect(budgetPerGuest(-1, 10)).toBeNull();
  });
});

describe('createEventPayload', () => {
  it('builds a planning event with the current user as its owner', () => {
    const event = createEventPayload(
      { name: '  Team day  ', type: 'corporate', date: '2027-01-20', venueName: '  Hall A  ', address: '  1 King Street  ', city: '  Amman  ', attendees: 40, budget: 800, description: '  A planning day.  ', venuePhotoUrl: '' },
      { id: 'user-1', email: 'owner@example.com' },
    );

    expect(event.status).toBe('planning');
    expect(event.userId).toBe('user-1');
    expect(event.team).toEqual([{ userId: 'user-1', email: 'owner@example.com', role: 'owner', permissions: ['manage-event'] }]);
    expect(event.location).toEqual({ name: 'Hall A', address: '1 King Street', city: 'Amman' });
    expect(event.venuePhotoUrl).toBeUndefined();
    expect(event.schedule).toEqual([]);
  });
});
