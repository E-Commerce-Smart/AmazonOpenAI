import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { Company } from '@data/models/company.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { PackagesRepository } from '@data/repositories/packages.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { PackageBuilderService } from './package-builder.service';

const company = { id: 'co1', name: 'Gold Rentals', logoUrl: 'logo.png' } as Company;
const product = { id: 'p1', companyId: 'co1', name: 'Chair', offerType: 'rent', rentPriceDaily: 5, currency: 'JOD', quantity: { total: 9, sold: 0 }, status: 'published' };
const service = { id: 's1', companyId: 'co1', name: 'Photographer', pricing: { model: 'fixed', basePrice: 150, currency: 'JOD' }, status: 'published' };

function create() {
  const companies = { get: vi.fn().mockReturnValue(of(company)) };
  const packages = { create: vi.fn().mockReturnValue(of({ id: 'new' })) };
  const products = { list: vi.fn().mockReturnValue(of([product])) };
  const services = { list: vi.fn().mockReturnValue(of([service])) };
  TestBed.configureTestingModule({
    providers: [
      { provide: CompaniesRepository, useValue: companies },
      { provide: PackagesRepository, useValue: packages },
      { provide: ProductsRepository, useValue: products },
      { provide: ServicesRepository, useValue: services },
    ],
  });
  return { service: TestBed.inject(PackageBuilderService), companies, packages, products, services };
}

describe('PackageBuilderService', () => {
  it('loads the company and builds its catalog from products and services', async () => {
    const { service: builder, products, services } = create();

    const loaded = await builder.loadCatalog('co1');

    expect(products.list).toHaveBeenCalledWith({ companyId: 'co1' });
    expect(services.list).toHaveBeenCalledWith({ companyId: 'co1' });
    expect(loaded.company).toBe(company);
    expect(loaded.catalog.map((entry) => entry.id)).toEqual(['p1', 's1']);
  });

  it('gives an empty catalog when the database has nothing', async () => {
    const { service: builder, products, services } = create();
    products.list.mockReturnValue(of(null));
    services.list.mockReturnValue(of(undefined));

    expect((await builder.loadCatalog('co1')).catalog).toEqual([]);
  });

  it('saves the package as a draft made by the AI', async () => {
    const { service: builder, packages } = create();
    const lines = [{ kind: 'product' as const, id: 'p1', name: 'Chair', unitPrice: 5, quantity: 2, maxQuantity: 9 }];

    await builder.savePackage({ name: 'Set', description: '', eventType: 'wedding', attendees: 50, discountPercent: null }, company, lines);

    expect(packages.create).toHaveBeenCalledWith(expect.objectContaining({ status: 'draft', isAiGenerated: true, totalPrice: 10, companyId: 'co1' }));
  });
});
