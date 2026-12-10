// OWNER: Wadea (wadea) — tests of page #12 Rental Checkout.
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { EmailService } from '@core/email/email.service';
import { StripeService } from '@core/stripe';
import { addDays } from '@core/rental-engine';
import { AddressesRepository } from '@data/repositories/addresses.repository';
import { buildRentalLine } from '../../services/rental-cart.service';
import { RentalCheckoutService, RentalUnavailableError, todayAsText } from '../../services/rental-checkout.service';
import { RentalCheckoutPage } from './rental-checkout.page';

const today = todayAsText();
const rentLine = buildRentalLine(
  { id: 'p1', companyId: 'c1', name: 'Gold chair', images: [], rentPriceDaily: 10 },
  { startDate: addDays(today, 10), endDate: addDays(today, 13), quantity: 2 },
);
const quote = { days: 3, rentCost: 60, deliveryFee: 5, depositAmount: 20, totalDue: 85 };
const goodLine = { line: rentLine, product: null, check: { canRent: true, problems: [], availableUnits: 5, quote } };
const badLine = { line: rentLine, product: null, check: { canRent: false, problems: ['This item is not available on these dates.'], availableUnits: 0, quote: null } };
const cart = { id: 'cart1', userId: 'u1', items: [rentLine] };
const savedAddress = { id: 'a1', userId: 'u1', label: 'Home', recipientName: 'Sami', phone: '0791234567', line1: 'Street 1', city: 'Amman', isDefault: true };

async function createPage(options: { lines?: unknown[]; addresses?: unknown[]; loadFails?: boolean; stripeEnabled?: boolean; stripeResult?: { ok: boolean; error?: string } } = {}) {
  const startCheckout = vi.fn().mockResolvedValue(options.stripeResult ?? { ok: true });
  const checkoutService = {
    loadCart: vi.fn().mockImplementation(() => (options.loadFails ? Promise.reject(new Error('offline')) : Promise.resolve(cart))),
    checkLines: vi.fn().mockResolvedValue(options.lines ?? [goodLine]),
    confirm: vi.fn().mockResolvedValue([{ id: 'r1', rentalNo: 'RN-1', depositAmount: 20, status: 'requested' }]),
  };
  const send = vi.fn().mockResolvedValue({ ok: true });
  const createAddress = vi.fn().mockReturnValue(of({}));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1', email: 'a@b.com', displayName: 'Sami', phone: '0791234567' }) } },
      { provide: EmailService, useValue: { send } },
      { provide: AddressesRepository, useValue: { list: () => of(options.addresses ?? []), create: createAddress } },
      { provide: RentalCheckoutService, useValue: checkoutService },
      { provide: StripeService, useValue: { isEnabled: () => options.stripeEnabled ?? false, startCheckout } },
    ],
  });
  const fixture = TestBed.createComponent(RentalCheckoutPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const fillAddress = () => fixture.componentInstance.form.patchValue({ recipientName: 'Sami', phone: '0791234567', line1: 'Street 1', city: 'Amman' });
  return { fixture, page: fixture.componentInstance, checkoutService, startCheckout, send, createAddress, navigate, fillAddress, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('RentalCheckoutPage', () => {
  it('shows the rent line, the totals and prefills the name and phone from the profile', async () => {
    const { page, text } = await createPage();
    expect(text()).toContain('Gold chair');
    expect(page.totalDue()).toBe(85);
    expect(page.depositTotal()).toBe(20);
    expect(page.form.controls.recipientName.value).toBe('Sami');
  });

  it('uses the default saved address', async () => {
    const { page } = await createPage({ addresses: [savedAddress] });
    expect(page.form.controls.addressId.value).toBe('a1');
    expect(page.form.controls.line1.value).toBe('Street 1');
  });

  it('blocks the confirm when the terms are not accepted (and when the address is empty)', async () => {
    const { page, fillAddress, checkoutService } = await createPage();
    await page.confirm();
    expect(checkoutService.confirm).not.toHaveBeenCalled();
    expect(page.form.controls.acceptTerms.invalid).toBe(true);
    fillAddress();
    await page.confirm();
    expect(checkoutService.confirm).not.toHaveBeenCalled();
  });

  it('rejects a phone number that is not a phone number', async () => {
    const { page } = await createPage();
    page.form.controls.phone.setValue('abc');
    expect(page.form.controls.phone.invalid).toBe(true);
  });

  it('creates the rental, saves a new address, sends the email and opens the confirmation page', async () => {
    const { page, fillAddress, checkoutService, createAddress, send, navigate } = await createPage();
    fillAddress();
    page.form.controls.acceptTerms.setValue(true);
    await page.confirm();

    expect(checkoutService.confirm).toHaveBeenCalledWith({
      cart,
      userId: 'u1',
      address: { recipientName: 'Sami', phone: '0791234567', line1: 'Street 1', city: 'Amman' },
      payDepositOnStripe: false,
    });
    expect(createAddress).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'a@b.com', template: 'rental-update' }));
    expect(navigate).toHaveBeenCalledWith('/rentals/confirmation/r1');
  });

  describe('deposit through Stripe', () => {
    async function confirmWith(options: Parameters<typeof createPage>[0]) {
      const result = await createPage(options);
      result.fillAddress();
      result.page.form.controls.acceptTerms.setValue(true);
      await result.page.confirm();
      return result;
    }

    it('creates the rental without a demo payment and sends the customer to Stripe', async () => {
      const { checkoutService, startCheckout, navigate } = await confirmWith({ stripeEnabled: true });
      expect(checkoutService.confirm).toHaveBeenCalledWith(expect.objectContaining({ payDepositOnStripe: true }));
      expect(startCheckout).toHaveBeenCalledWith({
        targets: [{ type: 'rental', id: 'r1' }],
        successPath: '/rentals/confirmation/r1',
        cancelPath: '/rentals/confirmation/r1',
      });
      expect(navigate).not.toHaveBeenCalled();
    });

    it('opens the confirmation page when Stripe could not start, so the customer can pay from there', async () => {
      const { startCheckout, navigate } = await confirmWith({ stripeEnabled: true, stripeResult: { ok: false, error: 'offline' } });
      expect(startCheckout).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith('/rentals/confirmation/r1');
    });

    it('does not use Stripe when Stripe is not set up', async () => {
      const { startCheckout, navigate } = await confirmWith({ stripeEnabled: false });
      expect(startCheckout).not.toHaveBeenCalled();
      expect(navigate).toHaveBeenCalledWith('/rentals/confirmation/r1');
    });
  });

  it('does not save the address again when a saved address is used', async () => {
    const { page, createAddress } = await createPage({ addresses: [savedAddress] });
    page.form.controls.acceptTerms.setValue(true);
    await page.confirm();
    expect(createAddress).not.toHaveBeenCalled();
  });

  it('the page still works when the email fails', async () => {
    const { page, fillAddress, send, navigate } = await createPage();
    send.mockRejectedValue(new Error('smtp down'));
    fillAddress();
    page.form.controls.acceptTerms.setValue(true);
    await page.confirm();
    expect(navigate).toHaveBeenCalled();
  });

  it('shows the refusal and stays on the page when the dates are not free any more', async () => {
    const { page, fillAddress, checkoutService, navigate, text, fixture } = await createPage();
    checkoutService.confirm.mockRejectedValue(new RentalUnavailableError('Gold chair: This item is not available on these dates.'));
    checkoutService.checkLines.mockResolvedValue([badLine]);
    fillAddress();
    page.form.controls.acceptTerms.setValue(true);
    await page.confirm();
    fixture.detectChanges();

    expect(page.confirmError()).toContain('not available on these dates');
    expect(page.canConfirm()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
    expect(text()).toContain('not available on these dates');
  });

  it('shows a general error when saving fails for another reason', async () => {
    const { page, fillAddress, checkoutService } = await createPage();
    checkoutService.confirm.mockRejectedValue(new Error('offline'));
    fillAddress();
    page.form.controls.acceptTerms.setValue(true);
    await page.confirm();
    expect(page.confirmError()).toContain('could not send');
    expect(page.isSaving()).toBe(false);
  });

  it('the button is off when a line is not available', async () => {
    const { page } = await createPage({ lines: [badLine] });
    expect(page.canConfirm()).toBe(false);
  });

  it('shows the empty state when there are no rent lines', async () => {
    const { text } = await createPage({ lines: [] });
    expect(text()).toContain('No rentals to check out');
  });

  it('shows the error state when the cart cannot be loaded', async () => {
    const { page, text } = await createPage({ loadFails: true });
    expect(page.loadError()).toContain('could not load');
    expect(text()).toContain('could not load');
  });
});
