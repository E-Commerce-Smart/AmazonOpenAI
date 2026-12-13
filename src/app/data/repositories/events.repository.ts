import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { EventPlan } from '../models/event-plan.model';

/** Read/write the "events" collection:  private repo = inject(EventsRepository);  */
@Injectable({ providedIn: 'root' })
export class EventsRepository extends MockApiRepository<EventPlan> {
  protected readonly collection = 'events';
}
