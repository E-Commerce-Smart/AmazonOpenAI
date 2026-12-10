// OWNER: Wadea (wadea) — tests of page #13 Rental Confirmation.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { StripeService } from '@core/stripe';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { RentalConfirmationPage } from './rental-confirmation.page';

const rental = {
  id: 'r1',
  rentalNo: 'RN-ABC-1',
  userId: 'u1',
  companyId: 'c1',
  product: { name: 'Gold chair', imageUrl: '' },
  quantity: 2,
  startDate: '2026-12-20',
  endDate: '2026-12-23',
  days: 3,
  rentCost: 60,
  deliveryFee: 5,
  depositAmount: 20,
  totalDue: 85,
  currency: 'JOD',
  status: 'requested',
  delivery: { address: { recipientName: 'Sami', phone: '0791234567', line1: 'Street 1', city: 'Amman' } },
  return: { dueDate: '2026-12-23', earlyReturn: false },
};

async function createPage(options: { rentalResult?: unknown; userId?: string; companyResult?: unknown } = {}) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'r1' } } } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: options.userId ?? 'u1' }) } },
      { provide: RentalsRepository, useValue: { get: () => options.rentalResult ?? of(rental) } },
      { provide: StripeService, useValue: { isEnabled: () => false, startCheckout: vi.fn() } },
      { provide: CompaniesRepository, useValue: { get: () => options.companyResult ?? of({ name: 'Party Rentals Co' }) } },
    ],
  });
  const fixture = TestBed.createComponent(RentalConfirmationPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { page: fixture.componentInstance, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('RentalConfirmationPage', () => {
  it('shows the number, period, cost, status and seller to the owner', async () => {
    const { text } = await createPage();
    expect(text()).toContain('RN-ABC-1');
    expect(text()).toContain('2026-12-20 to 2026-12-23');
    expect(text()).toContain('85.00');
    expect(text()).toContain('requested');
    expect(text()).toContain('Party Rentals Co');
    expect(text()).toContain('My rentals');
    expect(text()).toContain('Continue shopping');
  });

  it("shows not-found for another user's rental", async () => {
    const { page, text } = await createPage({ userId: 'someone-else' });
    expect(page.rental()).toBeNull();
    expect(text()).toContain('Rental not found');
    expect(text()).not.toContain('RN-ABC-1');
  });

  it('shows not-found when the rental does not exist', async () => {
    const { text } = await createPage({ rentalResult: of(null) });
    expect(text()).toContain('Rental not found');
  });

  it('still works when the seller name cannot be loaded', async () => {
    const { text } = await createPage({ companyResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('RN-ABC-1');
    expect(text()).not.toContain('Seller');
  });

  it('shows the error state when loading fails', async () => {
    const { page, text } = await createPage({ rentalResult: throwError(() => new Error('offline')) });
    expect(page.loadError()).toContain('could not load');
    expect(text()).toContain('could not load');
  });
});
