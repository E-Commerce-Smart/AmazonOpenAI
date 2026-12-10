// Module #2 AI Room Scanner — finds real products for the AI's answer and saves what the user confirmed
// (repositories and the catalog search only).
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CatalogSearch } from '@core/ai';
import type { EventPlan } from '@data/models/event-plan.model';
import type { Product } from '@data/models/product.model';
import { CartsRepository } from '@data/repositories/carts.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { buyLineFor, foundItems, isUsable, mergeCartLines, requirementFor, stockOf, type CartLine, type RoomItem } from './room-scanner.logic';
import type { AskedProduct } from './room-scanner.prompt';

const HITS_TO_CHECK = 5;

@Injectable({ providedIn: 'root' })
export class RoomScannerService {
  private readonly catalog = inject(CatalogSearch);
  private readonly products = inject(ProductsRepository);
  private readonly carts = inject(CartsRepository);
  private readonly events = inject(EventsRepository);
  private readonly requirements = inject(EventRequirementsRepository);

  async loadEvents(userId: string): Promise<EventPlan[]> {
    return (await firstValueFrom(this.events.list({ userId }))) ?? [];
  }

  /** Gives every asked product a real product of the catalog. Without a usable product it keeps `product: null`, never a made-up one. */
  async matchProducts(asked: AskedProduct[]): Promise<RoomItem[]> {
    const alreadySearched = new Map<string, Product | null>();
    const items: RoomItem[] = [];
    for (const [index, wanted] of asked.entries()) {
      if (!alreadySearched.has(wanted.query)) alreadySearched.set(wanted.query, await this.findProduct(wanted.query));
      items.push({ key: String(index), kind: wanted.kind, query: wanted.query, quantity: wanted.quantity, product: alreadySearched.get(wanted.query) ?? null });
    }
    return items;
  }

  /** Looks for the whole search first ("round table"), then for each word alone, because the catalog search needs every word. */
  private async findProduct(query: string): Promise<Product | null> {
    const words = query.split(/\s+/).filter(Boolean);
    const searches = words.length > 1 ? [query, ...words] : [query];
    for (const search of searches) {
      const hits = await this.catalog.search(search, ['product'], HITS_TO_CHECK);
      for (const hit of hits) {
        const product = await this.loadProduct(hit.id);
        if (product && isUsable(product)) return product;
      }
    }
    return null;
  }

  private async loadProduct(productId: string): Promise<Product | null> {
    try {
      return await firstValueFrom(this.products.get(productId));
    } catch {
      return null;
    }
  }

  /** Puts the items that can be bought in the cart (the customer pays in the normal checkout). Returns how many lines were added. */
  async addToCart(userId: string, items: RoomItem[]): Promise<number> {
    const newLines = items.map(buyLineFor).filter((line): line is CartLine => line !== null);
    const stockOfLine = (line: CartLine): number => {
      const product = items.find((item) => item.product?.id === line.itemId)?.product;
      return product ? stockOf(product) : line.quantity;
    };

    const existingCart = ((await firstValueFrom(this.carts.list({ userId }))) ?? [])[0];
    if (!existingCart) {
      await firstValueFrom(this.carts.create({ userId, items: newLines }));
      return newLines.length;
    }
    const merged = mergeCartLines(existingCart.items ?? [], newLines, stockOfLine);
    await firstValueFrom(this.carts.update(existingCart.id, { items: merged }));
    return newLines.length;
  }

  /** Adds one checklist line per found product to the event. Returns how many lines were added. */
  async addToRequirements(eventId: string, items: RoomItem[]): Promise<number> {
    let added = 0;
    for (const item of foundItems(items)) {
      const requirement = requirementFor(eventId, item);
      if (!requirement) continue;
      await firstValueFrom(this.requirements.create(requirement));
      added += 1;
    }
    return added;
  }
}
