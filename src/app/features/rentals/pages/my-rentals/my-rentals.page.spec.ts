// OWNER: Wadea (wadea) — tests of page #14 My Rentals.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { addDays } from '@core/rental-engine';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { todayAsText } from '../../services/rental-checkout.service';
import { MyRentalsPage } from './my-rentals.page';

const today = todayAsText();

function makeRental(changes: Record<string, unknown> = {}) {
  return {
    id: 'r1',
    rentalNo: 'RN-1',
    userId: 'u1',
    companyId: 'c1',
    productId: 'p1',
    product: { name: 'Gold chair', imageUrl: '' },
    quantity: 2,
    startDate: addDays(today, -1),
    endDate: addDays(today, 4), // 5 days, 1 used
    days: 5,
    unitPriceDaily: 10,
    totalDue: 100,
    currency: 'JOD',
    status: 'active',
    return: { dueDate: addDays(today, 4), earlyReturn: false },
    statusHistory: [],
    ...changes,
  };
}

async function createPage(options: { rentals?: unknown[]; listResult?: unknown; policy?: string } = {}) {
  const update = vi.fn().mockImplementation((id, changes) => of({ id, ...changes }));
  const notifyCompanyOwner = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: NotificationService, useValue: { notifyCompanyOwner } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: RentalsRepository, useValue: { list: () => options.listResult ?? of(options.rentals ?? []), update } },
      { provide: ProductsRepository, useValue: { get: () => of({ rentalTerms: { earlyReturnPolicy: options.policy ?? 'prorated' } }) } },
    ],
  });
  const fixture = TestBed.createComponent(MyRentalsPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, update, notifyCompanyOwner, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('MyRentalsPage', () => {
  it('lists the rentals with dates, total and status', async () => {
    const { text } = await createPage({ rentals: [makeRental()] });
    expect(text()).toContain('Gold chair');
    expect(text()).toContain('RN-1');
    expect(text()).toContain('100.00');
    expect(text()).toContain('active');
  });

  it('filters by active, upcoming and past', async () => {
    const upcoming = makeRental({ id: 'u', status: 'approved', startDate: addDays(today, 5), endDate: addDays(today, 8) });
    const past = makeRental({ id: 'p', status: 'completed', startDate: addDays(today, -20), endDate: addDays(today, -15) });
    const { page } = await createPage({ rentals: [makeRental(), upcoming, past] });
    expect(page.visibleRentals()).toHaveLength(3);
    page.chooseFilter('upcoming');
    expect(page.visibleRentals().map((rental) => rental.id)).toEqual(['u']);
    page.chooseFilter('past');
    expect(page.visibleRentals().map((rental) => rental.id)).toEqual(['p']);
    page.chooseFilter('active');
    expect(page.visibleRentals().map((rental) => rental.id)).toEqual(['r1']);
  });

  it('cancel asks first, then sets the status to cancelled', async () => {
    const { page, update } = await createPage({ rentals: [makeRental({ status: 'requested' })] });
    page.askCancel(page.rentals()[0]);
    expect(update).not.toHaveBeenCalled(); // nothing happens before the confirm
    await page.cancelRental();
    expect(update).toHaveBeenCalledWith('r1', expect.objectContaining({ status: 'cancelled' }));
    expect(page.rentals()[0].status).toBe('cancelled');
    expect(page.actionMessage()).toContain('cancelled');
  });

  it('tells the company owner when the customer cancels a rental request', async () => {
    const { page, notifyCompanyOwner } = await createPage({ rentals: [makeRental({ status: 'requested' })] });
    page.askCancel(page.rentals()[0]);
    await page.cancelRental();
    expect(notifyCompanyOwner).toHaveBeenCalledTimes(1);
    expect(notifyCompanyOwner).toHaveBeenCalledWith('c1', 'rental', 'Rental cancelled', expect.stringContaining('RN-1'), '/seller/rentals');
  });

  it('tells the company owner when the customer returns the equipment early', async () => {
    const { page, notifyCompanyOwner } = await createPage({ rentals: [makeRental()] });
    await page.askEarlyReturn(page.rentals()[0]);
    await page.returnEarly();
    expect(notifyCompanyOwner).toHaveBeenCalledWith('c1', 'rental', 'Equipment returned early', expect.stringContaining('RN-1'), '/seller/rentals');
  });

  it('sends no notification when the change could not be saved', async () => {
    const { page, update, notifyCompanyOwner } = await createPage({ rentals: [makeRental({ status: 'requested' })] });
    update.mockReturnValue(throwError(() => new Error('offline')));
    page.askCancel(page.rentals()[0]);
    await page.cancelRental();
    expect(notifyCompanyOwner).not.toHaveBeenCalled();
  });

  it('cancelling the question changes nothing', async () => {
    const { page, update } = await createPage({ rentals: [makeRental({ status: 'requested' })] });
    page.askCancel(page.rentals()[0]);
    page.cancelTarget.set(null);
    await page.cancelRental();
    expect(update).not.toHaveBeenCalled();
  });

  it('early return shows the refund of the policy first (prorated: 4 unused days x 10 x 2 = 80)', async () => {
    const { page, update } = await createPage({ rentals: [makeRental()] });
    await page.askEarlyReturn(page.rentals()[0]);
    expect(page.returnRequest()?.refund).toBe(80);
    expect(page.returnMessage()).toContain('80.000 JOD');
    expect(update).not.toHaveBeenCalled();

    await page.returnEarly();
    expect(update).toHaveBeenCalledWith('r1', expect.objectContaining({ status: 'returned', return: expect.objectContaining({ earlyReturn: true, refundAmount: 80, returnedAt: today }) }));
    expect(page.rentals()[0].status).toBe('returned');
  });

  it('a "no-refund" policy shows 0', async () => {
    const { page } = await createPage({ rentals: [makeRental()], policy: 'no-refund' });
    await page.askEarlyReturn(page.rentals()[0]);
    expect(page.returnRequest()?.refund).toBe(0);
  });

  it('shows an error and keeps the old status when saving fails', async () => {
    const { page, update } = await createPage({ rentals: [makeRental({ status: 'requested' })] });
    update.mockReturnValue(throwError(() => new Error('offline')));
    page.askCancel(page.rentals()[0]);
    await page.cancelRental();
    expect(page.actionError()).toContain('could not save');
    expect(page.rentals()[0].status).toBe('requested');
  });

  it('shows the empty state when there are no rentals', async () => {
    const { text } = await createPage({ rentals: [] });
    expect(text()).toContain('No rentals here');
  });

  it('shows the error state when loading fails', async () => {
    const { page, text } = await createPage({ listResult: throwError(() => new Error('offline')) });
    expect(page.loadError()).toContain('could not load');
    expect(text()).toContain('could not load');
  });
});
