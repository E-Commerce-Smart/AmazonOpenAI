// Module #5 AI Budget Planner — reads the events of the user and saves a confirmed budget (repositories only).
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { EventPlan } from '@data/models/event-plan.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { allocationsToSave, type BudgetLine } from './budget-planner.logic';

@Injectable({ providedIn: 'root' })
export class BudgetPlannerService {
  private readonly events = inject(EventsRepository);

  async loadEvents(userId: string): Promise<EventPlan[]> {
    return (await firstValueFrom(this.events.list({ userId }))) ?? [];
  }

  /** Saves the budget on the event. Only called after the user confirmed. */
  async saveBudget(event: EventPlan, lines: BudgetLine[], totalBudget: number, currency: EventPlan['budget']['currency']): Promise<EventPlan> {
    const existing = event.budget?.allocations ?? [];
    const budget = { total: totalBudget, currency, allocations: allocationsToSave(lines, existing) };
    await firstValueFrom(this.events.update(event.id, { budget }));
    return { ...event, budget };
  }
}
