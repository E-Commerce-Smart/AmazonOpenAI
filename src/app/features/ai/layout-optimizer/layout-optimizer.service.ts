// Module #17 AI Venue Layout Optimizer — reads venues and events, and adds the equipment of a confirmed layout to the
// checklist of an event (repositories only).
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { NewEventRequirement } from '@data/models/event-requirement.model';
import type { EventPlan } from '@data/models/event-plan.model';
import type { Venue } from '@data/models/venue.model';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';

export interface SavedRequirements {
  added: number;
  /** Lines that were already on the event with the same label. */
  skipped: number;
}

@Injectable({ providedIn: 'root' })
export class LayoutOptimizerService {
  private readonly venues = inject(VenuesRepository);
  private readonly events = inject(EventsRepository);
  private readonly requirements = inject(EventRequirementsRepository);

  async loadVenues(): Promise<Venue[]> {
    return (await firstValueFrom(this.venues.list({ status: 'published' }))) ?? [];
  }

  async loadEvents(userId: string): Promise<EventPlan[]> {
    return (await firstValueFrom(this.events.list({ userId }))) ?? [];
  }

  /** Adds the lines to the checklist of the event. A line whose label is already there is not added twice. */
  async saveRequirements(eventId: string, lines: NewEventRequirement[]): Promise<SavedRequirements> {
    const existing = (await firstValueFrom(this.requirements.list({ eventId }))) ?? [];
    const knownLabels = existing.map((requirement) => requirement.label.toLowerCase());
    const newLines = lines.filter((line) => !knownLabels.includes(line.label.toLowerCase()));
    for (const line of newLines) await firstValueFrom(this.requirements.create(line));
    return { added: newLines.length, skipped: lines.length - newLines.length };
  }
}
