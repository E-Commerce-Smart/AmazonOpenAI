// OWNER: Wadea (wadea) — tests of the notification service (notify, unread, mark read, polling).
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { AppNotification } from '@data/models/app-notification.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { NotificationsRepository } from '@data/repositories/notifications.repository';
import { NotificationService } from './notification.service';
import { POLL_INTERVAL_MS } from './notifications.logic';

function row(id: string, createdAt: string, read = false): AppNotification {
  return { id, createdAt, updatedAt: createdAt, userId: 'u1', type: 'order', title: id, body: '', read };
}

function setup(rows: AppNotification[] = [row('a', '2026-12-01T00:00:00Z'), row('b', '2026-12-02T00:00:00Z')], userId: string | null = 'u1', companyResult: unknown = of({ id: 'c1', ownerUserId: 'owner1' })) {
  const repository = {
    list: vi.fn().mockImplementation(() => of(rows)),
    create: vi.fn().mockImplementation((data: object) => of({ id: 'new', ...data })),
    update: vi.fn().mockImplementation(() => of({})),
    delete: vi.fn().mockImplementation(() => of(undefined)),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: NotificationsRepository, useValue: repository },
      { provide: CompaniesRepository, useValue: { get: vi.fn().mockReturnValue(companyResult) } },
      { provide: AuthService, useValue: { profile: () => (userId ? { id: userId } : null) } },
    ],
  });
  return { service: TestBed.inject(NotificationService), repository };
}

describe('NotificationService', () => {
  afterEach(() => vi.useRealTimers());

  it('loads the notifications of the user, newest first, and counts the unread ones', async () => {
    const { service, repository } = setup();
    await service.refresh();
    expect(repository.list).toHaveBeenCalledWith({ userId: 'u1' });
    expect(service.items().map((item) => item.id)).toEqual(['b', 'a']);
    expect(service.unread()).toBe(2);
  });

  it('shows nothing when nobody is signed in', async () => {
    const { service, repository } = setup([], null);
    await service.refresh();
    expect(repository.list).not.toHaveBeenCalled();
    expect(service.items()).toEqual([]);
  });

  it('notify() creates an unread record', async () => {
    const { service, repository } = setup();
    const isSaved = await service.notify('u2', 'quote', 'New quote', 'You got a quote.', '/rfq/1');
    expect(isSaved).toBe(true);
    expect(repository.create).toHaveBeenCalledWith({ userId: 'u2', type: 'quote', title: 'New quote', body: 'You got a quote.', link: '/rfq/1', read: false });
  });

  it('notify() does not throw when saving fails', async () => {
    const { service, repository } = setup();
    repository.create.mockReturnValue(throwError(() => new Error('offline')));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await service.notify('u2', 'system', 'Hi', 'Hello')).toBe(false);
  });

  it('notifyCompanyOwner() finds the owner of the company and notifies them', async () => {
    const { service, repository } = setup();
    expect(await service.notifyCompanyOwner('c1', 'order', 'New order', 'You have a new order.', '/seller/orders')).toBe(true);
    expect(repository.create).toHaveBeenCalledWith({ userId: 'owner1', type: 'order', title: 'New order', body: 'You have a new order.', link: '/seller/orders', read: false });
  });

  it('notifyCompanyOwner() does nothing when the company or its owner is missing', async () => {
    const missingCompany = setup(undefined, 'u1', of(undefined));
    expect(await missingCompany.service.notifyCompanyOwner('c1', 'order', 'New order', 'Body')).toBe(false);
    expect(missingCompany.repository.create).not.toHaveBeenCalled();
  });

  it('notifyCompanyOwner() does not throw when the company cannot be read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { service, repository } = setup(undefined, 'u1', throwError(() => new Error('offline')));
    expect(await service.notifyCompanyOwner('c1', 'order', 'New order', 'Body')).toBe(false);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('createRemindersOnce() creates only the reminders the person does not have yet', async () => {
    const existing = { ...row('old', '2026-12-09T00:00:00Z'), title: 'Delivery day', body: 'Your rental RN-1 starts today.' };
    const { service, repository } = setup([existing]);
    const reminders = [
      { type: 'reminder' as const, title: 'Delivery day', body: 'Your rental RN-1 starts today.', link: '/rentals/r1' },
      { type: 'reminder' as const, title: 'Return day', body: 'Please return rental RN-2 today.', link: '/rentals/r2' },
    ];
    expect(await service.createRemindersOnce('u1', reminders)).toBe(1);
    expect(repository.create).toHaveBeenCalledTimes(1);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Return day', type: 'reminder' }));
  });

  it('createRemindersOnce() creates nothing when the saved notifications cannot be read, or the user is someone else', async () => {
    const { service, repository } = setup();
    const reminder = { type: 'reminder' as const, title: 'Return day', body: 'Body', link: '/rentals/r1' };
    expect(await service.createRemindersOnce('other-user', [reminder])).toBe(0);
    repository.list.mockReturnValue(throwError(() => new Error('offline')));
    expect(await service.createRemindersOnce('u1', [reminder])).toBe(0);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('marks one notification as read', async () => {
    const { service, repository } = setup();
    await service.refresh();
    await service.markRead('a');
    expect(repository.update).toHaveBeenCalledTimes(1);
    expect(service.unread()).toBe(1);
  });

  it('marks all notifications as read, and skips the ones already read', async () => {
    const { service, repository } = setup([row('a', '2026-12-01T00:00:00Z', true), row('b', '2026-12-02T00:00:00Z'), row('c', '2026-12-03T00:00:00Z')]);
    await service.refresh();
    await service.markAllRead();
    expect(repository.update).toHaveBeenCalledTimes(2);
    expect(service.unread()).toBe(0);
  });

  it('deletes a notification', async () => {
    const { service, repository } = setup();
    await service.refresh();
    await service.remove('a');
    expect(repository.delete).toHaveBeenCalledWith('a');
    expect(service.items().map((item) => item.id)).toEqual(['b']);
  });

  it('checks again every 30 seconds and stops when told to', async () => {
    vi.useFakeTimers();
    const { service, repository } = setup();
    service.startPolling();
    service.startPolling(); // a second start must not add a second timer
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
    expect(repository.list).toHaveBeenCalledTimes(3);
    service.stopPolling();
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
    expect(repository.list).toHaveBeenCalledTimes(3);
    expect(service.items()).toEqual([]);
  });
});
