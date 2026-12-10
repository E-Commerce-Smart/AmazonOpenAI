// OWNER: Wadea (wadea) — loads the user's cart with fresh product data and saves changes to it.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Cart } from '@data/models/cart.model';
import { CartsRepository } from '@data/repositories/carts.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { buildEntry, type CartEntry, type CartLine } from './cart.logic';

export interface EventChoice {
  id: string;
  name: string;
}

export function todayAsText(): string {
  return new Date().toISOString().slice(0, 10);
}

@Injectable({ providedIn: 'root' })
export class ShopCartService {
  private readonly carts = inject(CartsRepository);
  private readonly products = inject(ProductsRepository);
  private readonly rentals = inject(RentalsRepository);
  private readonly events = inject(EventsRepository);

  /** Every user has at most one cart. `null` means the user never added anything. */
  async loadCart(userId: string): Promise<Cart | null> {
    const userCarts = await firstValueFrom(this.carts.list({ userId }));
    return userCarts[0] ?? null;
  }

  /** Reads the product of every line again, so stock and availability are up to date. */
  async loadEntries(lines: CartLine[]): Promise<CartEntry[]> {
    const today = todayAsText();
    return Promise.all(
      lines.map(async (line) => {
        const product = await firstValueFrom(this.products.get(line.itemId));
        // Only rent lines need the rentals: they decide how many units are free on the dates.
        const productRentals = line.mode === 'rent' ? ((await firstValueFrom(this.rentals.list({ productId: line.itemId }))) ?? []) : [];
        return buildEntry({ line, product, productRentals, today });
      }),
    );
  }

  /** Saves the new list of lines. An empty list removes all lines of the cart. */
  async saveLines(cartId: string, lines: CartLine[]): Promise<void> {
    await firstValueFrom(this.carts.update(cartId, { items: lines }));
  }

  /** The events of the user, for the optional "link to an event" choice. */
  async loadMyEvents(userId: string): Promise<EventChoice[]> {
    const myEvents = await firstValueFrom(this.events.list({ userId }));
    return (myEvents ?? []).map((event) => ({ id: event.id, name: event.name }));
  }

  /**
   * Links the whole cart (purchases and rentals) to an event. An empty text removes the link:
   * the database ignores a missing value in an update, so "no event" is saved as an empty text.
   */
  async saveEvent(cartId: string, eventId: string): Promise<void> {
    await firstValueFrom(this.carts.update(cartId, { eventId }));
  }
}
