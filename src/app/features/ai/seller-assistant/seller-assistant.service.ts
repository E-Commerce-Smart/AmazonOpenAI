// Module #9 AI Seller Assistant — reads the company, its categories and products, and saves a confirmed listing
// (repositories only).
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Category } from '@data/models/category.model';
import type { Company } from '@data/models/company.model';
import type { Product } from '@data/models/product.model';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { listingChanges, newDraftProduct, productCategories, type ListingValues } from './seller-assistant.logic';

@Injectable({ providedIn: 'root' })
export class SellerAssistantService {
  private readonly categories = inject(CategoriesRepository);
  private readonly companies = inject(CompaniesRepository);
  private readonly products = inject(ProductsRepository);

  async loadCompany(companyId: string): Promise<Company> {
    return firstValueFrom(this.companies.get(companyId));
  }

  async loadCategories(): Promise<Category[]> {
    return productCategories((await firstValueFrom(this.categories.list({ type: 'product' }))) ?? []);
  }

  async loadProduct(productId: string): Promise<Product> {
    return firstValueFrom(this.products.get(productId));
  }

  /** Creates the product as a draft. Only called after the company confirmed. */
  async createDraft(values: ListingValues, company: Company): Promise<Product> {
    return firstValueFrom(this.products.create(newDraftProduct(values, company, new Date())));
  }

  /** Saves the improved text of an existing product. Only called after the company confirmed. */
  async updateListing(product: Product, values: ListingValues): Promise<Product> {
    const changes = listingChanges(values, product);
    await firstValueFrom(this.products.update(product.id, changes));
    return { ...product, ...changes };
  }
}
