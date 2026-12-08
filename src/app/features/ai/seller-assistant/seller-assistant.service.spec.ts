import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { Company } from '@data/models/company.model';
import type { Product } from '@data/models/product.model';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { emptyListing } from './seller-assistant.logic';
import { SellerAssistantService } from './seller-assistant.service';

const company = { id: 'co1', name: 'Gold Rentals', logoUrl: 'logo.png' } as Company;

function create() {
  const categories = { list: vi.fn().mockReturnValue(of([{ id: 'c1', type: 'product', isActive: true, name: 'Furniture' }, { id: 'c2', type: 'product', isActive: false, name: 'Old' }])) };
  const companies = { get: vi.fn().mockReturnValue(of(company)) };
  const products = { get: vi.fn().mockReturnValue(of({ id: 'p1' })), create: vi.fn().mockReturnValue(of({ id: 'new' })), update: vi.fn().mockReturnValue(of({})) };
  TestBed.configureTestingModule({
    providers: [
      { provide: CategoriesRepository, useValue: categories },
      { provide: CompaniesRepository, useValue: companies },
      { provide: ProductsRepository, useValue: products },
    ],
  });
  return { service: TestBed.inject(SellerAssistantService), categories, companies, products };
}

const values = { ...emptyListing('Amman'), name: 'Gold chair', description: 'A nice gold chair', categoryId: 'c1', salePrice: 25 };

describe('SellerAssistantService', () => {
  it('loads the company', async () => {
    const { service, companies } = create();

    expect(await service.loadCompany('co1')).toBe(company);
    expect(companies.get).toHaveBeenCalledWith('co1');
  });

  it('loads only the active product categories', async () => {
    const { service, categories } = create();

    expect((await service.loadCategories()).map((category) => category.id)).toEqual(['c1']);
    expect(categories.list).toHaveBeenCalledWith({ type: 'product' });
  });

  it('creates the product as a draft', async () => {
    const { service, products } = create();

    await service.createDraft(values, company);

    expect(products.create).toHaveBeenCalledWith(expect.objectContaining({ status: 'draft', companyId: 'co1', name: 'Gold chair', images: [] }));
  });

  it('updates only the text fields of an existing product', async () => {
    const { service, products } = create();
    const product = { id: 'p1', status: 'published', salePrice: 30, offerType: 'sale' } as unknown as Product;

    const saved = await service.updateListing(product, values);

    const changes = products.update.mock.calls[0][1];
    expect(products.update.mock.calls[0][0]).toBe('p1');
    expect(changes).not.toHaveProperty('status');
    expect(saved).toMatchObject({ id: 'p1', status: 'published', name: 'Gold chair' });
  });
});
