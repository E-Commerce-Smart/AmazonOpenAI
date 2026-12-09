// Module #12 AI Package Builder — reads the company and its items, and saves a confirmed package (repositories only).
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Company } from '@data/models/company.model';
import type { EventPackage } from '@data/models/event-package.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { PackagesRepository } from '@data/repositories/packages.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { catalogOf, newPackage, type CatalogEntry, type PackageLine, type PackageValues } from './package-builder.logic';

export interface CompanyCatalog {
  company: Company;
  catalog: CatalogEntry[];
}

@Injectable({ providedIn: 'root' })
export class PackageBuilderService {
  private readonly companies = inject(CompaniesRepository);
  private readonly packages = inject(PackagesRepository);
  private readonly products = inject(ProductsRepository);
  private readonly services = inject(ServicesRepository);

  /** The company and the items it can put in a package. */
  async loadCatalog(companyId: string): Promise<CompanyCatalog> {
    const company = await firstValueFrom(this.companies.get(companyId));
    const products = (await firstValueFrom(this.products.list({ companyId }))) ?? [];
    const services = (await firstValueFrom(this.services.list({ companyId }))) ?? [];
    return { company, catalog: catalogOf(companyId, products, services) };
  }

  /** Saves the package as a draft. Only called after the company confirmed. */
  async savePackage(values: PackageValues, company: Company, lines: PackageLine[]): Promise<EventPackage> {
    return firstValueFrom(this.packages.create(newPackage(values, company, lines)));
  }
}
