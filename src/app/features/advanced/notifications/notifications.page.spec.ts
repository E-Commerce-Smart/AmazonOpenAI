// OWNER: Wadea (wadea) — tests of the notifications page.
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotificationService } from '@core/notifications';
import type { AppNotification } from '@data/models/app-notification.model';
import { NotificationsPage } from './notifications.page';

function row(id: string, read: boolean, link?: string): AppNotification {
  return { id, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', userId: 'u1', type: 'order', title: `Title ${id}`, body: 'Body', read, link };
}

async function createPage(options: { items?: AppNotification[]; refreshError?: boolean } = {}) {
  const items = signal<AppNotification[]>(options.items ?? [row('a', false, '/shop/orders/1'), row('b', true)]);
  const service = {
    items,
    unread: () => items().filter((item) => !item.read).length,
    refresh: vi.fn().mockImplementation(() => (options.refreshError ? Promise.reject(new Error('offline')) : Promise.resolve())),
    markRead: vi.fn().mockResolvedValue(undefined),
    markAllRead: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  await TestBed.configureTestingModule({
    imports: [NotificationsPage],
    providers: [provideRouter([]), { provide: NotificationService, useValue: service }],
  }).compileComponents();
  const fixture = TestBed.createComponent(NotificationsPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, service };
}

describe('NotificationsPage', () => {
  it('shows the notifications', async () => {
    const { fixture } = await createPage();
    expect(fixture.nativeElement.textContent).toContain('Title a');
    expect(fixture.nativeElement.textContent).toContain('Title b');
  });

  it('shows the empty state', async () => {
    const { fixture } = await createPage({ items: [] });
    expect(fixture.nativeElement.textContent).toContain('No notifications yet');
  });

  it('shows the error state when loading fails', async () => {
    const { page } = await createPage({ refreshError: true });
    expect(page.loadError()).toContain('could not load');
  });

  it('shows only unread notifications with the unread filter', async () => {
    const { page } = await createPage();
    page.setFilter('unread');
    expect(page.visibleItems().map((item) => item.id)).toEqual(['a']);
  });

  it('marks read and marks all read', async () => {
    const { page, service } = await createPage();
    await page.markRead(row('a', false));
    await page.markAllRead();
    expect(service.markRead).toHaveBeenCalledWith('a');
    expect(service.markAllRead).toHaveBeenCalled();
  });

  it('deletes only after the confirmation', async () => {
    const { page, service } = await createPage();
    page.deleteTarget.set(row('a', false));
    expect(service.remove).not.toHaveBeenCalled();
    await page.deleteNotification();
    expect(service.remove).toHaveBeenCalledWith('a');
    expect(page.deleteTarget()).toBeNull();
  });

  it('shows a message when an action fails', async () => {
    const { page, service } = await createPage();
    service.markAllRead.mockRejectedValue(new Error('offline'));
    await page.markAllRead();
    expect(page.actionError()).toContain('did not work');
  });

  it('only gives links inside the app', async () => {
    const { page } = await createPage();
    expect(page.linkOf(row('x', false, '/rentals/1'))).toBe('/rentals/1');
    expect(page.linkOf(row('y', false, 'https://evil.example'))).toBeNull();
  });
});
