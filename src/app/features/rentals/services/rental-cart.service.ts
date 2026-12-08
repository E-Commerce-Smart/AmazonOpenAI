// OWNER: Wadea (wadea) — puts a rental choice into the user's cart.
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Cart } from '@data/models/cart.model';
import type { Product } from '@data/models/product.model';
import { CartsRepository } from '@data/repositories/carts.repository';

export type CartLine = Cart['items'][number];

export interface RentalChoice {
  startDate: string;
  endDate: string;
  quantity: number;
}

/** One cart line: rent `quantity` units of the product from the start date to the return date. */
export function buildRentalLine(
  product: Pick<Product, 'id' | 'companyId' | 'name' | 'images' | 'rentPriceDaily'>,
  choice: RentalChoice,
): CartLine {
  return {
    lineId: `rent-${product.id}-${choice.startDate}-${choice.endDate}`,
    itemType: 'product',
    itemId: product.id,
    companyId: product.companyId,
    mode: 'rent',
    quantity: choice.quantity,
    rentStart: choice.startDate,
    rentEnd: choice.endDate,
    unitPriceSnapshot: product.rentPriceDaily ?? 0,
    nameSnapshot: product.name,
    imageSnapshot: (product.images ?? [])[0] ?? '',
  };
}

/** Adds the line. A product can be in the cart for rent only once, so a new choice replaces the old one. */
export function addRentalLine(items: CartLine[], line: CartLine): CartLine[] {
  const otherItems = items.filter((item) => !(item.mode === 'rent' && item.itemId === line.itemId));
  return [...otherItems, line];
}

@Injectable({ providedIn: 'root' })
export class RentalCartService {
  private readonly carts = inject(CartsRepository);

  /** Saves the line in the user's cart (the cart is created the first time). */
  async addToCart(userId: string, line: CartLine): Promise<Cart> {
    const userCarts = await firstValueFrom(this.carts.list({ userId }));
    const existingCart = userCarts[0];
    if (!existingCart) return firstValueFrom(this.carts.create({ userId, items: [line] }));

    const items = addRentalLine(existingCart.items ?? [], line);
    return firstValueFrom(this.carts.update(existingCart.id, { items }));
  }
}
