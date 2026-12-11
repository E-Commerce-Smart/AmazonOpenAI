import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Order } from '@data/models/order.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { ManageOrdersPage } from './manage-orders.page';

const transitions: [Order['status'], Order['status']][] = [['pending', 'confirmed'], ['confirmed', 'preparing'], ['preparing', 'shipped'], ['shipped', 'delivered'], ['pending', 'cancelled']];

async function setup(status: Order['status'], userId = 'customer-1') {
  const row: Order = {
    id: 'row-1', orderNo: 'REF-1', userId, status, statusHistory: [], companyId: 'company-1',
    createdAt: '2026-12-11T00:00:00Z', updatedAt: '2026-12-11T00:00:00Z',
    items: [], totals: { subtotal: 0, deliveryFee: 0, discount: 0, total: 0, currency: 'JOD' },
    delivery: { method: 'pickup', address: { recipientName: '', phone: '', line1: '', city: '' } },
  };
  const notify = vi.fn().mockResolvedValue(false);
  const update = vi.fn((_id: string, changes: Partial<Order>) => of({ ...row, ...changes }));
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { whenReady: async () => {}, profile: () => ({ id: 'seller-1', companyId: 'company-1' }) } },
      { provide: NotificationService, useValue: { notify } },
      { provide: OrdersRepository, useValue: { list: () => of([row]), update } },
    ],
  });
  const page = TestBed.runInInjectionContext(() => new ManageOrdersPage());
  await page.load();
  return { page, row, update, notify };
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
    await page.changeStatus(row, next);
    expect(update).toHaveBeenCalledTimes(1);
    expect(notify).not.toHaveBeenCalled();
    pending.next({ ...row, status: next });
    pending.complete();
    await save;
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
