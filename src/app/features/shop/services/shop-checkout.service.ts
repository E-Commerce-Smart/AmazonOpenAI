// OWNER: Wadea (wadea) — checks the "buy" lines of the cart one last time and turns them into pending orders.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Cart } from '@data/models/cart.model';
import type { Order } from '@data/models/order.model';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { buyLinesOf, rentLinesOf } from './cart.logic';
import {
  buildOrder,
  groupByCompany,
  problemsOf,
  toCheckoutItems,
  type CheckoutItem,
  type CustomerDetails,
  type DeliveryMethod,
} from './checkout.logic';
import { ShopCartService } from './shop-cart.service';

/** The cart changed since the customer last looked at it (stock, a removed product...). */
export class OrderUnavailableError extends Error {}

@Injectable({ providedIn: 'root' })
export class ShopCheckoutService {
  private readonly cartService = inject(ShopCartService);
  private readonly orders = inject(OrdersRepository);

  /** Reads the products again, so the customer sees today's prices and stock. */
  async loadItems(cart: Cart | null): Promise<CheckoutItem[]> {
    const entries = await this.cartService.loadEntries(buyLinesOf(cart?.items));
    return toCheckoutItems(entries);
  }

  /**
   * Checks the cart one last time, creates one pending order per company and takes the bought lines out
   * of the cart (rent lines stay: they are paid in the rental checkout). Returns the new orders.
   */
  async placeOrders(input: { cart: Cart; userId: string; method: DeliveryMethod; details: CustomerDetails }): Promise<Order[]> {
    const { cart, userId, method, details } = input;
    const items = await this.loadItems(cart);
    if (items.length === 0) throw new OrderUnavailableError('Your cart has no purchases.');
    const problems = problemsOf(items);
    if (problems.length > 0) throw new OrderUnavailableError(problems.join(' '));

    const nowIso = new Date().toISOString();
    const orderNumberBase = Date.now().toString(36).toUpperCase();
    const groups = groupByCompany(items);
    const createdOrders: Order[] = [];
    for (const [index, group] of groups.entries()) {
      const newOrder = buildOrder({ group, userId, orderNo: `ON-${orderNumberBase}-${index + 1}`, method, details, eventId: cart.eventId, nowIso });
      createdOrders.push(await firstValueFrom(this.orders.create(newOrder)));
    }

    await this.cartService.saveLines(cart.id, rentLinesOf(cart.items));
    return createdOrders;
  }
}
