import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { EventsRepository } from '@data/repositories/events.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import type { EventPlan } from '@data/models/event-plan.model';
import { EventDashboardPage } from './event-dashboard.page';

describe('EventDashboardPage', () => {
  const event: EventPlan = { id: 'event', userId: 'owner', name: 'Conference', type: 'conference', createdAt: '', updatedAt: '', startDate: '2027-01-01', endDate: '2027-01-01', location: { name: '', address: '', city: '' }, attendees: 1, budget: { total: 100, currency: 'JOD', allocations: [] }, description: '', status: 'planning', schedule: [], team: [], tasks: [] };
  const repository = { list: vi.fn(), update: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    repository.list.mockReturnValue(of([event]));
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ event: 'event' }) } } },
      { provide: AuthService, useValue: { profile: () => ({ id: 'owner' }) } }, { provide: EventsRepository, useValue: repository },
      ...[BookingsRepository, RentalsRepository, OrdersRepository, EventRequirementsRepository, PaymentsRepository].map(provide => ({ provide, useValue: { list: () => of([]) } })),
    ] });
  });
  it('selects the requested event and saves valid tasks only', async () => {
    const fixture = TestBed.createComponent(EventDashboardPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    expect(page.selectedId()).toBe('event');
    await page.addTask();
    expect(repository.update).not.toHaveBeenCalled();
    page.taskTitle.setValue('Book venue');
    repository.update.mockImplementation((_id, changes) => of({ ...event, ...changes }));
    await page.addTask();
    expect(page.selected()?.tasks[0].title).toBe('Book venue');
    await page.toggleTask(page.selected()!.tasks[0].id);
    expect(page.selected()?.tasks[0].done).toBe(true);
  });
  it('shows a create action when there are no events', async () => {
    repository.list.mockReturnValue(of([]));
    const fixture = TestBed.createComponent(EventDashboardPage);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No events yet');
  });
});
