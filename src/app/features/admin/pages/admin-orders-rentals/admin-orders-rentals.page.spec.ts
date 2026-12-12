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
  const rentals = { list: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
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
  it('renders orders and rentals in a table with the right detail links and cancellation action', async () => {
    orders.list.mockReturnValue(of([{ id: 'order1', orderNo: 'ORD-1', userId: 'customer', companyId: 'company', createdAt: '2026-12-10', status: 'pending', totals: { total: 25, currency: 'JOD' } }]));
    rentals.list.mockReturnValue(of([{ id: 'rental1', rentalNo: 'RENT-1', userId: 'customer', companyId: 'company', createdAt: '2026-12-10', status: 'active', totalDue: 12, currency: 'JOD' }]));
    const fixture = TestBed.createComponent(AdminOrdersRentalsPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(Array.from(root.querySelectorAll('thead th')).map(cell => cell.textContent?.trim())).toEqual(['Transaction', 'Customer / Company', 'Date', 'Total', 'Status', 'Actions']);
    expect(root.querySelector('tbody a')?.getAttribute('href')).toBe('/shop/orders/order1');
    const dialog = root.querySelector('dialog') as HTMLDialogElement;
    const showModal = vi.fn(() => dialog.setAttribute('open', ''));
    Object.defineProperty(dialog, 'showModal', { value: showModal });
    (root.querySelector('[aria-label="View transaction ORD-1"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(showModal).toHaveBeenCalledOnce();
    expect(dialog.textContent).toContain('ORD-1');
    expect(dialog.open).toBe(true);
    expect(root.querySelector('.filters select:last-of-type')).not.toBeNull();
    expect(fixture.componentInstance.selected()?.id).toBe('order1');
    (root.querySelector('[aria-label="Cancel order ORD-1"]') as HTMLButtonElement).click();
    expect(fixture.componentInstance.cancellingOrder()?.id).toBe('order1');
    expect(orders.update).not.toHaveBeenCalled();
    fixture.componentInstance.kind.set('rental');
    await fixture.whenStable();
    expect(root.querySelector('tbody a')?.getAttribute('href')).toBe('/rentals/rental1');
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
  it('requires confirmation and refuses an order that is no longer pending', async () => {
    const fixture = TestBed.createComponent(AdminOrdersRentalsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.orders.set([{ id: '1', orderNo: 'ORD-1', userId: 'user', companyId: 'company', createdAt: '2027-01-01', status: 'pending', totals: { subtotal: 100, deliveryFee: 0, discount: 0, total: 100, currency: 'JOD' }, updatedAt: '', items: [], delivery: { address: { recipientName: '', phone: '', line1: '', city: '' }, method: 'pickup' }, statusHistory: [] }]);
    page.requestCancellation('1');
    page.reason.setValue('Customer requested cancellation');
    await page.cancelOrder();
    expect(orders.update).not.toHaveBeenCalled();
    orders.get.mockReturnValue(of({ ...page.orders()[0], status: 'shipped' }));
    page.confirmCancellation();
    await page.cancelOrder();
    expect(orders.update).not.toHaveBeenCalled();
    expect(page.actionError()).toContain('Only pending');
  });
  it('preserves notes and appends status history when cancelling a pending order', async () => {
    const fixture = TestBed.createComponent(AdminOrdersRentalsPage);
    await fixture.whenStable();
    const page = fixture.componentInstance;
    page.orders.set([{ id: '1', orderNo: 'ORD-1', userId: 'user', companyId: 'company', createdAt: '2027-01-01', status: 'pending', notes: 'Original notes', totals: { subtotal: 100, deliveryFee: 0, discount: 0, total: 100, currency: 'JOD' }, updatedAt: '', items: [], delivery: { address: { recipientName: '', phone: '', line1: '', city: '' }, method: 'pickup' }, statusHistory: [] }]);
    orders.get.mockReturnValue(of(page.orders()[0]));
    orders.update.mockImplementation((_id, changes) => of({ ...page.orders()[0], ...changes }));
    page.requestCancellation('1'); page.reason.setValue('Customer requested cancellation');
    page.confirmCancellation(); await page.cancelOrder();
    expect(orders.update).toHaveBeenCalledWith('1', expect.objectContaining({
      status: 'cancelled', notes: 'Original notes\nAdmin cancellation: Customer requested cancellation',
      statusHistory: [expect.objectContaining({ byUserId: 'admin', status: 'cancelled' })],
    }));
    expect(page.orders()[0].status).toBe('cancelled');
  });
});
