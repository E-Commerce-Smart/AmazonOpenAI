import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';

import { I18nService } from '@core/i18n/i18n.service';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { PackagesRepository } from '@data/repositories/packages.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import type { Company } from '@data/models/company.model';
import type { Product } from '@data/models/product.model';
import type { Service } from '@data/models/service.model';
import type { EventPackage } from '@data/models/event-package.model';
import type { Review } from '@data/models/review.model';

@Component({
  selector: 'app-company-profile',
  imports: [RouterLink, DataStateComponent],
  templateUrl: './company-profile.page.html',
  styleUrl: './company-profile.page.scss',
})
export class CompanyProfilePage {
  private readonly route = inject(ActivatedRoute);
  private readonly companies = inject(CompaniesRepository);
  private readonly products = inject(ProductsRepository);
  private readonly services = inject(ServicesRepository);
  private readonly packages = inject(PackagesRepository);
  private readonly reviews = inject(ReviewsRepository);
  readonly i18n = inject(I18nService);
  readonly company = signal<Company | null>(null);
  readonly catalog = signal<{
    products: Product[];
    services: Service[];
    packages: EventPackage[];
    reviews: Review[];
  } | null>(null);
  readonly loading = signal(true);
  readonly catalogLoading = signal(false);
  readonly error = signal('');
  readonly catalogError = signal('');
  readonly tabs = ['Products', 'Services', 'Packages', 'Gallery', 'Reviews'];
  readonly tab = signal('Products');
  private request = 0;

  initials(name: string): string {
    return name.split(' ').filter(Boolean).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('');
  }

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(() => void this.load());
  }
  async load() {
    const request = ++this.request;
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.loading.set(true);
    this.company.set(null);
    this.catalog.set(null);
    this.error.set('');
    this.catalogError.set('');
    try {
      const company = await firstValueFrom(this.companies.get(id));
      if (request !== this.request) return;
      if (company.status !== 'approved') return;
      this.company.set(company);
      this.loading.set(false);
      this.catalogLoading.set(true);
      const data = await firstValueFrom(
        forkJoin({
          products: this.products.list({ companyId: id }),
          services: this.services.list({ companyId: id }),
          packages: this.packages.list({ companyId: id }),
          reviews: this.reviews.list({ targetId: id, targetType: 'company' }),
        }),
      );
      if (request === this.request)
        this.catalog.set({
          products: data.products.filter(
            (item) => item.companyId === id && item.status === 'published',
          ),
          services: data.services.filter(
            (item) => item.companyId === id && item.status === 'published',
          ),
          packages: data.packages.filter(
            (item) => item.companyId === id && item.status === 'published',
          ),
          reviews: data.reviews.filter(
            (item) =>
              item.targetId === id && item.targetType === 'company' && item.status === 'visible',
          ),
        });
    } catch (error) {
      if (request !== this.request) return;
      if (this.company()) this.catalogError.set('Unable to load the company catalog.');
      else if ((error as { status?: number }).status !== 404)
        this.error.set('Unable to load the company.');
    } finally {
      if (request === this.request) {
        this.loading.set(false);
        this.catalogLoading.set(false);
      }
    }
  }
}
