import { Injectable } from '@angular/core';
import { MockApiRepository } from '@core/data-access/mock-api.repository';
import type { EventRequirement } from '../models/event-requirement.model';

/** Read/write the "eventRequirements" collection:  private repo = inject(EventRequirementsRepository);  */
@Injectable({ providedIn: 'root' })
export class EventRequirementsRepository extends MockApiRepository<EventRequirement> {
  protected readonly collection = 'eventRequirements';
}
