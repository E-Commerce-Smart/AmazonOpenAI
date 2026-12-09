import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { EventsRepository } from '@data/repositories/events.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import type { EventPlan } from '@data/models/event-plan.model';
import { MultiEventPage } from './multi-event.page';

const event: EventPlan = {
  id: 'event', userId: 'owner', name: 'Conference', type: 'conference', createdAt: '', updatedAt: '',
  startDate: '2027-01-01', endDate: '2027-01-01', location: { name: '', address: '', city: '' },
  attendees: 1, budget: { total: 100, currency: 'JOD', allocations: [{ category: 'venue', planned: 100, actual: 30 }] },
  description: '', status: 'planning', schedule: [], team: [], tasks: [{ id: 'task', title: 'Book venue', done: true }],
};
describe('MultiEventPage', () => {
  const repository = { list: vi.fn() };
  beforeEach(() => {
    localStorage.clear();
    repository.list.mockReturnValue(of([event]));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: { profile: () => ({ id: 'owner' }) } }, { provide: EventsRepository, useValue: repository },
      ...[EventRequirementsRepository, OrdersRepository, RentalsRepository, BookingsRepository].map(provide => ({ provide, useValue: { list: () => of([]) } })),
    ] });
  });
  it('keeps currency totals separate and persists the active event', async () => {
    repository.list.mockReturnValue(of([event, { ...event, id: 'other', budget: { ...event.budget, currency: 'USD' } }]));
    const fixture = TestBed.createComponent(MultiEventPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    expect(page.totals()).toEqual([{ currency: 'JOD', budget: 100, actual: 30, committed: 0 }, { currency: 'USD', budget: 100, actual: 30, committed: 0 }]);
    page.summaries.set({ event: { progress: 50, committed: [{ currency: 'JOD', amount: 70 }] } });
    expect(page.totals()[0].committed).toBe(70);
    expect(page.committedInBudgetCurrency(event)).toBe(70);
    page.setActive('event');
    expect(localStorage.getItem('activeEventId')).toBe('event');
    expect(page.progress(event)).toBe(100);
  });
  it('renders empty and error states', async () => {
    repository.list.mockReturnValue(of([]));
    const fixture = TestBed.createComponent(MultiEventPage);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No events found');
    repository.list.mockReturnValue(throwError(() => new Error('offline')));
    await fixture.componentInstance.load();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Could not load');
  });
});
