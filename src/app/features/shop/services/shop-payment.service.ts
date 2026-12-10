// OWNER: Wadea (wadea) — loads the orders to pay and runs the MOCK payment.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '@core/notifications';
import { paymentFailedText, paymentPaidText } from '@core/notifications/notification-messages';
import type { Order } from '@data/models/order.model';
import type { Payment } from '@data/models/payment.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { MockPaymentGateway } from './mock-payment-gateway';
import { needsStockReduction } from './order-confirmation.logic';
import { buildPayment, orderChangesAfterPayment, soldQuantities, type PaymentMethod } from './payment.logic';

export interface PaymentResult {
  payment: Payment;
  orders: Order[];
}

@Injectable({ providedIn: 'root' })
export class ShopPaymentService {
  private readonly orders = inject(OrdersRepository);
  private readonly payments = inject(PaymentsRepository);
  private readonly products = inject(ProductsRepository);
  private readonly gateway = inject(MockPaymentGateway);
  private readonly notifications = inject(NotificationService);

  async loadOrders(orderIds: string[]): Promise<Order[]> {
    return Promise.all(orderIds.map((orderId) => firstValueFrom(this.orders.get(orderId))));
  }

  /**
   * Runs the pretend payment. If it fails, nothing is saved and the orders stay "pending".
   * If it works, the payment record is created and every order is marked "confirmed".
   * Cash on delivery skips the pretend company: the courier is paid later.
   */
  async pay(input: { orders: Order[]; userId: string; method: PaymentMethod; forceFail: boolean }): Promise<PaymentResult> {
    const { orders, userId, method } = input;
    if (method !== 'cash-on-delivery') await this.chargeOrTellTheCustomer(input);

    const nowIso = new Date().toISOString();
    const reference = `MOCK-${Date.now().toString(36).toUpperCase()}`;
    const payment = await firstValueFrom(this.payments.create(buildPayment({ orders, userId, method, reference, nowIso })));

    const updatedOrders: Order[] = [];
    for (const order of orders) {
      // The stock is reduced right below, so the order is marked now: the same rule as the Stripe return page.
      const changes = { ...orderChangesAfterPayment(order, payment.id, userId, nowIso), stockReducedAt: nowIso };
      updatedOrders.push(await firstValueFrom(this.orders.update(order.id, changes)));
    }
    await this.reduceStock(updatedOrders);

    const paid = paymentPaidText(payment);
    await this.notifications.notify(userId, 'payment', paid.title, paid.body, this.orderLink(updatedOrders));
    return { payment, orders: updatedOrders };
  }

  /**
   * The customer is back from Stripe and the webhook has confirmed the orders. The webhook does not touch the stock and sends no
   * notification, so it is done here, ONCE: an order is claimed with `stockReducedAt` before its stock is reduced, so a reload or a
   * second tab finds it already marked and does nothing. It never throws: the payment is already done, so a problem is only logged.
   */
  async finishStripePayment(orders: Order[], userId: string): Promise<Order[]> {
    const finishedOrders: Order[] = [];
    const claimedOrders: Order[] = [];
    for (const order of orders) {
      const claimed = await this.claimStockOnce(order);
      finishedOrders.push(claimed ?? order);
      if (claimed) claimedOrders.push(claimed);
    }
    if (claimedOrders.length > 0) await this.tellAboutStripePayment(claimedOrders, userId);
    return finishedOrders;
  }

  /** Returns the order when this call claimed it (and reduced its stock), or null when there was nothing to do. */
  private async claimStockOnce(order: Order): Promise<Order | null> {
    if (!needsStockReduction(order)) return null;
    try {
      // Read again right before claiming: a second tab that was faster has already marked it.
      const freshOrder = await firstValueFrom(this.orders.get(order.id));
      if (!needsStockReduction(freshOrder)) return null;
      const claimed = await firstValueFrom(this.orders.update(order.id, { stockReducedAt: new Date().toISOString() }));
      await this.reduceStock([claimed]);
      return claimed;
    } catch {
      console.warn('The stock of an order could not be updated:', order.id);
      return null;
    }
  }

  private async tellAboutStripePayment(claimedOrders: Order[], userId: string): Promise<void> {
    try {
      const paymentId = claimedOrders[0].paymentId;
      if (!paymentId) return;
      const payment = await firstValueFrom(this.payments.get(paymentId));
      const paid = paymentPaidText(payment);
      await this.notifications.notify(userId, 'payment', paid.title, paid.body, this.orderLink(claimedOrders));
    } catch {
      console.warn('The payment notification could not be sent.');
    }
  }

  /** A failed payment is told to the customer, then the error goes on to the page that shows it. */
  private async chargeOrTellTheCustomer(input: { orders: Order[]; userId: string; forceFail: boolean }): Promise<void> {
    try {
      await this.gateway.charge({ forceFail: input.forceFail });
    } catch (error) {
      const failed = paymentFailedText();
      await this.notifications.notify(input.userId, 'payment', failed.title, failed.body, this.orderLink(input.orders));
      throw error;
    }
  }

  /** One order: its page. Several orders: the list. */
  private orderLink(orders: Order[]): string {
    return orders.length === 1 ? `/shop/orders/${orders[0].id}` : '/shop/orders';
  }

  /**
   * A confirmed order takes its units out of the stock (the "sold" number of the product goes up).
   * The payment is already done, so a failure here is only logged: it must not hide a paid order.
   */
  private async reduceStock(confirmedOrders: Order[]): Promise<void> {
    for (const [productId, quantity] of soldQuantities(confirmedOrders)) {
      try {
        const product = await firstValueFrom(this.products.get(productId));
        const quantityInfo = { ...product.quantity, sold: product.quantity.sold + quantity };
        await firstValueFrom(this.products.update(productId, { quantity: quantityInfo }));
      } catch {
        console.warn('The stock of a product could not be updated:', productId);
      }
    }
  }
}
