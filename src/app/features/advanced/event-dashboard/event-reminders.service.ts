import { Injectable, inject } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { EventPlan } from '@data/models/event-plan.model';

const REMINDER_WINDOW_DAYS = 3;
const DAY_MS = 86_400_000;
type ReminderEvent = Pick<EventPlan, 'id' | 'userId' | 'name' | 'status' | 'startDate'>;
export function upcomingEventReminders(events: ReminderEvent[], userId: string, today: string) {
  return events.filter(event => {
    const days = (Date.parse(event.startDate.slice(0, 10)) - Date.parse(today)) / DAY_MS;
    return event.userId === userId && !['cancelled', 'completed'].includes(event.status) && days >= 0 && days <= REMINDER_WINDOW_DAYS;
  }).map(event => ({ title: 'Event starts soon', body: `Your event "${event.name}" starts on ${event.startDate.slice(0, 10)}.`, link: '/events/' + event.id }));
}

@Injectable({ providedIn: 'root' })
export class EventRemindersService {
  private readonly notifications = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private checking = false;

  async check(events: ReminderEvent[], today = new Date().toISOString().slice(0, 10)): Promise<void> {
    const userId = this.auth.profile()?.id;
    if (!userId || this.checking) return;
    const reminders = upcomingEventReminders(events, userId, today);
    if (!reminders.length) return;
    this.checking = true;
    try {
      // Re-read saved notifications: a new page instance must also avoid duplicates.
      try { await this.notifications.refresh(); } catch { return; }
      if (this.auth.profile()?.id !== userId) return;
      const existing = this.notifications.items().map(({ type, link, title, body }) => ({ type, link, title, body }));
      for (const reminder of reminders) {
        if (existing.some(item => item.type === 'reminder' && item.link === reminder.link && item.title === reminder.title && item.body === reminder.body)) continue;
        if (await this.notifications.notify(userId, 'reminder', reminder.title, reminder.body, reminder.link)) {
          existing.push({ ...reminder, type: 'reminder' });
        }
      }
    } finally { this.checking = false; }
  }
}
