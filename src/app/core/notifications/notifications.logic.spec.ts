// OWNER: Wadea (wadea) — tests of the notification helpers.
import type { AppNotification } from '@data/models/app-notification.model';
import { buildNotification, filterNotifications, newestFirst, safeLink, unreadCount } from './notifications.logic';

function item(id: string, createdAt: string, read: boolean): AppNotification {
  return { id, createdAt, updatedAt: createdAt, userId: 'u1', type: 'order', title: id, body: '', read };
}

describe('notification helpers', () => {
  const items = [item('a', '2026-12-01T10:00:00Z', true), item('b', '2026-12-03T10:00:00Z', false), item('c', '2026-12-02T10:00:00Z', false)];

  it('sorts the newest first without changing the original list', () => {
    expect(newestFirst(items).map((row) => row.id)).toEqual(['b', 'c', 'a']);
    expect(items[0].id).toBe('a');
  });

  it('counts and filters unread notifications', () => {
    expect(unreadCount(items)).toBe(2);
    expect(filterNotifications(items, 'unread').map((row) => row.id)).toEqual(['b', 'c']);
    expect(filterNotifications(items, 'all')).toHaveLength(3);
  });

  it('builds an unread record and cuts long texts', () => {
    const record = buildNotification('u1', 'payment', ` ${'t'.repeat(150)} `, 'b'.repeat(400), '/shop/orders/1');
    expect(record.read).toBe(false);
    expect(record.title).toHaveLength(100);
    expect(record.body).toHaveLength(300);
    expect(record.link).toBe('/shop/orders/1');
  });

  it('leaves the link out when there is none', () => {
    expect('link' in buildNotification('u1', 'system', 'Hi', 'Hello')).toBe(false);
  });

  it('only allows links inside the app', () => {
    expect(safeLink('/rentals/1')).toBe('/rentals/1');
    expect(safeLink('https://evil.example')).toBeNull();
    expect(safeLink('//evil.example')).toBeNull();
    expect(safeLink(undefined)).toBeNull();
  });
});
