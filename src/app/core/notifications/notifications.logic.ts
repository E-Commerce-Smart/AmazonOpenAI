// OWNER: Wadea (wadea) — simple helpers for the notification centre (no Angular, easy to unit test).
import type { AppNotification, NewAppNotification } from '@data/models/app-notification.model';

export type NotificationType = AppNotification['type'];
export type NotificationFilter = 'all' | 'unread';

export const NOTIFICATION_FILTERS: Array<{ value: NotificationFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
];

/** The bell checks the database again after this many milliseconds (the database has no push). */
export const POLL_INTERVAL_MS = 30_000;

const MAX_TITLE_LENGTH = 100;
const MAX_BODY_LENGTH = 300;

export function newestFirst(items: AppNotification[]): AppNotification[] {
  return [...items].sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}

export function unreadCount(items: AppNotification[]): number {
  return items.filter((item) => !item.read).length;
}

export function filterNotifications(items: AppNotification[], filter: NotificationFilter): AppNotification[] {
  return filter === 'unread' ? items.filter((item) => !item.read) : items;
}

/** Builds the record for notify(). Long texts are cut so one bad caller cannot fill the page. */
export function buildNotification(userId: string, type: NotificationType, title: string, body: string, link?: string): NewAppNotification {
  return {
    userId,
    type,
    title: title.trim().slice(0, MAX_TITLE_LENGTH),
    body: body.trim().slice(0, MAX_BODY_LENGTH),
    ...(link ? { link } : {}),
    read: false,
  };
}

/** Only links inside the app are used, so a notification can never send a user to another site. */
export function safeLink(link: string | undefined): string | null {
  return link && link.startsWith('/') && !link.startsWith('//') ? link : null;
}
