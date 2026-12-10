// OWNER: Wadea (wadea) — the notification centre of one user: notify(), unread count, 30-second polling.
// Other features call notify(); they never write the `notifications` collection by hand (see README.md).
import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { AppNotification } from '@data/models/app-notification.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { NotificationsRepository } from '@data/repositories/notifications.repository';
import { POLL_INTERVAL_MS, buildNotification, newestFirst, unreadCount, type NotificationType } from './notifications.logic';
import { newRemindersOnly, type Reminder } from './reminders.logic';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly repository = inject(NotificationsRepository);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private timerId: ReturnType<typeof setInterval> | null = null;

  /** The notifications of the signed-in user, newest first. */
  readonly items = signal<AppNotification[]>([]);
  readonly unread = computed(() => unreadCount(this.items()));

  /**
   * Creates a notification for a user. It never throws: a missing notification must not break the
   * order, payment or booking that called it. Returns false when it could not be saved.
   */
  async notify(userId: string, type: NotificationType, title: string, body: string, link?: string): Promise<boolean> {
    try {
      await firstValueFrom(this.repository.create(buildNotification(userId, type, title, body, link)));
      if (userId === this.auth.profile()?.id) await this.refresh();
      return true;
    } catch {
      console.warn('Notification could not be saved.');
      return false;
    }
  }

  /**
   * Tells the owner of a company. An order, rental or booking only carries the companyId, so this finds the owner first.
   * It never throws either. Returns false when the company or its owner is missing, or the notification could not be saved.
   */
  async notifyCompanyOwner(companyId: string, type: NotificationType, title: string, body: string, link?: string): Promise<boolean> {
    try {
      // Read lazily so a page that never notifies a company does not need the companies repository.
      const company = await firstValueFrom(this.injector.get(CompaniesRepository).get(companyId));
      if (!company?.ownerUserId) return false;
      return await this.notify(company.ownerUserId, type, title, body, link);
    } catch {
      console.warn('The owner of the company could not be found.');
      return false;
    }
  }

  /**
   * Creates the reminders the person does not have yet (same title and same text). It reads the saved notifications first,
   * so opening the dashboard twice never makes a second copy. When the list cannot be read it creates nothing.
   * Returns how many were created. It never throws.
   */
  async createRemindersOnce(userId: string, reminders: Reminder[]): Promise<number> {
    if (reminders.length === 0 || userId !== this.auth.profile()?.id) return 0;
    try {
      await this.refresh();
    } catch {
      return 0;
    }
    let createdCount = 0;
    for (const reminder of newRemindersOnly(reminders, this.items())) {
      if (await this.notify(userId, reminder.type, reminder.title, reminder.body, reminder.link)) createdCount += 1;
    }
    return createdCount;
  }

  /** Loads the notifications of the signed-in user. Throws when the database cannot be read. */
  async refresh(): Promise<void> {
    const userId = this.auth.profile()?.id;
    if (!userId) {
      this.items.set([]);
      return;
    }
    const rows = (await firstValueFrom(this.repository.list({ userId }))) ?? [];
    this.items.set(newestFirst(rows));
  }

  /** The bell calls this when it appears. A failed check is ignored: the next check tries again. */
  startPolling(): void {
    if (this.timerId !== null) return;
    void this.refreshQuietly();
    this.timerId = setInterval(() => void this.refreshQuietly(), POLL_INTERVAL_MS);
  }

  stopPolling(): void {
    if (this.timerId === null) return;
    clearInterval(this.timerId);
    this.timerId = null;
    this.items.set([]);
  }

  async markRead(id: string): Promise<void> {
    const item = this.items().find((notification) => notification.id === id);
    if (!item || item.read) return;
    const changes = { read: true, readAt: new Date().toISOString() };
    await firstValueFrom(this.repository.update(id, changes));
    this.items.update((all) => all.map((notification) => (notification.id === id ? { ...notification, ...changes } : notification)));
  }

  async markAllRead(): Promise<void> {
    const unreadItems = this.items().filter((notification) => !notification.read);
    await Promise.all(unreadItems.map((notification) => this.markRead(notification.id)));
  }

  async remove(id: string): Promise<void> {
    await firstValueFrom(this.repository.delete(id));
    this.items.update((all) => all.filter((notification) => notification.id !== id));
  }

  private async refreshQuietly(): Promise<void> {
    try {
      await this.refresh();
    } catch {
      console.warn('Could not check for new notifications.');
    }
  }
}
