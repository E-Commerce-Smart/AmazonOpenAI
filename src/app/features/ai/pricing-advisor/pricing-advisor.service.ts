// OWNER: Wadea (wadea) — reads the products and rentals of a company and saves a confirmed price (repositories only).
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { priceChanges, statsFor, type PriceSuggestion, type ProductStats } from './pricing-advisor.logic';

@Injectable({ providedIn: 'root' })
export class PricingAdvisorService {
  private readonly products = inject(ProductsRepository);
  private readonly rentals = inject(RentalsRepository);

  /** Every product of the company (any status), so a draft can also get a price idea. */
  async loadProducts(companyId: string): Promise<Product[]> {
    return (await firstValueFrom(this.products.list({ companyId }))) ?? [];
  }

  async loadStats(product: Product, today: string): Promise<ProductStats> {
    const rentals: Rental[] = (await firstValueFrom(this.rentals.list({ productId: product.id }))) ?? [];
    return statsFor(product, rentals, today);
  }

  /** Saves the suggested prices on the product. Only called after the company confirmed. */
  async applyPrice(product: Product, suggestion: PriceSuggestion): Promise<Product> {
    await firstValueFrom(this.products.update(product.id, priceChanges(suggestion)));
    return { ...product, ...priceChanges(suggestion) };
  }
}
