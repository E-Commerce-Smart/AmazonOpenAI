import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import type { Category } from '@data/models/category.model';
import type { Service } from '@data/models/service.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import { filterServices } from './services-listing.logic';

const PAGE_SIZE = 12;
const READ_TIMEOUT_MS = 10000;
const SERVICE_KINDS: Service['kind'][] = ['planning', 'decoration', 'photography', 'technical', 'transport', 'other'];

@Component({
  selector: 'app-services-listing-page',
  imports: [RouterLink, DataStateComponent, PageHeaderComponent],
  template: `
    <main class="services-page">
      <app-page-header title="Event services" subtitle="Find trusted services for your event." />

      <section class="filters" aria-label="Filter services">
        <label>Search services
          <input type="search" [value]="search()" (input)="updateSearch($event)" placeholder="Name, provider, or description" />
        </label>
        <label>Service type
          <select [value]="kind()" (change)="updateKind($event)">
            <option value="">All types</option>
            @for (serviceKind of serviceKinds; track serviceKind) {
              <option [value]="serviceKind">{{ serviceKind }}</option>
            }
          </select>
        </label>
        <label>Category
          <select [value]="categoryId()" (change)="updateCategory($event)">
            <option value="">All categories</option>
            @for (category of categoryOptions(); track category.id) {
              <option [value]="category.id">{{ category.name }}</option>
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
            <option value="newest">Newest first</option>
            <option value="price">Price</option>
            <option value="rating">Rating</option>
          </select>
        </label>
      </section>

      <app-data-state [loading]="loading()" [error]="error()" [empty]="filteredServices().length === 0" emptyTitle="No services found" emptyMessage="Try changing your filters." (retry)="loadServices()">
        <section class="service-grid" aria-label="Available services">
          @for (service of pagedServices(); track service.id) {
            <article class="service-card">
              @if (service.images?.[0]; as imageUrl) {
                <img [src]="imageUrl" [alt]="service.name" loading="lazy" />
              } @else {
                <div class="image-placeholder" aria-hidden="true">Service</div>
              }
              <div class="card-content">
                <p class="eyebrow">{{ service.kind }} · {{ service.coveredLocations?.[0] || 'Location varies' }}</p>
                <h2>{{ service.name }}</h2>
                @if (service.company?.name) { <p>{{ service.company.name }}</p> }
                <p class="category-name">{{ categoryName(service) }}</p>
                <p class="description">{{ service.description }}</p>
                <div class="card-meta">
                  <span>From {{ service.pricing.basePrice }} {{ service.pricing.currency }}</span>
                  <span aria-label="Rating">★ {{ service.rating?.average ?? 0 }} ({{ service.rating?.count ?? 0 }})</span>
                </div>
                <p class="availability">{{ availabilityLabel(service) }}</p>
                <div class="card-action"><a class="details-link" [routerLink]="['/services', service.id]">View service</a></div>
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
    :host :is(h1,h2,h3) { color:#241b24; font-family:Georgia,'Times New Roman',serif; }
    :host :is(input,select,textarea) { border-color:#e3d8d0; border-radius:.65rem; background:#fffaf4; color:#261b23; }
    :host .filters { border-color:#e3d8d0; border-radius:.85rem; background:#fffaf4; }
    :host .service-grid { align-items:stretch; }
    :host .service-card { display:flex; height:100%; flex-direction:column; border-color:#e3d8d0; border-radius:1rem; background:#fffaf4; box-shadow:0 5px 18px rgb(36 27 36 / .1); }
    :host .card-content { display:flex; flex:1; flex-direction:column; }
    :host .card-action { margin-top:auto; padding-top:1rem; }
    :host .details-link { display:flex; width:100%; min-height:2.8rem; align-items:center; justify-content:center; border:0; border-radius:.55rem; background-color:#60344E!important; color:#FFFAF4!important; }
    :host .details-link:hover { background-color:#F4BE82!important; color:#241B24!important; }
    :host .service-card { border-radius:1rem!important; background:#fffaf4!important; box-shadow:0 5px 18px rgb(38 27 35 / .1); }
    :host .service-card h2 { color:#241b24!important; font-family:Georgia,'Times New Roman',serif; font-size:1.45rem; }
    :host .details-link { background:#60344e!important; color:#fffaf4!important; border-radius:.55rem; text-decoration:none; }
    :host .details-link:hover { background:#f4be82!important; color:#241b24!important; }
    :host { display:block; background:var(--c-bg); color:var(--c-text); --c-bg:#faf5ee; --c-surface:#fffaf4; --c-text:#261b23; --c-muted:#62525d; --c-border:#e3d8d0; --c-accent:#60344e; --c-accent-soft:#f3e6ee; --c-on-accent:#fff7ec; }
    :host { display: block; }
    .services-page { width: min(100% - 2rem, 76rem); margin-inline: auto; padding-block: var(--space-5); }
    .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: var(--space-3); margin-block: var(--space-4); padding: var(--space-4); background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius); }
    label { display: grid; gap: var(--space-1); font-weight: 600; }
    select, input { min-width: 0; padding: var(--space-2); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; }
    .service-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr)); gap: var(--space-4); }
    .service-grid { align-items: stretch; }
    .service-card { overflow: hidden; border: 1px solid var(--c-border); border-radius: 1rem; background: var(--c-surface); box-shadow: 0 5px 18px rgb(38 27 35 / .08); transition: transform 180ms ease, box-shadow 180ms ease; }
    .service-card { display:flex; flex-direction:column; height:100%; }
    .service-card:hover { transform: translateY(-3px); box-shadow: 0 10px 26px rgb(38 27 35 / .14); }
    .service-card img, .image-placeholder { display:block; width: 100%; height: 12rem; object-fit: cover; background: #d8c0ad; }
    .image-placeholder { display: grid; place-items: center; color: var(--c-muted); }
    .card-content { display: flex; flex:1; flex-direction:column; gap: var(--space-2); padding: var(--space-3); background: linear-gradient(180deg, #fffaf4, #f7eee7); }
    .card-content h2, .card-content p { margin: 0; }
    .card-content h2 { color: #241b24; font-family: Georgia, 'Times New Roman', serif; font-size: 1.35rem; line-height: 1.25; }
    .eyebrow { color: var(--c-muted); text-transform: capitalize; }
    .category-name { color:var(--c-accent); font-weight:700; }
    .description { display:-webkit-box; overflow:hidden; -webkit-box-orient:vertical; -webkit-line-clamp:3; }
    .availability { color:var(--c-muted); font-size:.9rem; }
    .card-meta { display: flex; justify-content: space-between; gap: var(--space-2); font-weight: 600; }
    .details-link { display:inline-flex; justify-content:center; padding:.65rem .9rem; border:1px solid #60344e; border-radius:.55rem; background:#60344e; color:#fffaf4; font-family: Georgia, 'Times New Roman', serif; font-weight:700; text-decoration:none; transition:background 180ms ease, color 180ms ease; }
    .card-action { display:flex; margin-top:auto; padding-top:var(--space-2); }
    .card-action .details-link { width:100%; min-height:2.75rem; align-items:center; }
    .details-link:hover { background:#f4be82; border-color:#f4be82; color:#241b24; }
    .pagination { display: flex; justify-content: center; align-items: center; gap: var(--space-3); margin-block-start: var(--space-5); }
    .pagination button { padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; cursor: pointer; }
    .pagination button:disabled { opacity: .55; cursor: not-allowed; }
  `,
})
export class ServicesListingPage {
  private readonly servicesRepository = inject(ServicesRepository);
  private readonly categoriesRepository = inject(CategoriesRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly serviceKinds = SERVICE_KINDS;
  readonly pageSize = PAGE_SIZE;
  readonly services = signal<Service[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly kind = signal('');
  readonly categoryId = signal('');
  readonly search = signal('');
  readonly city = signal('');
  readonly maxPrice = signal('');
  readonly minimumRating = signal('0');
  readonly sortBy = signal<'newest' | 'price' | 'rating'>('newest');
  readonly page = signal(1);

  readonly cities = computed(() => [...new Set(this.services().flatMap((service) => service.coveredLocations ?? []))].sort());
  readonly categoryOptions = computed(() => {
    const activeCategories = this.categories().filter((category) => category.type === 'service' && category.isActive);
    const categoryById = new Map(activeCategories.map((category) => [category.id, category.name]));
    const options = new Map<string, string>();
    for (const service of this.services()) {
      if (!service.categoryId) continue;
      options.set(service.categoryId, categoryById.get(service.categoryId) ?? service.kind);
    }
    return [...options.entries()].map(([id, name]) => ({ id, name })).sort((first, second) => first.name.localeCompare(second.name));
  });
  readonly filteredServices = computed(() => filterServices(this.services(), {
    search: this.search(),
    kind: this.kind(),
    categoryId: this.categoryId(),
    city: this.city(),
    maxPrice: this.maxPrice(),
    minimumRating: this.minimumRating(),
    sortBy: this.sortBy(),
  }));
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filteredServices().length / PAGE_SIZE)));
  readonly pagedServices = computed(() => {
    const start = (this.page() - 1) * PAGE_SIZE;
    return this.filteredServices().slice(start, start + PAGE_SIZE);
  });

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      this.kind.set(params.get('kind') ?? '');
      this.categoryId.set(params.get('category') ?? '');
      this.search.set(params.get('search') ?? '');
      this.city.set(params.get('city') ?? '');
      this.maxPrice.set(params.get('maxPrice') ?? '');
      this.minimumRating.set(params.get('rating') ?? '0');
      const requestedSort = params.get('sort');
      this.sortBy.set(requestedSort === 'price' || requestedSort === 'rating' ? requestedSort : 'newest');
      this.page.set(Math.max(1, Number(params.get('page')) || 1));
    });
    void this.loadServices();
  }

  async loadServices(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const [services, categories] = await Promise.all([
        firstValueFrom(this.servicesRepository.list({ status: 'published' }).pipe(timeout({ first: READ_TIMEOUT_MS }))),
        firstValueFrom(this.categoriesRepository.list({ type: 'service', isActive: true }).pipe(timeout({ first: READ_TIMEOUT_MS }))).catch(() => []),
      ]);
      this.services.set(services);
      this.categories.set(categories);
    } catch {
      this.error.set('Could not load services. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  updateKind(event: Event): void { this.updateFilter('kind', (event.target as HTMLSelectElement).value); }
  updateCategory(event: Event): void { this.updateFilter('category', (event.target as HTMLSelectElement).value); }
  updateSearch(event: Event): void { this.updateFilter('search', (event.target as HTMLInputElement).value); }
  updateCity(event: Event): void { this.updateFilter('city', (event.target as HTMLSelectElement).value); }
  updateMinimumRating(event: Event): void { this.updateFilter('rating', (event.target as HTMLSelectElement).value); }
  updateSort(event: Event): void { this.updateFilter('sort', (event.target as HTMLSelectElement).value); }

  updateMaxPrice(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.updateFilter('maxPrice', value && Number(value) >= 0 ? value : '');
  }

  categoryName(service: Service): string {
    return this.categoryOptions().find((category) => category.id === service.categoryId)?.name ?? service.kind;
  }

  availabilityLabel(service: Service): string {
    const availability = service.availability;
    if (!availability?.from || !availability.to) return 'Ask provider about availability';
    const today = new Date().toISOString().slice(0, 10);
    const isWithinDateRange = today >= availability.from && today <= availability.to;
    const isBlockedToday = (availability.blockedDates ?? []).includes(today);
    return isWithinDateRange && !isBlockedToday ? 'Available today' : 'Check available dates';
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
