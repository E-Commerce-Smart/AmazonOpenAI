import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { FavoritesRepository } from '@data/repositories/favorites.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import type { Category } from '@data/models/category.model';
import type { Service } from '@data/models/service.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { filterServices } from './services-listing.logic';

const PAGE_SIZE = 12;
const READ_TIMEOUT_MS = 10000;
const SERVICE_KINDS: Service['kind'][] = ['planning', 'decoration', 'photography', 'technical', 'transport', 'other'];

@Component({
  selector: 'app-services-listing-page',
  imports: [RouterLink, DataStateComponent],
  template: `
<main class="v-container listing-page">
  <section class="v-hero" aria-labelledby="services-title">
    <nav class="v-tabs" aria-label="Marketplace sections">
      <a routerLink="/venues">Venues</a>
      <a routerLink="/services" aria-current="page">Services</a>
      <a routerLink="/catering">Catering</a>
    </nav>
    <h1 id="services-title">Book trusted event professionals</h1>
    <form class="v-search" role="search" aria-label="Search services" (submit)="$event.preventDefault()">
      <label>What
        <input type="search" [value]="search()" (input)="updateSearch($event)" placeholder="Photography, lighting, DJ..." />
      </label>
      <label>Where
        <select [value]="city()" (change)="updateCity($event)">
          <option value="">Anywhere</option>
          @for (serviceCity of cities(); track serviceCity) { <option [value]="serviceCity">{{ serviceCity }}</option> }
        </select>
      </label>
      <label>Max price
        <input type="number" min="0" [value]="maxPrice()" (change)="updateMaxPrice($event)" placeholder="Any price" />
      </label>
      <button type="submit">Search</button>
    </form>
  </section>

  @if (favoriteMessage()) { <p class="favorite-message" role="status">{{ favoriteMessage() }}</p> }

  <div class="v-toolbar" role="group" aria-label="Service types">
    <span class="v-count">{{ filteredServices().length }} services</span>
    @for (serviceKind of serviceKinds; track serviceKind) {
      <button type="button" class="v-chip" [attr.aria-pressed]="kind() === serviceKind" (click)="toggleKind(serviceKind)">{{ serviceKind }}</button>
    }
  </div>

  <details class="more-filters">
    <summary>More filters and sorting</summary>
    <div class="filters">
      <label class="v-field">Category
        <select [value]="categoryId()" (change)="updateCategory($event)">
          <option value="">All categories</option>
          @for (category of categoryOptions(); track category.id) { <option [value]="category.id">{{ category.name }}</option> }
        </select>
      </label>
      <label class="v-field">Minimum rating
        <select [value]="minimumRating()" (change)="updateMinimumRating($event)">
          <option value="0">Any rating</option>
          <option value="3">3 stars and up</option>
          <option value="4">4 stars and up</option>
          <option value="4.5">4.5 stars and up</option>
        </select>
      </label>
      <label class="v-field">Sort by
        <select [value]="sortBy()" (change)="updateSort($event)">
          <option value="newest">Newest first</option>
          <option value="price">Price</option>
          <option value="rating">Rating</option>
        </select>
      </label>
    </div>
  </details>

  <app-data-state [loading]="loading()" [error]="error()" [empty]="filteredServices().length === 0" emptyTitle="No services found" emptyMessage="Try changing your filters." (retry)="loadServices()">
    <section class="v-grid" aria-label="Available services">
      @for (service of pagedServices(); track service.id) {
        <article class="v-card">
          <div class="v-card-media">
            @if (service.images?.[0]; as imageUrl) { <img [src]="imageUrl" [alt]="service.name" loading="lazy" /> }
            @else { <div class="v-placeholder" aria-hidden="true">Service photo</div> }
            <span class="v-badge">{{ service.kind }}</span>
            <button type="button" class="v-heart" [class.is-saved]="isFavorite(service.id)" [attr.aria-pressed]="isFavorite(service.id)" [attr.aria-label]="isFavorite(service.id) ? 'Remove from favorites' : 'Add to favorites'" [disabled]="isSavingFavorite(service.id)" (click)="toggleFavorite(service.id)"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" /></svg></button>
          </div>
          <div class="v-card-body">
            <div class="name-row">
              <h2><a class="v-card-link" [routerLink]="['/services', service.id]">{{ service.name }}</a></h2>
              @if ((service.rating?.count ?? 0) > 0) { <span class="rating"><span aria-hidden="true">★</span> {{ service.rating?.average }}</span> }
              @else { <span class="rating-new">New</span> }
            </div>
            <p>{{ service.company?.name || 'Service provider' }} · {{ service.coveredLocations?.[0] || 'Location varies' }}</p>
            <p class="v-price"><small>From</small> {{ service.pricing.basePrice }} {{ service.pricing.currency }}</p>
          </div>
        </article>
      }
    </section>
    @if (filteredServices().length > pageSize) {
      <nav class="v-pager" aria-label="Service pages">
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
    .listing-page { padding-block: .6rem 4rem; }
    .favorite-message { margin: .8rem 0 0; color: var(--c-accent); }
    .name-row { display: flex; align-items: baseline; justify-content: space-between; gap: .8rem; }
    .name-row a { color: inherit; text-decoration: none; }
    .rating { color: var(--c-text); font-size: var(--fs-sm); font-weight: 700; white-space: nowrap; }
    .rating span { color: var(--c-star); }
    .rating-new { color: var(--c-muted); font-size: var(--fs-sm); }
    .more-filters { margin-block-end: 1.4rem; }
    .more-filters summary { inline-size: fit-content; color: var(--c-heading); font-size: var(--fs-sm); font-weight: 800; cursor: pointer; }
    .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 1rem; margin-block-start: 1rem; padding: 1.2rem; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); }
    .v-heart:disabled { cursor: wait; opacity: .72; }
    .v-card-body .meta { color: var(--c-muted); font-size: var(--fs-sm); }
  `,
})
export class ServicesListingPage {
  private readonly servicesRepository = inject(ServicesRepository);
  private readonly categoriesRepository = inject(CategoriesRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesRepository);
  private readonly document = inject(DOCUMENT);
  private readonly guestStorageKey = 'marketplace-guest-service-wishlist';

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
  readonly favoriteIds = signal<string[]>([]);
  readonly savingFavoriteIds = signal<string[]>([]);
  readonly favoriteMessage = signal('');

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
    void this.loadFavoriteIds();
  }

  isFavorite(itemId: string): boolean {
    return this.favoriteIds().includes(itemId);
  }

  isSavingFavorite(itemId: string): boolean {
    return this.savingFavoriteIds().includes(itemId);
  }

  async toggleFavorite(itemId: string): Promise<void> {
    if (this.isSavingFavorite(itemId)) return;
    this.savingFavoriteIds.update((ids) => [...ids, itemId]);
    let previousState: boolean | null = null;

    try {
      await this.auth.whenReady();
      const user = this.auth.profile();
      if (!user) {
        const guestIds = this.isFavorite(itemId)
          ? this.favoriteIds().filter((id) => id !== itemId)
          : [...this.favoriteIds(), itemId];
        this.favoriteIds.set(guestIds);
        this.writeGuestIds(guestIds);
        this.favoriteMessage.set(guestIds.includes(itemId) ? 'Added to favorites.' : 'Removed from favorites.');
        return;
      }

      previousState = this.isFavorite(itemId);
      this.favoriteIds.update((ids) =>
        previousState ? ids.filter((id) => id !== itemId) : [...ids, itemId],
      );
      const rows = await firstValueFrom(
        this.favorites.list({ userId: user.id, itemId, itemType: 'service' }),
      );
      const ownRows = rows.filter(
        (row) => row.userId === user.id && row.itemId === itemId && row.itemType === 'service',
      );

      if (previousState) {
        await Promise.all(ownRows.map((row) => firstValueFrom(this.favorites.delete(row.id))));
      } else if (!ownRows.length) {
        await firstValueFrom(
          this.favorites.create({ userId: user.id, itemId, itemType: 'service' }),
        );
      }
      this.favoriteMessage.set(previousState ? 'Removed from favorites.' : 'Added to favorites.');
    } catch {
      if (previousState !== null) {
        this.favoriteIds.update((ids) =>
          previousState ? [...ids, itemId] : ids.filter((id) => id !== itemId),
        );
      }
      this.favoriteMessage.set('Could not update favorites. Please try again.');
    } finally {
      this.savingFavoriteIds.update((ids) => ids.filter((id) => id !== itemId));
    }
  }

  private async loadFavoriteIds(): Promise<void> {
    await this.auth.whenReady();
    const user = this.auth.profile();
    const guestIds = this.readGuestIds();
    if (!user) {
      this.favoriteIds.set(guestIds);
      return;
    }

    try {
      const rows = await firstValueFrom(this.favorites.list({ userId: user.id, itemType: 'service' }));
      const savedIds = new Set(rows
        .filter((row) => row.userId === user.id && row.itemType === 'service')
        .map((row) => row.itemId));
      for (const itemId of guestIds) {
        if (savedIds.has(itemId)) continue;
        await firstValueFrom(this.favorites.create({ userId: user.id, itemId, itemType: 'service' }));
        savedIds.add(itemId);
      }
      this.favoriteIds.set([...savedIds]);
      this.writeGuestIds([]);
    } catch {
      this.favoriteMessage.set('Could not load your saved services.');
    }
  }

  private readGuestIds(): string[] {
    try {
      const data: unknown = JSON.parse(
        this.document.defaultView?.localStorage.getItem(this.guestStorageKey) ?? '[]',
      );
      if (!Array.isArray(data)) return [];
      return [...new Set(data.filter((id): id is string => typeof id === 'string' && !!id))];
    } catch {
      return [];
    }
  }

  private writeGuestIds(ids: string[]): void {
    try {
      this.document.defaultView?.localStorage.setItem(this.guestStorageKey, JSON.stringify(ids));
    } catch {
      // Browser storage may be unavailable; keep the current page state.
    }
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

  /** A quick filter chip: click once to filter, click again to clear. */
  toggleKind(value: string): void {
    this.updateFilter('kind', this.kind() === value ? '' : value);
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
