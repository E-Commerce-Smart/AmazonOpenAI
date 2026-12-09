import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ServicesRepository } from '@data/repositories/services.repository';
import type { Service } from '@data/models/service.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';

const PAGE_SIZE = 12;
const SERVICE_KINDS: Service['kind'][] = ['planning', 'decoration', 'photography', 'technical', 'transport', 'other'];

@Component({
  selector: 'app-services-listing-page',
  imports: [RouterLink, DataStateComponent, PageHeaderComponent],
  template: `
    <main class="services-page">
      <app-page-header title="Event services" subtitle="Find trusted services for your event." />

      <section class="filters" aria-label="Filter services">
        <label>Service type
          <select [value]="kind()" (change)="updateKind($event)">
            <option value="">All types</option>
            @for (serviceKind of serviceKinds; track serviceKind) {
              <option [value]="serviceKind">{{ serviceKind }}</option>
            }
          </select>
        </label>
        <label>City
          <select [value]="city()" (change)="updateCity($event)">
            <option value="">All cities</option>
            @for (serviceCity of cities(); track serviceCity) {
              <option [value]="serviceCity">{{ serviceCity }}</option>
            }
          </select>
        </label>
        <label>Maximum price
          <input type="number" min="0" [value]="maxPrice()" (change)="updateMaxPrice($event)" placeholder="Any price" />
        </label>
        <label>Minimum rating
          <select [value]="minimumRating()" (change)="updateMinimumRating($event)">
            <option value="0">Any rating</option>
            <option value="3">3 stars and up</option>
            <option value="4">4 stars and up</option>
            <option value="4.5">4.5 stars and up</option>
          </select>
        </label>
        <label>Sort by
          <select [value]="sortBy()" (change)="updateSort($event)">
            <option value="price">Price</option>
            <option value="rating">Rating</option>
          </select>
        </label>
      </section>

      <app-data-state [loading]="loading()" [error]="error()" [empty]="filteredServices().length === 0" emptyTitle="No services found" emptyMessage="Try changing your filters." (retry)="loadServices()">
        <section class="service-grid" aria-label="Available services">
          @for (service of pagedServices(); track service.id) {
            <article class="service-card">
              @if (service.images[0]) {
                <img [src]="service.images[0]" [alt]="service.name" loading="lazy" />
              } @else {
                <div class="image-placeholder" aria-hidden="true">Service</div>
              }
              <div class="card-content">
                <p class="eyebrow">{{ service.kind }} · {{ service.coveredLocations[0] || 'Location varies' }}</p>
                <h2>{{ service.name }}</h2>
                <p>{{ service.company.name }}</p>
                <div class="card-meta">
                  <span>From {{ service.pricing.basePrice }} {{ service.pricing.currency }}</span>
                  <span aria-label="Rating">★ {{ service.rating.average }} ({{ service.rating.count }})</span>
                </div>
                <a class="details-link" [routerLink]="['/services', service.id]">View service</a>
              </div>
            </article>
          }
        </section>
        @if (filteredServices().length > pageSize) {
          <nav class="pagination" aria-label="Service pages">
            <button type="button" [disabled]="page() === 1" (click)="changePage(page() - 1)">Previous</button>
            <span>Page {{ page() }} of {{ pageCount() }}</span>
            <button type="button" [disabled]="page() >= pageCount()" (click)="changePage(page() + 1)">Next</button>
          </nav>
        }
      </app-data-state>
    </main>
  `,
  styles: `
    :host { display: block; }
    .services-page { width: min(100% - 2rem, 76rem); margin-inline: auto; padding-block: var(--space-5); }
    .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: var(--space-3); margin-block: var(--space-4); padding: var(--space-4); background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius); }
    label { display: grid; gap: var(--space-1); font-weight: 600; }
    select, input { min-width: 0; padding: var(--space-2); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; }
    .service-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr)); gap: var(--space-4); }
    .service-card { overflow: hidden; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .service-card img, .image-placeholder { width: 100%; height: 12rem; object-fit: cover; background: var(--c-bg); }
    .image-placeholder { display: grid; place-items: center; color: var(--c-muted); }
    .card-content { display: grid; gap: var(--space-2); padding: var(--space-3); }
    .card-content h2, .card-content p { margin: 0; }
    .eyebrow { color: var(--c-muted); text-transform: capitalize; }
    .card-meta { display: flex; justify-content: space-between; gap: var(--space-2); font-weight: 600; }
    .details-link { color: var(--c-accent); font-weight: 700; }
    .pagination { display: flex; justify-content: center; align-items: center; gap: var(--space-3); margin-block-start: var(--space-5); }
    .pagination button { padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; cursor: pointer; }
    .pagination button:disabled { opacity: .55; cursor: not-allowed; }
  `,
})
export class ServicesListingPage {
  private readonly servicesRepository = inject(ServicesRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly serviceKinds = SERVICE_KINDS;
  readonly pageSize = PAGE_SIZE;
  readonly services = signal<Service[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly kind = signal('');
  readonly city = signal('');
  readonly maxPrice = signal('');
  readonly minimumRating = signal('0');
  readonly sortBy = signal<'price' | 'rating'>('price');
  readonly page = signal(1);

  readonly cities = computed(() => [...new Set(this.services().flatMap((service) => service.coveredLocations))].sort());
  readonly filteredServices = computed(() => {
    const maximumPrice = Number(this.maxPrice());
    const minimumRating = Number(this.minimumRating());
    const filtered = this.services().filter((service) => {
      if (this.kind() && service.kind !== this.kind()) return false;
      if (this.city() && !service.coveredLocations.includes(this.city())) return false;
      if (this.maxPrice() && service.pricing.basePrice > maximumPrice) return false;
      if (service.rating.average < minimumRating) return false;
      return true;
    });

    return filtered.sort((first, second) => this.sortBy() === 'price'
      ? first.pricing.basePrice - second.pricing.basePrice
      : second.rating.average - first.rating.average);
  });
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filteredServices().length / PAGE_SIZE)));
  readonly pagedServices = computed(() => {
    const start = (this.page() - 1) * PAGE_SIZE;
    return this.filteredServices().slice(start, start + PAGE_SIZE);
  });

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      this.kind.set(params.get('kind') ?? '');
      this.city.set(params.get('city') ?? '');
      this.maxPrice.set(params.get('maxPrice') ?? '');
      this.minimumRating.set(params.get('rating') ?? '0');
      this.sortBy.set(params.get('sort') === 'rating' ? 'rating' : 'price');
      this.page.set(Math.max(1, Number(params.get('page')) || 1));
    });
    void this.loadServices();
  }

  async loadServices(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.services.set(await firstValueFrom(this.servicesRepository.list({ status: 'published' })));
    } catch {
      this.error.set('Could not load services. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  updateKind(event: Event): void { this.updateFilter('kind', (event.target as HTMLSelectElement).value); }
  updateCity(event: Event): void { this.updateFilter('city', (event.target as HTMLSelectElement).value); }
  updateMinimumRating(event: Event): void { this.updateFilter('rating', (event.target as HTMLSelectElement).value); }
  updateSort(event: Event): void { this.updateFilter('sort', (event.target as HTMLSelectElement).value); }

  updateMaxPrice(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.updateFilter('maxPrice', value && Number(value) >= 0 ? value : '');
  }

  changePage(page: number): void {
    this.page.set(page);
    void this.updateQueryParams({ page: page === 1 ? null : String(page) });
  }

  private updateFilter(name: string, value: string): void {
    this.page.set(1);
    void this.updateQueryParams({ [name]: value || null, page: null });
  }

  private updateQueryParams(params: Record<string, string | null>): Promise<boolean> {
    return this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge' });
  }
}
