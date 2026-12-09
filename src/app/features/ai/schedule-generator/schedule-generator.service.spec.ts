import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { EventPlan } from '@data/models/event-plan.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { ScheduleGeneratorService } from './schedule-generator.service';

const event = { id: 'e1', userId: 'u1', name: 'Tech day', schedule: [] } as unknown as EventPlan;

function create() {
  const events = { list: vi.fn().mockReturnValue(of([event])), update: vi.fn().mockReturnValue(of({})) };
  TestBed.configureTestingModule({ providers: [{ provide: EventsRepository, useValue: events }] });
  return { service: TestBed.inject(ScheduleGeneratorService), events };
}

describe('ScheduleGeneratorService', () => {
  it('loads the events of the user', async () => {
    const { service, events } = create();

    expect(await service.loadEvents('u1')).toEqual([event]);
    expect(events.list).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('gives an empty list when the database has nothing', async () => {
    const { service, events } = create();
    events.list.mockReturnValue(of(null));

    expect(await service.loadEvents('u1')).toEqual([]);
  });

  it('saves only the schedule, in time order, and returns the updated event', async () => {
    const { service, events } = create();
    const items = [
      { id: '2', title: 'B', start: '11:00', end: '12:00', speaker: 'Sara', type: 'session' as const },
      { id: '1', title: 'A', start: '09:00', end: '10:00', speaker: '', type: 'break' as const },
    ];

    const updated = await service.saveSchedule(event, items);

    const expected = [
      { id: '1', title: 'A', start: '09:00', end: '10:00', type: 'break' },
      { id: '2', title: 'B', start: '11:00', end: '12:00', type: 'session', speaker: 'Sara' },
    ];
    expect(events.update).toHaveBeenCalledWith('e1', { schedule: expected });
    expect(updated.schedule).toEqual(expected);
  });

  it('lets the error through when saving fails', async () => {
    const { service, events } = create();
    events.update.mockImplementation(() => { throw new Error('offline'); });

    await expect(service.saveSchedule(event, [])).rejects.toThrow('offline');
  });
});
