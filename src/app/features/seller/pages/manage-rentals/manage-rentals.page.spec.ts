import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Rental } from '@data/models/rental.model';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { ManageRentalsPage } from './manage-rentals.page';

const transitions: [Rental['status'], Rental['status']][] = [['requested', 'approved'], ['requested', 'rejected'], ['approved', 'delivered'], ['active', 'returned']];

async function setup(status: Rental['status'], userId = 'customer-1') {
  const row: Rental = {
    id: 'row-1', rentalNo: 'REF-1', userId, status, statusHistory: [], companyId: 'company-1',
    createdAt: '2026-12-11T00:00:00Z', updatedAt: '2026-12-11T00:00:00Z',
    productId: 'product-1', product: { name: 'Chair', imageUrl: '' }, quantity: 1,
    startDate: '2027-01-01', endDate: '2027-01-02', days: 1, unitPriceDaily: 10,
    rentCost: 10, deliveryFee: 0, depositAmount: 0, totalDue: 10, currency: 'JOD',
    delivery: { address: { recipientName: '', phone: '', line1: '', city: '' } },
    return: { dueDate: '2027-01-02', earlyReturn: false },
  };
  const notify = vi.fn().mockResolvedValue(false);
  const update = vi.fn((_id: string, changes: Partial<Rental>) => of({ ...row, ...changes }));
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { whenReady: async () => {}, profile: () => ({ id: 'seller-1', companyId: 'company-1' }) } },
      { provide: NotificationService, useValue: { notify } },
      { provide: RentalsRepository, useValue: { list: () => of([row]), update } },
    ],
  });
  const page = TestBed.runInInjectionContext(() => new ManageRentalsPage());
  await page.load();
  return { page, row, update, notify };
}

describe('ManageRentalsPage search', () => {
  it('filters on typing and clears only the search, preserving the selected status', async () => {
    await setup('requested');
    const fixture = TestBed.createComponent(ManageRentalsPage);
    const page = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
    const search = fixture.nativeElement.querySelector('input[type=search]') as HTMLInputElement;
    search.value = '  CHAIR  ';
    search.dispatchEvent(new Event('input'));
    expect(page.filteredRentals()).toHaveLength(1);
    page.statusFilter.set('approved');
    expect(page.filteredRentals()).toHaveLength(0);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.clear-search').click();
    fixture.detectChanges();
    expect(search.value).toBe('');
    expect(page.statusFilter()).toBe('approved');
    expect(page.filteredRentals()).toHaveLength(0);
    page.statusFilter.set('all');
    expect(page.filteredRentals()).toHaveLength(1);
  });
});

describe('ManageRentalsPage notifications', () => {
  it.each(transitions)('notifies the customer after saving %s → %s', async (previous, next) => {
    const { page, row, notify } = await setup(previous);
    expect(notify).not.toHaveBeenCalled();
    await page.changeStatus(row, next);
    expect(notify).toHaveBeenCalledExactlyOnceWith('customer-1', 'rental', 'Rental update',
      `Your rental REF-1 is now ${next}.`, '/rentals/row-1');
    expect(page.rentals()[0].status).toBe(next);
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
    expect(page.rentals()[0].status).toBe(previous);
  });

  it('waits for a successful write and ignores a duplicate click during the write', async () => {
    const [previous, next] = transitions[0];
    const { page, row, update, notify } = await setup(previous);
    const pending = new Subject<Rental>();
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
