import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { EventNotificationsService } from './event-notifications.service';

describe('EventNotificationsService', () => {
  const notify = vi.fn();
  const profile = vi.fn();
  const event = { id: 'event', userId: 'owner', name: 'Conference', status: 'planning' as const, startDate: '2027-01-01', endDate: '2027-01-01' };
  beforeEach(() => {
    notify.mockReset().mockResolvedValue(true); profile.mockReturnValue({ id: 'organizer' });
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { profile } }, { provide: NotificationService, useValue: { notify } }] });
  });
  it('notifies the owner when someone else creates an event', async () => {
    await TestBed.inject(EventNotificationsService).created(event);
    expect(notify).toHaveBeenCalledExactlyOnceWith('owner', 'system', 'Event created', 'Your event "Conference" has been created.', '/events/event');
  });
  it.each([{ status: 'confirmed' as const }, { startDate: '2027-01-02' }, { endDate: '2027-01-03' }])('notifies once for a status or date change: %o', async changes => {
    await TestBed.inject(EventNotificationsService).changed(event, { ...event, ...changes });
    expect(notify).toHaveBeenCalledExactlyOnceWith('owner', 'system', 'Event updated', expect.stringContaining('Conference'), '/events/event');
  });
  it('combines date and cancellation changes in one notification and tolerates delivery failure', async () => {
    notify.mockResolvedValue(false);
    await expect(TestBed.inject(EventNotificationsService).changed(event, { ...event, status: 'cancelled', startDate: '2027-02-01' })).resolves.toBe(false);
    expect(notify).toHaveBeenCalledExactlyOnceWith('owner', 'system', 'Event cancelled', expect.stringContaining('cancelled'), '/events/event');
  });
  it('skips unchanged saves, owner actions, missing owners and absent actors', async () => {
    const service = TestBed.inject(EventNotificationsService);
    await service.changed(event, { ...event, name: 'Renamed' });
    profile.mockReturnValue({ id: 'owner' });
    await service.created(event); await service.changed(event, { ...event, status: 'cancelled' });
    await service.created({ ...event, userId: '' });
    profile.mockReturnValue(null); await service.created(event);
    expect(notify).not.toHaveBeenCalled();
  });
});
