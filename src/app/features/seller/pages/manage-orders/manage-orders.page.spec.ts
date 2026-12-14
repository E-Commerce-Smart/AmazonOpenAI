import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Order } from '@data/models/order.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { ManageOrdersPage } from './manage-orders.page';

const transitions: [Order['status'], Order['status']][] = [['confirmed', 'preparing'], ['preparing', 'shipped'], ['shipped', 'delivered'], ['pending', 'cancelled']];

async function setup(status: Order['status'], userId = 'customer-1', options: Partial<Order> = {}) {
  const row: Order = {
    id: 'row-1', orderNo: 'REF-1', userId, status, statusHistory: [], companyId: 'company-1',
    createdAt: '2026-12-11T00:00:00Z', updatedAt: '2026-12-11T00:00:00Z',
    items: [], totals: { subtotal: 0, deliveryFee: 0, discount: 0, total: 0, currency: 'JOD' },
    delivery: { method: 'delivery', address: { recipientName: '', phone: '', line1: '', city: '' } },
    ...options,
  };
  const get = vi.fn(() => of(row));
  const notify = vi.fn().mockResolvedValue(false);
  const update = vi.fn((_id: string, changes: Partial<Order>) => of({ ...row, ...changes }));
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { whenReady: async () => {}, profile: () => ({ id: 'seller-1', companyId: 'company-1' }) } },
      { provide: NotificationService, useValue: { notify } },
      { provide: OrdersRepository, useValue: { list: () => of([row]), get, update } },
      { provide: PaymentsRepository, useValue: { get: () => of({ status: 'paid' }) } },
    ],
  });
  const page = TestBed.runInInjectionContext(() => new ManageOrdersPage());
  await page.load();
  return { page, row, get, update, notify };
}

describe('ManageOrdersPage notifications', () => {
  it.each(transitions)('notifies the customer after saving %s → %s', async (previous, next) => {
    const { page, row, notify } = await setup(previous);
    expect(notify).not.toHaveBeenCalled();
    await page.changeStatus(row, next);
    expect(notify).toHaveBeenCalledExactlyOnceWith('customer-1', 'order', 'Order update',
      `Your order REF-1 is now ${next}.`, '/shop/orders/row-1');
    expect(page.orders()[0].status).toBe(next);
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
    expect(page.orders()[0].status).toBe(previous);
  });

  it('waits for a successful write and ignores a duplicate click during the write', async () => {
    const [previous, next] = transitions[0];
    const { page, row, update, notify } = await setup(previous);
    const pending = new Subject<Order>();
    update.mockReturnValueOnce(pending);
    const save = page.changeStatus(row, next);
    await vi.waitFor(() => expect(update).toHaveBeenCalledOnce());
    await page.changeStatus(row, next);
    expect(update).toHaveBeenCalledTimes(1);
    expect(notify).not.toHaveBeenCalled();
    pending.next({ ...row, status: next });
    pending.complete();
    await save;
    expect(notify).toHaveBeenCalledTimes(1);
  });
  it('shows paid orders as confirmed, including old payment-only status values', async () => {
    const { page, row, update } = await setup('completed' as Order['status'], 'customer-1', { paymentId: 'pay-1' });
    expect(page.paymentStatus(row)).toBe('paid');
    expect(page.statusLabel(row)).toBe('Confirmed');
    expect(page.nextStatuses(row)).toEqual(['preparing', 'cancelled']);
    await page.changeStatus(row, 'delivered');
    expect(update).not.toHaveBeenCalled();
  });

  it('keeps awaiting-payment orders out of preparation', async () => {
    const { page, row, update } = await setup('pending');
    expect(page.nextStatuses(row)).toEqual(['cancelled']);
    await page.changeStatus(row, 'confirmed');
    expect(update).not.toHaveBeenCalled();
  });

  it('marks a pickup order as picked up without a shipping step', async () => {
    const { page, row, update, notify } = await setup('preparing', 'customer-1', {
      delivery: { method: 'pickup', address: { recipientName: '', phone: '', line1: '', city: '' } },
    });
    expect(page.nextStatuses(row)).toEqual(['delivered', 'cancelled']);
    await page.changeStatus(row, 'shipped');
    expect(update).not.toHaveBeenCalled();
    await page.changeStatus(row, 'delivered');
    expect(page.statusLabel(page.orders()[0])).toBe('Picked up');
    expect(notify.mock.calls[0][3]).toContain('picked up');
  });

  it('refreshes an order when another session has already changed its status', async () => {
    const { page, row, get, update } = await setup('confirmed');
    get.mockReturnValueOnce(of({ ...row, status: 'shipped' }));
    await page.changeStatus(row, 'preparing');
    expect(update).not.toHaveBeenCalled();
    expect(page.orders()[0].status).toBe('shipped');
    expect(page.actionError()).toContain('order changed');
  });
});
