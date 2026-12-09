import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { EventPlan } from '@data/models/event-plan.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { addAmounts } from './budget-planner.logic';
import { BudgetPlannerService } from './budget-planner.service';

const event = { id: 'e1', userId: 'u1', budget: { total: 100, currency: 'JOD', allocations: [{ category: 'Venue', planned: 50, actual: 20 }] } } as unknown as EventPlan;

describe('BudgetPlannerService', () => {
  function create() {
    const events = { list: vi.fn().mockReturnValue(of([event])), update: vi.fn().mockReturnValue(of(event)) };
    TestBed.configureTestingModule({ providers: [{ provide: EventsRepository, useValue: events }] });
    return { service: TestBed.inject(BudgetPlannerService), events };
  }

  it('loads the events of one user', async () => {
    const { service, events } = create();

    expect(await service.loadEvents('u1')).toEqual([event]);
    expect(events.list).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('gives an empty list when there is nothing', async () => {
    const { service, events } = create();
    events.list.mockReturnValue(of(null));

    expect(await service.loadEvents('u1')).toEqual([]);
  });

  it('saves the new total and allocations on the event and keeps what was spent', async () => {
    const { service, events } = create();
    const lines = addAmounts([{ category: 'Venue', percent: 100, reason: '' }], 1000);

    const saved = await service.saveBudget(event, lines, 1000, 'JOD');

    const expectedBudget = { total: 1000, currency: 'JOD', allocations: [{ category: 'Venue', planned: 1000, actual: 20 }] };
    expect(events.update).toHaveBeenCalledWith('e1', { budget: expectedBudget });
    expect(saved.budget).toEqual(expectedBudget);
  });
});
