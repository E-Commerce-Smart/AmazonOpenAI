import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Booking } from '@data/models/booking.model';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { ManageBookingsPage } from './manage-bookings.page';

const transitions: [Booking['status'], Booking['status']][] = [['pending', 'accepted'], ['pending', 'rejected'], ['accepted', 'completed']];

async function setup(status: Booking['status'], userId = 'customer-1') {
  const row: Booking = {
    id: 'row-1', bookingNo: 'REF-1', userId, status, statusHistory: [], companyId: 'company-1',
    createdAt: '2026-12-11T00:00:00Z', updatedAt: '2026-12-11T00:00:00Z',
    kind: 'service', refId: 'service-1', refName: 'Photo service', eventType: 'Event',
    date: '2027-01-01', guests: 10, notes: '', price: { total: 20, currency: 'JOD' },
  };
  const notify = vi.fn().mockResolvedValue(false);
  const update = vi.fn((_id: string, changes: Partial<Booking>) => of({ ...row, ...changes }));
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { whenReady: async () => {}, profile: () => ({ id: 'seller-1', companyId: 'company-1' }) } },
      { provide: NotificationService, useValue: { notify } },
      { provide: BookingsRepository, useValue: { list: () => of([row]), update } },
      ...[CateringRepository, ServicesRepository, VenuesRepository].map((provide) => ({ provide, useValue: {} })),
    ],
  });
  const page = TestBed.runInInjectionContext(() => new ManageBookingsPage());
  await page.load();
  return { page, row, update, notify };
}

describe('ManageBookingsPage search', () => {
  it('combines live search with status and type and clears only the search', async () => {
    await setup('accepted');
    const fixture = TestBed.createComponent(ManageBookingsPage);
    const page = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
    const search = fixture.nativeElement.querySelector('input[type=search]') as HTMLInputElement;
    search.value = 'photo';
    search.dispatchEvent(new Event('input'));
    expect(page.filteredBookings()).toHaveLength(1);
    page.kindFilter.set('venue');
    expect(page.filteredBookings()).toHaveLength(0);
    page.kindFilter.set('service');
    page.statusFilter.set('accepted');
    search.value = 'missing';
    search.dispatchEvent(new Event('input'));
    expect(page.filteredBookings()).toHaveLength(0);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.clear-search').click();
    expect(page.filteredBookings()).toHaveLength(1);
    expect(page.kindFilter()).toBe('service');
    expect(page.statusFilter()).toBe('accepted');
  });
});

describe('ManageBookingsPage notifications', () => {
  it.each(transitions)('notifies the customer after saving %s → %s', async (previous, next) => {
    const { page, row, notify } = await setup(previous);
    expect(notify).not.toHaveBeenCalled();
    await page.changeStatus(row, next);
    expect(notify).toHaveBeenCalledExactlyOnceWith('customer-1', 'booking', 'Booking update',
      `Your booking REF-1 is now ${next}.`, '/bookings');
    expect(page.bookings()[0].status).toBe(next);
    expect(page.actionError()).toBeNull();
    await page.changeStatus(row, next);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('skips unchanged status and does not notify the seller about their own action', async () => {
    const [previous, next] = transitions[0];
    const { page, row, update, notify } = await setup(previous, 'seller-1');
    await page.changeStatus(row, previous);
    expect(update).not.toHaveBeenCalled();
    await page.changeStatus(row, next);
    expect(update).toHaveBeenCalledTimes(1);
    expect(notify).not.toHaveBeenCalled();
  });

  it('does not notify when the status save fails', async () => {
    const [previous, next] = transitions[0];
    const { page, row, update, notify } = await setup(previous);
    update.mockReturnValueOnce(throwError(() => new Error('Write failed')));
    await page.changeStatus(row, next);
    expect(notify).not.toHaveBeenCalled();
    expect(page.bookings()[0].status).toBe(previous);
  });

  it('waits for a successful write and ignores a duplicate click during the write', async () => {
    const [previous, next] = transitions[0];
    const { page, row, update, notify } = await setup(previous);
    const pending = new Subject<Booking>();
    update.mockReturnValueOnce(pending);
    const save = page.changeStatus(row, next);
    await page.changeStatus(row, next);
    expect(update).toHaveBeenCalledTimes(1);
    expect(notify).not.toHaveBeenCalled();
    pending.next({ ...row, status: next });
    pending.complete();
    await save;
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
