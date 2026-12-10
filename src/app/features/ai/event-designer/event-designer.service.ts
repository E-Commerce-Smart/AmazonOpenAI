// Module #1 AI Event Designer — finds real products for the AI's answer and saves what the user confirmed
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
import {
  cartLineFor,
  defaultModeOf,
  isUsable,
  mergeCartLines,
  pricedItems,
  requirementFor,
  stockOf,
  type CartLine,
  type DesignItem,
  type DesignZone,
} from './event-designer.logic';
import type { AskedZone } from './event-designer.prompt';

const HITS_TO_CHECK = 5;

@Injectable({ providedIn: 'root' })
export class EventDesignerService {
  private readonly catalog = inject(CatalogSearch);
  private readonly products = inject(ProductsRepository);
  private readonly carts = inject(CartsRepository);
  private readonly events = inject(EventsRepository);
  private readonly requirements = inject(EventRequirementsRepository);

  async loadEvents(userId: string): Promise<EventPlan[]> {
    return (await firstValueFrom(this.events.list({ userId }))) ?? [];
  }

  /** Gives every asked item a real product of the catalog. An item without a usable product keeps `product: null`. */
  async matchProducts(askedZones: AskedZone[]): Promise<DesignZone[]> {
    const alreadySearched = new Map<string, Product | null>();
    const zones: DesignZone[] = [];
    for (const [zoneIndex, zone] of askedZones.entries()) {
      const items: DesignItem[] = [];
      for (const [itemIndex, asked] of zone.items.entries()) {
        if (!alreadySearched.has(asked.query)) alreadySearched.set(asked.query, await this.findProduct(asked.query));
        const product = alreadySearched.get(asked.query) ?? null;
        items.push({
          key: `${zoneIndex}-${itemIndex}`,
          kind: asked.kind,
          query: asked.query,
          quantity: asked.quantity,
          product,
          mode: product ? defaultModeOf(product) : 'buy',
        });
      }
      zones.push({ name: zone.name, items });
    }
    return zones;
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

  /** Puts the priced items in the cart. The customer pays in the normal checkout. Returns how many lines were added. */
  async addToCart(userId: string, zones: DesignZone[], startDate: string, endDate: string): Promise<number> {
    const items = pricedItems(zones);
    const newLines = items.map((item) => cartLineFor(item, startDate, endDate)).filter((line): line is CartLine => line !== null);
    const limitOf = (line: CartLine): number => {
      const product = items.find((item) => item.product?.id === line.itemId)?.product;
      if (!product) return line.quantity;
      return line.mode === 'buy' ? stockOf(product) : product.quantity.total;
    };

    const existingCart = ((await firstValueFrom(this.carts.list({ userId }))) ?? [])[0];
    if (!existingCart) {
      await firstValueFrom(this.carts.create({ userId, items: newLines }));
      return newLines.length;
    }
    const merged = mergeCartLines(existingCart.items ?? [], newLines, limitOf);
    await firstValueFrom(this.carts.update(existingCart.id, { items: merged }));
    return newLines.length;
  }

  /** Adds one checklist line per priced item to the event. Returns how many lines were added. */
  async addToRequirements(eventId: string, zones: DesignZone[], days: number): Promise<number> {
    let added = 0;
    for (const item of pricedItems(zones)) {
      const requirement = requirementFor(eventId, item, days);
      if (!requirement) continue;
      await firstValueFrom(this.requirements.create(requirement));
      added += 1;
    }
    return added;
  }
}
