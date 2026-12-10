// OWNER: Wadea (wadea) — tests of the "Pay the deposit by card" box.
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { StripeService } from '@core/stripe';
import type { Rental } from '@data/models/rental.model';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { RentalDepositComponent } from './rental-deposit.component';

const unpaid = { id: 'r1', status: 'requested', depositAmount: 20, currency: 'JOD' } as Rental;
const paid = { ...unpaid, paymentId: 'pay1' } as Rental;

@Component({
  imports: [RentalDepositComponent],
  template: `<app-rental-deposit [rental]="rental()" (rentalChange)="changes.push($event); rental.set($event)" />`,
})
class HostComponent {
  readonly rental = signal<Rental>(unpaid);
  readonly changes: Rental[] = [];
}

async function createBox(options: { rental?: Rental; stripeEnabled?: boolean; startResult?: { ok: boolean; error?: string }; get?: () => unknown; search?: string } = {}) {
  const startCheckout = vi.fn().mockResolvedValue(options.startResult ?? { ok: true });
  const get = vi.fn().mockImplementation(options.get ?? (() => of(paid)));
  vi.spyOn(window, 'location', 'get').mockReturnValue({ search: options.search ?? '' } as Location);
  TestBed.configureTestingModule({
    providers: [
      { provide: StripeService, useValue: { isEnabled: () => options.stripeEnabled ?? true, startCheckout } },
      { provide: RentalsRepository, useValue: { get } },
    ],
  });
  const fixture = TestBed.createComponent(HostComponent);
  if (options.rental) fixture.componentInstance.rental.set(options.rental);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  return { fixture, host: fixture.componentInstance, startCheckout, get, element, text: () => element.textContent ?? '' };
}

describe('RentalDepositComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('offers to pay an unpaid deposit when Stripe is set up', async () => {
    const { text, element } = await createBox();
    expect(text()).toContain('The deposit of 20.00 JOD is not paid yet');
    expect(element.querySelector('button')?.textContent).toContain('Pay the deposit by card');
  });

  it('shows nothing when Stripe is not set up, when it is paid, or when no deposit is due', async () => {
    expect((await createBox({ stripeEnabled: false })).element.querySelector('button')).toBeNull();
    TestBed.resetTestingModule();
    expect((await createBox({ rental: paid })).element.querySelector('button')).toBeNull();
    TestBed.resetTestingModule();
    expect((await createBox({ rental: { ...unpaid, depositAmount: 0 } })).element.querySelector('button')).toBeNull();
  });

  it('sends the customer to Stripe for this rental and comes back to the confirmation page', async () => {
    const { element, startCheckout } = await createBox();
    (element.querySelector('button') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(startCheckout).toHaveBeenCalledWith({
      targets: [{ type: 'rental', id: 'r1' }],
      successPath: '/rentals/confirmation/r1',
      cancelPath: '/rentals/confirmation/r1',
    });
  });

  it('shows the answer of the server when Stripe could not start, and lets the customer try again', async () => {
    const { fixture, element, text } = await createBox({ startResult: { ok: false, error: 'Card payment is not available right now.' } });
    (element.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('Card payment is not available right now.');
    expect(element.querySelector('button')?.disabled).toBe(false);
  });

  describe('after the customer is back from Stripe', () => {
    it('asks again until the webhook has saved the payment, then stops', async () => {
      vi.useFakeTimers();
      const { fixture, host, get, text } = await createBox({ search: '?session_id=cs_test_1' });
      expect(text()).toContain('waiting for the payment confirmation');
      await vi.advanceTimersByTimeAsync(2000);
      fixture.detectChanges();
      expect(get).toHaveBeenCalledTimes(1);
      expect(host.changes).toEqual([paid]);
      expect(text()).not.toContain('waiting for the payment confirmation');
      await vi.advanceTimersByTimeAsync(10000);
      expect(get).toHaveBeenCalledTimes(1);
    });

    it('says it takes longer than usual after 10 tries', async () => {
      vi.useFakeTimers();
      const { fixture, get, text } = await createBox({ search: '?session_id=cs_test_1', get: () => of(unpaid) });
      await vi.advanceTimersByTimeAsync(2000 * 11);
      fixture.detectChanges();
      expect(get).toHaveBeenCalledTimes(10);
      expect(text()).toContain('taking longer than usual');
    });

    it('keeps trying when one read fails', async () => {
      vi.useFakeTimers();
      let calls = 0;
      const { host, get } = await createBox({ search: '?session_id=cs_test_1', get: () => (++calls === 1 ? throwError(() => new Error('offline')) : of(paid)) });
      await vi.advanceTimersByTimeAsync(2000 * 2);
      expect(get).toHaveBeenCalledTimes(2);
      expect(host.changes).toEqual([paid]);
    });

    it('does not wait when the page was not opened from Stripe', async () => {
      const { get, text } = await createBox({ search: '' });
      expect(get).not.toHaveBeenCalled();
      expect(text()).not.toContain('waiting');
    });
  });
});
