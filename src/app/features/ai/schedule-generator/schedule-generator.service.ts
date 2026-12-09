// Module #13 AI Event Schedule Generator — reads the events of the user and saves a confirmed schedule on one event
// (repositories only).
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { EventPlan } from '@data/models/event-plan.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { scheduleToSave, type ScheduleItem } from './schedule-generator.logic';

@Injectable({ providedIn: 'root' })
export class ScheduleGeneratorService {
  private readonly events = inject(EventsRepository);

  async loadEvents(userId: string): Promise<EventPlan[]> {
    return (await firstValueFrom(this.events.list({ userId }))) ?? [];
  }

  /** Replaces the schedule of the event. Only called after the user confirmed. */
  async saveSchedule(event: EventPlan, items: ScheduleItem[]): Promise<EventPlan> {
    const schedule = scheduleToSave(items);
    await firstValueFrom(this.events.update(event.id, { schedule }));
    return { ...event, schedule };
  }
}
