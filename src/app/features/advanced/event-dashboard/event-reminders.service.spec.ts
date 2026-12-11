import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { AppNotification } from '@data/models/app-notification.model';
import { EventRemindersService, upcomingEventReminders } from './event-reminders.service';

describe('EventRemindersService', () => {
  const event = { id: 'event', userId: 'owner', name: 'Conference', startDate: '2026-12-14T10:00:00Z', status: 'planning' as const };
  const refresh = vi.fn(); const notify = vi.fn(); const profile = vi.fn();
  let saved: AppNotification[];
  beforeEach(() => {
    saved = []; refresh.mockReset().mockResolvedValue(undefined); profile.mockReturnValue({ id: 'owner' });
    notify.mockReset().mockImplementation(async (userId, type, title, body, link) => {
      saved.push({ id: 'notice', userId, type, title, body, link, createdAt: '', updatedAt: '', read: false }); return true;
    });
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { profile } }, { provide: NotificationService, useValue: { notify, refresh, items: () => saved } }] });
  });
  it('includes today and the three-day boundary, excluding past, distant, invalid and finished events', () => {
    const events = [event, { ...event, id: 'today', startDate: '2026-12-11' }, { ...event, startDate: '2026-12-10' }, { ...event, startDate: '2026-12-15' }, { ...event, startDate: 'invalid' }, { ...event, status: 'cancelled' as const }, { ...event, status: 'completed' as const }, { ...event, userId: 'other' }];
    expect(upcomingEventReminders(events, 'owner', '2026-12-11').map(item => item.link)).toEqual(['/events/event', '/events/today']);
  });
  it('uses the right recipient and route, and checks stored reminders before sending on each visit', async () => {
    const service = TestBed.inject(EventRemindersService);
    await service.check([event, event], '2026-12-11');
    await service.check([event], '2026-12-12');
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(notify).toHaveBeenCalledExactlyOnceWith('owner', 'reminder', 'Event starts soon', 'Your event "Conference" starts on 2026-12-14.', '/events/event');
  });
  it('keeps distinct events with matching names and dates separate', async () => {
    await TestBed.inject(EventRemindersService).check([event, { ...event, id: 'second' }], '2026-12-11');
    expect(notify).toHaveBeenCalledTimes(2);
  });
  it('does not send when saved reminders cannot be checked, and retries after failed delivery', async () => {
    const service = TestBed.inject(EventRemindersService);
    refresh.mockRejectedValueOnce(new Error('offline'));
    await service.check([event], '2026-12-11'); expect(notify).not.toHaveBeenCalled();
    notify.mockResolvedValueOnce(false);
    await expect(service.check([event], '2026-12-11')).resolves.toBeUndefined();
    await service.check([event], '2026-12-11'); expect(notify).toHaveBeenCalledTimes(2);
  });
  it('coalesces overlapping checks and ignores signed-out users', async () => {
    let finish!: () => void;
    refresh.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
    const service = TestBed.inject(EventRemindersService);
    const first = service.check([event], '2026-12-11');
    await service.check([event], '2026-12-11');
    finish(); await first; expect(notify).toHaveBeenCalledTimes(1);
    profile.mockReturnValue(null); await service.check([event], '2026-12-11');
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
