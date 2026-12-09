import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Cart } from '@data/models/cart.model';
import type { Product } from '@data/models/product.model';
import { CartsRepository } from '@data/repositories/carts.repository';

@Injectable({ providedIn: 'root' })
export class ProductCartService {
  private readonly carts = inject(CartsRepository);

  async add(userId: string, item: Product, quantity: number) {
    const stock = item.quantity.total - item.quantity.sold;
    if (
      item.status !== 'published' ||
      item.salePrice == null ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > stock
    ) {
      throw new Error('This quantity is unavailable.');
    }
    const carts = await firstValueFrom(this.carts.list({ userId }));
    const cart = carts.find((row) => row.userId === userId);
    const items = [...(cart?.items ?? [])];
    const index = items.findIndex(
      (line) => line.itemType === 'product' && line.itemId === item.id && line.mode === 'buy',
    );
    const total = quantity + (items[index]?.quantity ?? 0);
    if (total > stock) throw new Error('There are not enough units to add to the cart.');
    const line: Cart['items'][number] = {
      lineId: items[index]?.lineId ?? crypto.randomUUID(),
      itemType: 'product',
      itemId: item.id,
      companyId: item.companyId,
      mode: 'buy',
      quantity: total,
      unitPriceSnapshot: item.salePrice,
      nameSnapshot: item.name,
      imageSnapshot: item.images[0] ?? '',
    };
    if (index < 0) items.push(line);
    else items[index] = line;
    await firstValueFrom(
      cart ? this.carts.update(cart.id, { items }) : this.carts.create({ userId, items }),
    );
  }
}
