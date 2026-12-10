// OWNER: Wadea (wadea) — what the AI Shopping Assistant reads and saves (always through repositories).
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
  MAX_CARDS,
  addBuyLine,
  alternativesFor,
  buyLineFor,
  priceTextOf,
  quantityToAdd,
  requirementFor,
  stockOf,
  uniqueCards,
  type ShoppingCard,
} from './shopping-assistant.logic';

@Injectable({ providedIn: 'root' })
export class ShoppingAssistantService {
  private readonly catalog = inject(CatalogSearch);
  private readonly products = inject(ProductsRepository);
  private readonly carts = inject(CartsRepository);
  private readonly events = inject(EventsRepository);
  private readonly requirements = inject(EventRequirementsRepository);

  /** Searches the real catalog for every search word. Only items that exist can become a card. */
  async findCards(searchTerms: string[]): Promise<ShoppingCard[]> {
    const cards: ShoppingCard[] = [];
    // One read per category is enough, even when several cards share it.
    const categoryProducts = new Map<string, Product[]>();
    for (const term of searchTerms) {
      const hits = await this.catalog.search(term, ['product', 'service'], MAX_CARDS);
      for (const hit of hits) {
        if (hit.type === 'service') {
          cards.push({ type: 'service', id: hit.id, name: hit.name, priceText: '', product: null });
          continue;
        }
        const product = await this.loadProduct(hit.id);
        if (!product) continue;
        const alternatives = await this.findAlternatives(product, categoryProducts);
        cards.push({ type: 'product', id: product.id, name: product.name, priceText: priceTextOf(product), product, alternatives });
      }
    }
    return uniqueCards(cards);
  }

  /** Real products of the same category. A failed read only means "no alternatives", never a failed search. */
  private async findAlternatives(product: Product, categoryProducts: Map<string, Product[]>): Promise<ShoppingCard['alternatives']> {
    try {
      if (!categoryProducts.has(product.categoryId)) {
        categoryProducts.set(product.categoryId, (await firstValueFrom(this.products.list({ categoryId: product.categoryId }))) ?? []);
      }
      const candidates = categoryProducts.get(product.categoryId) ?? [];
      return alternativesFor(product, candidates).map((other) => ({ id: other.id, name: other.name, priceText: priceTextOf(other) }));
    } catch {
      return [];
    }
  }

  async loadProduct(productId: string): Promise<Product | null> {
    try {
      return await firstValueFrom(this.products.get(productId));
    } catch {
      return null;
    }
  }

  async loadEvents(userId: string): Promise<EventPlan[]> {
    return (await firstValueFrom(this.events.list({ userId }))) ?? [];
  }

  /** Puts the product in the cart for buying. It never goes further: the customer pays in the normal checkout. */
  async addToCart(userId: string, product: Product, askedQuantity: number): Promise<number> {
    const quantity = quantityToAdd(askedQuantity, product);
    const line = buyLineFor(product, quantity);
    const userCarts = await firstValueFrom(this.carts.list({ userId }));
    const existingCart = userCarts[0];
    if (!existingCart) {
      await firstValueFrom(this.carts.create({ userId, items: [line] }));
      return quantity;
    }
    const items = addBuyLine(existingCart.items ?? [], line, stockOf(product));
    await firstValueFrom(this.carts.update(existingCart.id, { items }));
    return quantity;
  }

  async addToRequirements(eventId: string, product: Product, askedQuantity: number): Promise<void> {
    const mode = product.offerType === 'rent' ? 'rent' : 'buy';
    await firstValueFrom(this.requirements.create(requirementFor(eventId, product, Math.max(1, askedQuantity), mode)));
  }
}
