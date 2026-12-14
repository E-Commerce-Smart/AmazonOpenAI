import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { AdminOrdersRentalsPage } from './admin-orders-rentals.page';
import { AuthService } from '@core/auth/auth.service';

describe('AdminOrdersRentalsPage', () => {
  const orders = { list: vi.fn(), get: vi.fn(), update: vi.fn() };
  const rentals = { list: vi.fn(), get: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: vi.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); }) });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: vi.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); }) });
    orders.list.mockReturnValue(of([]));
    rentals.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: { profile: () => ({ id: 'admin' }) } }, { provide: OrdersRepository, useValue: orders }, { provide: RentalsRepository, useValue: rentals }] });
  });
  it('filters date ranges and keeps currencies separate in totals', async () => {
    const fixture = TestBed.createComponent(AdminOrdersRentalsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.orders.set([
      { id: '1', orderNo: 'ORD-1', userId: 'user', companyId: 'company', createdAt: '2027-01-01', status: 'confirmed', totals: { subtotal: 100, deliveryFee: 0, discount: 0, total: 100, currency: 'JOD' }, updatedAt: '', items: [], delivery: { address: { recipientName: '', phone: '', line1: '', city: '' }, method: 'pickup' }, statusHistory: [] },
      { id: '2', orderNo: 'ORD-2', userId: 'user', companyId: 'company', createdAt: '2027-02-01', status: 'confirmed', totals: { subtotal: 50, deliveryFee: 0, discount: 0, total: 50, currency: 'USD' }, updatedAt: '', items: [], delivery: { address: { recipientName: '', phone: '', line1: '', city: '' }, method: 'pickup' }, statusHistory: [] },
    ]);
    expect(page.totals()).toEqual([{ currency: 'JOD', amount: 100 }, { currency: 'USD', amount: 50 }]);
    page.from.set('2027-01-01'); page.to.set('2027-01-31');
    expect(page.filtered().map(item => item.id)).toEqual(['1']);
    expect(page.totals()).toEqual([{ currency: 'JOD', amount: 100 }]);
    page.from.set('2027-03-01');
    expect(page.filtered()).toEqual([]);
  });
  it('renders orders and rentals in a table with only a full-details action and no admin cancellation', async () => {
    orders.list.mockReturnValue(of([{ id: 'order1', orderNo: 'ORD-1', userId: 'customer', companyId: 'company', createdAt: '2026-12-10', status: 'pending', totals: { total: 25, currency: 'JOD' } }]));
    rentals.list.mockReturnValue(of([{ id: 'rental1', rentalNo: 'RENT-1', userId: 'customer', companyId: 'company', createdAt: '2026-12-10', status: 'active', totalDue: 12, currency: 'JOD' }]));
    const fixture = TestBed.createComponent(AdminOrdersRentalsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(Array.from(root.querySelectorAll('thead th')).map(cell => cell.textContent?.trim())).toEqual(['Transaction', 'Customer / Company', 'Date', 'Total', 'Status', 'Actions']);
    expect(root.querySelector('tbody a')).toBeNull(); expect(root.querySelector('[aria-label="View details for ORD-1"]')).not.toBeNull();
    const dialog = root.querySelector('dialog') as HTMLDialogElement;
    const showModal = vi.fn(() => dialog.setAttribute('open', ''));
    Object.defineProperty(dialog, 'showModal', { value: showModal });
    orders.get.mockReturnValue(of({ id: 'order1', orderNo: 'ORD-1', userId: 'customer', companyId: 'company', createdAt: '2026-12-10', totals: { total: 25, currency: 'JOD' }, status: 'pending', items: [{ name: 'Event chair', quantity: 1, lineTotal: 25 }] }));
    (root.querySelector('[aria-label="View details for ORD-1"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(showModal).toHaveBeenCalledOnce();
    expect(dialog.textContent).toContain('ORD-1');
    expect(dialog.textContent).toContain('Event chair');
    expect(root.querySelectorAll('tbody [aria-haspopup="dialog"]')).toHaveLength(1);
    expect(root.querySelector('tbody')?.textContent).not.toContain('View transaction');
    expect(dialog.open).toBe(true);
    expect(root.querySelector('.filters select:last-of-type')).not.toBeNull();
    expect(fixture.componentInstance.selected()?.id).toBe('order1');
    expect(root.querySelector('[aria-label="Cancel order ORD-1"]')).toBeNull();
    expect(root.querySelector('[aria-labelledby="cancellation-title"]')).toBeNull();
    fixture.componentInstance.kind.set('rental');
    await fixture.whenStable();
    expect(root.querySelector('[aria-label="View details for RENT-1"]')).not.toBeNull();
    expect(root.querySelector('tbody')?.textContent).toContain('RENT-1');
    expect(root.querySelector('tbody .danger-outline')).toBeNull();
  });
  it('renders empty and error states', async () => {
    const fixture = TestBed.createComponent(AdminOrdersRentalsPage);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No transactions found');
    orders.list.mockReturnValue(throwError(() => new Error('offline')));
    await fixture.componentInstance.load();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Could not load transactions');
  });
  it('opens customer-owned order details inside the admin modal without navigation', async () => {
    orders.get.mockReturnValue(of({ id: 'order', orderNo: 'ORD-1', userId: 'customer', status: 'shipped', items: [{ name: 'Chair', quantity: 2, lineTotal: 30 }], delivery: { method: 'delivery', address: { recipientName: 'Customer', phone: '0790000000', line1: 'Main street', city: 'Amman' } }, shipping: { trackingNo: 'TRACK-1' }, statusHistory: [] }));
    const fixture = TestBed.createComponent(AdminOrdersRentalsPage); await fixture.whenStable();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement; Object.defineProperty(dialog, 'showModal', { value: vi.fn() });
    await fixture.componentInstance.openDetails({ id: 'order', number: 'ORD-1', userId: 'customer', companyId: 'company', status: 'pending', date: '2026-12-14', total: 30, currency: 'JOD' }); fixture.detectChanges();
    expect(dialog.textContent).toContain('Chair'); expect(dialog.textContent).toContain('TRACK-1'); expect(dialog.textContent).toContain('Main street');
    expect(fixture.componentInstance.selected()?.status).toBe('shipped'); expect(orders.update).not.toHaveBeenCalled();
  });
  it('shows rental dates and a recoverable error instead of navigating to an empty customer page', async () => {
    const fixture = TestBed.createComponent(AdminOrdersRentalsPage); await fixture.whenStable(); const page = fixture.componentInstance;
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement; Object.defineProperty(dialog, 'showModal', { value: vi.fn() });
    page.kind.set('rental'); const row = { id: 'rent', number: 'R-1', userId: 'customer', companyId: 'company', status: 'active', date: '2026-12-14', total: 30, currency: 'JOD' };
    rentals.get.mockReturnValue(throwError(() => new Error('offline'))); await page.openDetails(row); expect(page.detailsError()).toContain('Could not load');
    rentals.get.mockReturnValue(of({ id: 'rent', status: 'active', product: { name: 'Light' }, quantity: 1, rentCost: 30, currency: 'JOD', startDate: '2027-01-01', endDate: '2027-01-02' }));
    await page.openDetails(row); fixture.detectChanges(); expect(dialog.textContent).toContain('Light'); expect(dialog.textContent).toContain('2027-01-02'); expect(page.detailsError()).toBe('');
  });


});
