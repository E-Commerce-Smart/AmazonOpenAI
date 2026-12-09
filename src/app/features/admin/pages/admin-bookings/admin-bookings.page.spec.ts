import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import type { Booking } from '@data/models/booking.model';
import { AdminBookingsPage } from './admin-bookings.page';

describe('AdminBookingsPage', () => {
  const booking: Booking = { id: 'booking', createdAt: '', updatedAt: '', bookingNo: 'B1', kind: 'venue', refId: 'venue', refName: 'Hall', companyId: 'company', userId: 'customer', eventType: 'conference', date: '2027-01-01', guests: 10, notes: 'Original notes', price: { total: 100, currency: 'JOD' }, status: 'accepted', statusHistory: [] };
  const repository = { list: vi.fn(), get: vi.fn(), update: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    repository.list.mockReturnValue(of([booking]));
    repository.get.mockReturnValue(of(booking));
    repository.update.mockImplementation((_id, changes) => of({ ...booking, ...changes }));
    TestBed.configureTestingModule({ providers: [{ provide: BookingsRepository, useValue: repository }, { provide: AuthService, useValue: { profile: () => ({ id: 'admin' }) } }] });
  });
  it('requires reason and confirmation, preserving notes and history on cancellation', async () => {
    const fixture = TestBed.createComponent(AdminBookingsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.requestCancel(booking); page.confirmCancel();
    expect(page.askConfirmation()).toBe(false);
    page.reason.setValue('Supplier unavailable');
    await page.cancel();
    expect(repository.update).not.toHaveBeenCalled();
    page.confirmCancel(); await page.cancel();
    expect(repository.update).toHaveBeenCalledWith('booking', expect.objectContaining({ status: 'cancelled', notes: 'Original notes\nAdmin cancellation: Supplier unavailable', statusHistory: [expect.objectContaining({ status: 'cancelled', byUserId: 'admin' })] }));
  });
  it('refuses cancellation if the booking completed after opening the dialog', async () => {
    const fixture = TestBed.createComponent(AdminBookingsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.requestCancel(booking); page.reason.setValue('Cancel request'); page.confirmCancel();
    repository.get.mockReturnValue(of({ ...booking, status: 'completed' }));
    await page.cancel();
    expect(repository.update).not.toHaveBeenCalled();
    expect(page.actionError()).toContain('no longer');
  });
});
