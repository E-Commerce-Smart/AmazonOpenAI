import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { NewEventRequirement } from '@data/models/event-requirement.model';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { LayoutOptimizerService } from './layout-optimizer.service';

function line(label: string): NewEventRequirement {
  return { eventId: 'e1', label, category: 'furniture', quantity: 5, priority: 'medium', status: 'open' };
}

function create() {
  const venues = { list: vi.fn().mockReturnValue(of([{ id: 'v1' }])) };
  const events = { list: vi.fn().mockReturnValue(of([{ id: 'e1' }])) };
  const requirements = { list: vi.fn().mockReturnValue(of([])), create: vi.fn().mockReturnValue(of({})) };
  TestBed.configureTestingModule({
    providers: [
      { provide: VenuesRepository, useValue: venues },
      { provide: EventsRepository, useValue: events },
      { provide: EventRequirementsRepository, useValue: requirements },
    ],
  });
  return { service: TestBed.inject(LayoutOptimizerService), venues, events, requirements };
}

describe('LayoutOptimizerService', () => {
  it('loads only the published venues', async () => {
    const { service, venues } = create();

    expect(await service.loadVenues()).toEqual([{ id: 'v1' }]);
    expect(venues.list).toHaveBeenCalledWith({ status: 'published' });
  });

  it('loads the events of the user', async () => {
    const { service, events } = create();

    expect(await service.loadEvents('u1')).toEqual([{ id: 'e1' }]);
    expect(events.list).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('gives empty lists when the database has nothing', async () => {
    const { service, venues, events } = create();
    venues.list.mockReturnValue(of(null));
    events.list.mockReturnValue(of(undefined));

    expect(await service.loadVenues()).toEqual([]);
    expect(await service.loadEvents('u1')).toEqual([]);
  });

  it('adds every line to the checklist of the event', async () => {
    const { service, requirements } = create();

    const saved = await service.saveRequirements('e1', [line('Chairs (theatre layout)'), line('Stage (theatre layout)')]);

    expect(requirements.list).toHaveBeenCalledWith({ eventId: 'e1' });
    expect(requirements.create).toHaveBeenCalledTimes(2);
    expect(saved).toEqual({ added: 2, skipped: 0 });
  });

  it('does not add a line twice when its label is already on the event', async () => {
    const { service, requirements } = create();
    requirements.list.mockReturnValue(of([{ label: 'chairs (THEATRE layout)' }]));

    const saved = await service.saveRequirements('e1', [line('Chairs (theatre layout)'), line('Stage (theatre layout)')]);

    expect(requirements.create).toHaveBeenCalledTimes(1);
    expect(requirements.create).toHaveBeenCalledWith(expect.objectContaining({ label: 'Stage (theatre layout)' }));
    expect(saved).toEqual({ added: 1, skipped: 1 });
  });

  it('lets the error through when saving fails', async () => {
    const { service, requirements } = create();
    requirements.create.mockImplementation(() => { throw new Error('offline'); });

    await expect(service.saveRequirements('e1', [line('Chairs')])).rejects.toThrow('offline');
  });
});
