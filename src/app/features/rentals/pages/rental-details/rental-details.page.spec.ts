// OWNER: Wadea (wadea) — tests of page #11 Rental Details.
import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { addDays } from '@core/rental-engine';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { RentalCartService } from '../../services/rental-cart.service';
import { RentalDetailsPage } from './rental-details.page';

const today = new Date().toISOString().slice(0, 10);
const start = addDays(today, 10);
const end = addDays(today, 13); // 3 billed days

const product = {
  id: 'p1',
  companyId: 'c1',
  name: 'Gold chair',
  description: 'A chair',
  images: [],
  currency: 'JOD',
  offerType: 'rent',
  status: 'published',
  quantity: { total: 10, sold: 0 },
  rentPriceDaily: 10,
  rentalTerms: { minDays: 1, maxDays: 14, depositAmount: 20, deliveryFee: 5, lateFeePerDay: 4, earlyReturnPolicy: 'prorated', cancellationPolicy: 'Free until approved' },
  availability: { from: today, to: addDays(today, 200), blockedDates: [] },
};

async function createPage(options: { productResult?: unknown; rentals?: unknown[]; query?: Record<string, string> } = {}) {
  const query = options.query ?? {};
  const addToCart = vi.fn().mockResolvedValue({});
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'p1' }, queryParamMap: { get: (name: string) => query[name] ?? null } } } },
      { provide: AuthService, useValue: { profile: () => ({ id: 'u1' }) } },
      { provide: ProductsRepository, useValue: { get: () => options.productResult ?? of(product) } },
      { provide: RentalsRepository, useValue: { list: () => of(options.rentals ?? []) } },
      { provide: RentalCartService, useValue: { addToCart } },
    ],
  });
  const fixture = TestBed.createComponent(RentalDetailsPage);
  await fixture.whenStable();
  fixture.detectChanges();
  const page = fixture.componentInstance;
  const fill = async (startDate: string, endDate: string, quantity: number) => {
    page.form.setValue({ startDate, endDate, quantity });
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { fixture, page, fill, addToCart, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('RentalDetailsPage', () => {
  it('starts with the dates and quantity of the link (AI Availability Assistant)', async () => {
    const { page, text } = await createPage({ query: { start, end, quantity: '3' } });
    expect(page.form.getRawValue()).toEqual({ startDate: start, endDate: end, quantity: 3 });
    expect(page.check().canRent).toBe(true);
    expect(text()).toContain('Total');
  });

  it('starts with the dates the customer already chose on the product page (startDate, endDate)', async () => {
    const { page } = await createPage({ query: { startDate: start, endDate: end, quantity: '6' } });
    expect(page.form.getRawValue()).toEqual({ startDate: start, endDate: end, quantity: 6 });
  });

  it('shows the dates from the product page once, without asking for them again', async () => {
    const { fixture, page, text } = await createPage({ query: { startDate: start, endDate: end } });
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('input[type="date"]').length).toBe(0);
    expect(text()).toContain('Change dates');

    element.querySelector<HTMLButtonElement>('.link-button')!.click();
    fixture.detectChanges();
    expect(page.showDateInputs()).toBe(true);
    expect(element.querySelectorAll('input[type="date"]').length).toBe(2);
  });

  it('asks for the dates when the link has none', async () => {
    const { fixture } = await createPage();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('input[type="date"]').length).toBe(2);
  });

  it('shows the dates the company allows and keeps the date pickers inside them', async () => {
    const from = addDays(today, 5);
    const to = addDays(today, 60);
    const { fixture, text } = await createPage({ productResult: of({ ...product, availability: { from, to, blockedDates: [addDays(today, 20)] } }) });
    expect(text()).toContain('Available from');
    expect(fixture.componentInstance.firstDay()).toBe(from);
    expect(fixture.componentInstance.lastDay()).toBe(to);
    expect(text()).toContain(`Not available on: ${addDays(today, 20)}`);
    const [startInput, endInput] = (fixture.nativeElement as HTMLElement).querySelectorAll('input[type="date"]');
    expect([startInput.getAttribute('min'), startInput.getAttribute('max')]).toEqual([from, to]);
    expect(endInput.getAttribute('max')).toBe(addDays(to, 1)); // the return day is not billed
  });

  it('fills the return date from the days of the link once a start date is chosen', async () => {
    const { page } = await createPage({ query: { days: '3', quantity: '2' } });
    expect(page.form.controls.endDate.value).toBe('');
    page.form.controls.startDate.setValue(start);
    expect(page.form.controls.endDate.value).toBe(addDays(start, 3));
    expect(page.form.controls.quantity.value).toBe(2);
  });

  it('keeps a return date that the customer chose by hand', async () => {
    const { page } = await createPage({ query: { days: '3' } });
    page.form.controls.endDate.setValue(addDays(start, 5));
    page.form.controls.endDate.markAsDirty();
    page.form.controls.startDate.setValue(start);
    expect(page.form.controls.endDate.value).toBe(addDays(start, 5));
  });

  it('ignores wrong values in the link', async () => {
    const { page } = await createPage({ query: { start: 'soon', quantity: '-1' } });
    expect(page.form.getRawValue()).toEqual({ startDate: '', endDate: '', quantity: 1 });
  });

  it('shows the product, the terms and asks for dates before showing a price', async () => {
    const { text, page } = await createPage();
    expect(text()).toContain('Gold chair');
    expect(text()).toContain('Free until approved');
    expect(text()).toContain('Choose your dates');
    expect(page.canContinue()).toBe(false);
  });

  it('shows days and cost from the rental engine (3 days x 2 x 10 = 60)', async () => {
    const { page, fill, text } = await createPage();
    await fill(start, end, 2);
    expect(page.check().quote).toMatchObject({ days: 3, rentCost: 60, totalDue: 85 });
    expect(page.canContinue()).toBe(true);
    expect(text()).toContain('10 available');
  });

  it('shows the not-available message and blocks the button when all units are taken', async () => {
    const taken = [{ quantity: 10, startDate: start, endDate: end, status: 'active' }];
    const { page, fill, text } = await createPage({ rentals: taken });
    await fill(start, end, 1);
    expect(text()).toContain('This item is not available on these dates.');
    expect(page.canContinue()).toBe(false);
  });

  it('refuses a quantity that is more than what is left', async () => {
    const some = [{ quantity: 9, startDate: start, endDate: end, status: 'approved' }];
    const { page, fill, text } = await createPage({ rentals: some });
    await fill(start, end, 2);
    expect(text()).toContain('Only 1 available on these dates.');
    expect(page.canContinue()).toBe(false);
  });

  it('puts the rental in the cart and goes to checkout', async () => {
    const { page, fill, addToCart, fixture } = await createPage();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await fill(start, end, 2);
    await page.continueToCheckout();
    expect(addToCart).toHaveBeenCalledWith('u1', expect.objectContaining({ mode: 'rent', itemId: 'p1', quantity: 2, rentStart: start, rentEnd: end }));
    expect(navigate).toHaveBeenCalledWith('/rentals/checkout');
    expect(fixture.componentInstance.cartError()).toBeNull();
  });

  it('shows an error and stays on the page when the cart cannot be saved', async () => {
    const { page, fill, addToCart } = await createPage();
    addToCart.mockRejectedValue(new Error('offline'));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await fill(start, end, 1);
    await page.continueToCheckout();
    expect(page.cartError()).toContain('could not add');
    expect(navigate).not.toHaveBeenCalled();
    expect(page.isSaving()).toBe(false);
  });

  it('shows the empty state when the product does not exist', async () => {
    const { text } = await createPage({ productResult: of(null) });
    expect(text()).toContain('Product not found');
  });

  it('shows the error state when loading fails', async () => {
    const { page, text } = await createPage({ productResult: throwError(() => new Error('offline')) });
    expect(page.loadError()).toContain('could not load');
    expect(text()).toContain('could not load');
  });
});
