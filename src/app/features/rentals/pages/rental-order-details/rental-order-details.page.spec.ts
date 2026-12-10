// OWNER: Wadea (wadea) — tests of page #15 Rental Order Details.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { StripeService } from '@core/stripe';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { ContractsRepository } from '@data/repositories/contracts.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { RentalOrderDetailsPage } from './rental-order-details.page';

function makeRental(changes: Record<string, unknown> = {}) {
  return {
    id: 'r1',
    rentalNo: 'RN-ABC-1',
    userId: 'u1',
    companyId: 'c1',
    product: { name: 'Gold chair', imageUrl: '' },
    quantity: 2,
    startDate: '2026-12-20',
    endDate: '2026-12-23',
    days: 3,
    unitPriceDaily: 10,
    rentCost: 60,
    deliveryFee: 5,
    depositAmount: 20,
    totalDue: 85,
    currency: 'JOD',
    status: 'requested',
    paymentId: 'pay1',
    delivery: { address: { recipientName: 'Sami', phone: '0791234567', line1: 'Street 1', city: 'Amman' } },
    return: { dueDate: '2026-12-23', earlyReturn: false },
    statusHistory: [
      { status: 'requested', at: '2026-12-08T10:00:00.000Z', byUserId: 'u1' },
      { status: 'approved', at: '2026-12-09T10:00:00.000Z', byUserId: 'seller' },
    ],
    ...changes,
  };
}

const payment = { id: 'pay1', amount: 20, currency: 'JOD', status: 'paid', reference: 'MOCK-RN-ABC-1' };

async function createPage(options: { rental?: unknown; rentalResult?: unknown; userId?: string; contracts?: unknown; paymentResult?: unknown } = {}) {
  const update = vi.fn().mockImplementation((id, changes) => of({ id, ...changes }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'r1' } } } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: options.userId ?? 'u1' }) } },
      { provide: RentalsRepository, useValue: { get: () => options.rentalResult ?? of(options.rental ?? makeRental()), update } },
      { provide: StripeService, useValue: { isEnabled: () => false, startCheckout: vi.fn() } },
      { provide: CompaniesRepository, useValue: { get: () => of({ name: 'Party Rentals Co' }) } },
      { provide: PaymentsRepository, useValue: { get: () => options.paymentResult ?? of(payment) } },
      { provide: ContractsRepository, useValue: { list: () => options.contracts ?? of([]) } },
    ],
  });
  const fixture = TestBed.createComponent(RentalOrderDetailsPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, update, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('RentalOrderDetailsPage', () => {
  it('shows seller, period, cost breakdown, payment, delivery and return info', async () => {
    const { text } = await createPage();
    expect(text()).toContain('Gold chair');
    expect(text()).toContain('Party Rentals Co');
    expect(text()).toContain('2026-12-20');
    expect(text()).toContain('60.00');
    expect(text()).toContain('85.00');
    expect(text()).toContain('MOCK-RN-ABC-1');
    expect(text()).toContain('Street 1, Amman');
    expect(text()).toContain('Due on 2026-12-23');
  });

  it('the timeline shows every status change', async () => {
    const { page, text } = await createPage();
    expect(page.timeline()).toHaveLength(2);
    expect(text()).toContain('approved');
  });

  it('the contract block says "No contract yet" when there is none', async () => {
    const { text } = await createPage();
    expect(text()).toContain('No contract yet');
  });

  it('shows the contract status and a link to sign it while it waits for a signature', async () => {
    const contract = { status: 'awaiting-signature', deposit: { status: 'held' } };
    const { text } = await createPage({ contracts: of([contract]) });
    expect(text()).toContain('awaiting-signature');
    expect(text()).toContain('Sign the contract');
  });

  it('says so when no payment is recorded', async () => {
    const { text } = await createPage({ rental: makeRental({ paymentId: undefined }) });
    expect(text()).toContain('No payment is recorded');
  });

  it('still shows the rental when the seller, payment or contract cannot be loaded', async () => {
    const { text } = await createPage({ paymentResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('RN-ABC-1');
    expect(text()).toContain('could not be loaded');
  });

  it('cancels a requested rental after the confirm step', async () => {
    const { page, update } = await createPage();
    page.isAskingCancel.set(true);
    expect(update).not.toHaveBeenCalled();
    await page.cancelRental();
    expect(update).toHaveBeenCalledWith('r1', expect.objectContaining({ status: 'cancelled' }));
    expect(page.rental()?.status).toBe('cancelled');
    expect(page.timeline().at(-1)?.status).toBe('cancelled');
  });

  it('has no cancel button once the seller has approved', async () => {
    const { text } = await createPage({ rental: makeRental({ status: 'approved' }) });
    expect(text()).not.toContain('Cancel request');
  });

  it('shows an error and keeps the status when the cancel cannot be saved', async () => {
    const { page, update } = await createPage();
    update.mockReturnValue(throwError(() => new Error('offline')));
    await page.cancelRental();
    expect(page.actionError()).toContain('could not cancel');
    expect(page.rental()?.status).toBe('requested');
  });

  it("shows not-found for another user's rental", async () => {
    const { text } = await createPage({ userId: 'someone-else' });
    expect(text()).toContain('Rental not found');
    expect(text()).not.toContain('RN-ABC-1');
  });

  it('shows the error state when loading fails', async () => {
    const { page, text } = await createPage({ rentalResult: throwError(() => new Error('offline')) });
    expect(page.loadError()).toContain('could not load');
    expect(text()).toContain('could not load');
  });
});
