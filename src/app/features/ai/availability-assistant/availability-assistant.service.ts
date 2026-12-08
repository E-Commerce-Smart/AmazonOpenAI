// OWNER: Wadea (wadea) — reads the products and rentals the AI Availability Assistant needs (repositories only).
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Product } from '@data/models/product.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import type { Candidate } from './availability-assistant.logic';

/** Only this many other products are checked, so a page never makes dozens of requests. */
export const MAX_CANDIDATES = 6;

@Injectable({ providedIn: 'root' })
export class AvailabilityAssistantService {
  private readonly products = inject(ProductsRepository);
  private readonly rentals = inject(RentalsRepository);

  /** Published products that can be rented. */
  async loadRentableProducts(): Promise<Product[]> {
    const published = (await firstValueFrom(this.products.list({ status: 'published' }))) ?? [];
    return published.filter((product) => product.offerType !== 'sale');
  }

  async loadCandidate(product: Product): Promise<Candidate> {
    const rentals = (await firstValueFrom(this.rentals.list({ productId: product.id }))) ?? [];
    return { product, rentals };
  }

  /** The requested product and a few products of the same category, each with its rentals. */
  async loadCandidates(requested: Product, allProducts: Product[]): Promise<{ requested: Candidate; others: Candidate[] }> {
    const sameCategory = allProducts.filter((product) => product.id !== requested.id && product.categoryId === requested.categoryId);
    const [requestedCandidate, ...others] = await Promise.all(
      [requested, ...sameCategory.slice(0, MAX_CANDIDATES)].map((product) => this.loadCandidate(product)),
    );
    return { requested: requestedCandidate, others };
  }
}
