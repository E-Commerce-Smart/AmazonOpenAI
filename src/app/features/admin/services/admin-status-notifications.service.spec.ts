import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { AdminStatusNotificationsService } from './admin-status-notifications.service';

describe('AdminStatusNotificationsService', () => {
  const notify = vi.fn();
  const profile = vi.fn();
  beforeEach(() => {
    notify.mockReset().mockResolvedValue(true);
    profile.mockReturnValue({ id: 'admin' });
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { profile } }, { provide: NotificationService, useValue: { notify } }] });
  });
  function send(kind: 'order' | 'rental' | 'booking', changed = true, userId = 'customer') {
    const service = TestBed.inject(AdminStatusNotificationsService);
    const after = { id: 'record', userId, status: 'cancelled' as const };
    if (kind === 'order') return service.orderChanged({ status: changed ? 'pending' : 'cancelled' }, { ...after, orderNo: 'N1' });
    if (kind === 'rental') return service.rentalChanged({ status: changed ? 'approved' : 'cancelled' }, { ...after, rentalNo: 'N1' });
    return service.bookingChanged({ status: changed ? 'accepted' : 'cancelled' }, { ...after, bookingNo: 'N1' });
  }
  it.each(['order', 'rental', 'booking'] as const)('notifies the customer once about a %s change, with the right link', async kind => {
    await send(kind);
    const link = kind === 'order' ? '/shop/orders/record' : kind === 'rental' ? '/rentals/record' : '/bookings';
    expect(notify).toHaveBeenCalledExactlyOnceWith('customer', kind, kind[0].toUpperCase() + kind.slice(1) + ' update', 'Your ' + kind + ' N1 is now cancelled.', link);
  });
  it.each(['order', 'rental', 'booking'] as const)('skips unchanged statuses, self notifications and missing actors for %s', async kind => {
    await send(kind, false); await send(kind, true, 'admin'); await send(kind, true, '');
    profile.mockReturnValue(null); await send(kind);
    expect(notify).not.toHaveBeenCalled();
  });
  it('returns normally when notification delivery fails', async () => {
    notify.mockResolvedValue(false);
    await expect(send('order')).resolves.toBe(false);
  });
});
