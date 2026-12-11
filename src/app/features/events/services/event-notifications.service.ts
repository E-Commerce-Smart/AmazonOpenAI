import { Injectable, inject } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { EventPlan } from '@data/models/event-plan.model';

type EventNotice = Pick<EventPlan, 'id' | 'userId' | 'name' | 'status' | 'startDate' | 'endDate'>;
export function eventChangedText(event: EventNotice) {
  return {
    title: event.status === 'cancelled' ? 'Event cancelled' : 'Event updated',
    body: `Your event "${event.name}" is now ${event.status}, scheduled for ${event.startDate.slice(0, 10)} to ${event.endDate.slice(0, 10)}.`,
  };
}

@Injectable({ providedIn: 'root' })
export class EventNotificationsService {
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);

  async created(event: EventNotice): Promise<boolean> {
    if (!this.concernsAnotherUser(event)) return false;
    return this.notifications.notify(event.userId, 'system', 'Event created', `Your event "${event.name}" has been created.`, '/events/' + event.id);
  }
  async changed(before: EventNotice, after: EventNotice): Promise<boolean> {
    const hasChange = before.status !== after.status || before.startDate !== after.startDate || before.endDate !== after.endDate;
    if (!hasChange || !this.concernsAnotherUser(after)) return false;
    const text = eventChangedText(after);
    return this.notifications.notify(after.userId, 'system', text.title, text.body, '/events/' + after.id);
  }
  private concernsAnotherUser(event: EventNotice): boolean {
    const actorId = this.auth.profile()?.id;
    return !!actorId && !!event.userId && actorId !== event.userId;
  }
}
