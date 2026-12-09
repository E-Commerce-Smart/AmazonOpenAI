import { Component, inject, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { I18nService } from '@core/i18n/i18n.service';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
interface SearchResult {
  id: string;
  name: string;
  description: string;
  city: string;
  type: string;
  path: string;
  price?: number;
}

@Component({
  selector: 'app-advanced-search',
  imports: [RouterLink, ReactiveFormsModule, DataStateComponent, AiSlot],
  templateUrl: './advanced-search.page.html',
  styleUrl: './advanced-search.page.scss',
})
export class AdvancedSearchPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  private readonly products = inject(ProductsRepository);
  private readonly services = inject(ServicesRepository);
  private readonly companies = inject(CompaniesRepository);
  private readonly venues = inject(VenuesRepository);
  private readonly catering = inject(CateringRepository);
  readonly groups = ['Products', 'Services', 'Companies', 'Venues', 'Catering'];
  readonly types = signal(this.groups);
  readonly catalog = signal<SearchResult[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly terms = signal('');
  readonly city = signal('');
  readonly min = signal('');
  readonly max = signal('');
  readonly sort = signal('name');
  readonly search = new FormControl('', { nonNullable: true });
  readonly cities = computed(() =>
    [
      ...new Set(
        this.catalog()
          .map((item) => item.city)
          .filter(Boolean),
      ),
    ].sort(),
  );
  readonly results = computed(() => {
    const words = this.terms().toLowerCase().trim().split(/\s+/).filter(Boolean);
    const matched = this.catalog().filter(
      (item) =>
        this.types().includes(item.type) &&
        (!this.city() || item.city === this.city()) &&
        (this.min() === '' || (item.price != null && item.price >= Number(this.min()))) &&
        (this.max() === '' || (item.price != null && item.price <= Number(this.max()))) &&
        words.every((word) =>
          (item.name + ' ' + item.description + ' ' + item.city).toLowerCase().includes(word),
        ),
    );
    return this.groups
      .map((type) => ({
        type,
        items: matched
          .filter((item) => item.type === type)
          .sort((a, b) =>
            this.sort() === 'price'
              ? (a.price ?? Infinity) - (b.price ?? Infinity)
              : a.name.localeCompare(b.name),
          ),
      }))
      .filter((group) => group.items.length);
  });
  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const term = params.get('q') ?? '';
      this.terms.set(term);
      this.search.setValue(term);
    });
    void this.load();
  }
  toggle(type: string, selected: boolean) {
    this.types.update((types) =>
      selected ? [...types, type] : types.filter((value) => value !== type),
    );
  }
  submit() {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: this.search.value.trim() || null },
      queryParamsHandling: 'merge',
    });
  }
  private toJod(amount: number | undefined, currency: import('@core/i18n/i18n.service').Currency) {
    return amount == null ? undefined : this.i18n.convert(amount, currency, 'JOD');
  }
  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      const data = await firstValueFrom(
        forkJoin({
          products: this.products.list(),
          services: this.services.list(),
          companies: this.companies.list(),
          venues: this.venues.list(),
          catering: this.catering.list(),
        }),
      );
      const cities = new Map(data.companies.map((item) => [item.id, item.location.city]));
      this.catalog.set([
        ...data.products
          .filter((item) => item.status === 'published')
          .map((item) => ({
            id: item.id,
            name: item.name,
            description: item.description + ' ' + item.tags.join(' '),
            city: item.location.city,
            type: 'Products',
            path: '/products',
            price: this.toJod(item.salePrice ?? item.rentPriceDaily, item.currency),
          })),
        ...data.services
          .filter((item) => item.status === 'published')
          .map((item) => ({
            id: item.id,
            name: item.name,
            description: item.description,
            city: cities.get(item.companyId) ?? '',
            type: 'Services',
            path: '/services',
            price: this.toJod(item.pricing.basePrice, item.pricing.currency),
          })),
        ...data.companies
          .filter((item) => item.status === 'approved')
          .map((item) => ({
            id: item.id,
            name: item.name,
            description: item.description,
            city: item.location.city,
            type: 'Companies',
            path: '/companies',
          })),
        ...data.venues
          .filter((item) => item.status === 'published')
          .map((item) => ({
            id: item.id,
            name: item.name,
            description: item.description,
            city: item.location.city,
            type: 'Venues',
            path: '/venues',
            price: this.toJod(item.pricing.price, item.pricing.currency),
          })),
        ...data.catering
          .filter((item) => item.status === 'published')
          .map((item) => ({
            id: item.id,
            name: item.name,
            description: item.description,
            city: cities.get(item.companyId) ?? '',
            type: 'Catering',
            path: '/catering',
            price: item.pricePerPerson,
          })),
      ]);
    } catch {
      this.error.set('Search could not load the marketplace. Try again.');
    } finally {
      this.loading.set(false);
    }
  }
}
