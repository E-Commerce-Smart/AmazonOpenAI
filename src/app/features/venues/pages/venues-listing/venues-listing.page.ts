import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { FavoritesRepository } from '@data/repositories/favorites.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import type { Venue } from '@data/models/venue.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { sortVenues, type VenueSort } from './venues-listing.logic';

const PAGE_SIZE = 12;
const READ_TIMEOUT_MS = 10000;

@Component({
  selector: 'app-venues-listing-page',
  imports: [RouterLink, DataStateComponent],
  template: `
<main class="v-container venues-page">
  <section class="v-hero" aria-labelledby="venues-title">
    <nav class="v-tabs" aria-label="Marketplace sections">
      <a routerLink="/venues" aria-current="page">Venues</a>
      <a routerLink="/services">Services</a>
      <a routerLink="/catering">Catering</a>
    </nav>
    <h1 id="venues-title">Find a space that fits your gathering</h1>
    <form class="v-search" role="search" aria-label="Search venues" (submit)="$event.preventDefault()">
      <label>Where
        <input type="search" [value]="search()" (input)="updateSearch($event)" placeholder="Amman, Dead Sea..." />
      </label>
      <label>Date
        <input type="date" [value]="date()" (change)="updateDate($event)" [min]="today" />
      </label>
      <label>Guests
        <input type="number" min="1" [value]="capacity()" (change)="updateCapacity($event)" placeholder="150" />
      </label>
      <button type="submit">Search</button>
    </form>
  </section>

  @if (favoriteMessage()) { <p class="favorite-message" role="status">{{ favoriteMessage() }}</p> }

  <div class="v-toolbar" role="group" aria-label="Venue filters">
    <span class="v-count">{{ filteredVenues().length }} venues</span>
    @for (venueEventType of eventTypes().slice(0, 4); track venueEventType) {
      <button type="button" class="v-chip" [attr.aria-pressed]="eventType() === venueEventType" (click)="toggleChip('eventType', venueEventType)">{{ venueEventType }}</button>
    }
    @for (venueAmenity of amenities().slice(0, 2); track venueAmenity) {
      <button type="button" class="v-chip" [attr.aria-pressed]="amenity() === venueAmenity" (click)="toggleChip('amenity', venueAmenity)">{{ venueAmenity }}</button>
    }
  </div>

  <details class="more-filters">
    <summary>More filters and sorting</summary>
    <div class="filters">
      <label class="v-field">City
        <select [value]="city()" (change)="updateCity($event)">
          <option value="">All cities</option>
          @for (venueCity of cities(); track venueCity) { <option [value]="venueCity">{{ venueCity }}</option> }
        </select>
      </label>
      <label class="v-field">Maximum price
        <input type="number" min="0" [value]="maxPrice()" (change)="updateMaxPrice($event)" placeholder="Any price" />
      </label>
      <label class="v-field">Event type
        <select [value]="eventType()" (change)="updateEventType($event)">
          <option value="">All event types</option>
          @for (venueEventType of eventTypes(); track venueEventType) { <option [value]="venueEventType">{{ venueEventType }}</option> }
        </select>
      </label>
      <label class="v-field">Amenity
        <select [value]="amenity()" (change)="updateAmenity($event)">
          <option value="">All amenities</option>
          @for (venueAmenity of amenities(); track venueAmenity) { <option [value]="venueAmenity">{{ venueAmenity }}</option> }
        </select>
      </label>
      <label class="v-field">Sort by
        <select [value]="sortBy()" (change)="updateSort($event)">
          <option value="newest">Newest first</option>
          <option value="price">Price</option><option value="rating">Rating</option>
        </select>
      </label>
    </div>
  </details>

  <app-data-state [loading]="loading()" [error]="error()" [empty]="filteredVenues().length === 0" emptyTitle="No venues found" emptyMessage="Try changing your filters." (retry)="loadVenues()">
    <section class="v-grid" aria-label="Available venues">
      @for (venue of pagedVenues(); track venue.id) {
        <article class="v-card">
          <div class="v-card-media">
            @if (venue.images?.[0]) { <img [src]="venue.images[0]" [alt]="venue.name" loading="lazy" /> }
            @else { <div class="v-placeholder" aria-hidden="true">Venue photo</div> }
            @if (venue.eventTypes?.[0]; as badge) { <span class="v-badge">{{ badge }}</span> }
            <button
              type="button"
              class="v-heart"
              [class.is-saved]="isFavorite(venue.id)"
              [attr.aria-pressed]="isFavorite(venue.id)"
              [attr.aria-label]="isFavorite(venue.id) ? 'Remove from favorites' : 'Add to favorites'"
              [disabled]="isSavingFavorite(venue.id)"
              (click)="toggleFavorite(venue.id)"
            ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" /></svg></button>
          </div>
          <div class="v-card-body">
            <div class="name-row">
              <h2><a class="v-card-link" [routerLink]="['/venues', venue.id]">{{ venue.name }}</a></h2>
              @if (venue.rating.count > 0) { <span class="rating"><span aria-hidden="true">★</span> {{ venue.rating.average }}</span> }
              @else { <span class="rating-new">New</span> }
            </div>
            <p>{{ venue.location.city }} · {{ venue.capacity.min }} – {{ venue.capacity.max }} guests</p>
            <p class="v-price">{{ venue.pricing.price }} {{ venue.pricing.currency }} <small>/ {{ venue.pricing.model }}</small></p>
          </div>
        </article>
      }
    </section>
    @if (filteredVenues().length > pageSize) {
      <nav class="v-pager" aria-label="Venue pages">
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
    .venues-page { padding-block: .6rem 4rem; }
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
  `,
})
export class VenuesListingPage {
  private readonly venueRepository = inject(VenuesRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesRepository);
  private readonly document = inject(DOCUMENT);
  private readonly guestStorageKey = 'marketplace-guest-venue-wishlist';

  readonly pageSize = PAGE_SIZE;
  readonly venues = signal<Venue[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly search = signal('');
  readonly city = signal('');
  readonly capacity = signal('');
  readonly maxPrice = signal('');
  readonly eventType = signal('');
  readonly amenity = signal('');
  readonly date = signal('');
  readonly sortBy = signal<VenueSort>('newest');
  readonly page = signal(1);
  readonly favoriteIds = signal<string[]>([]);
  readonly savingFavoriteIds = signal<string[]>([]);
  readonly favoriteMessage = signal('');
  readonly today = this.formatDate(new Date());

  readonly cities = computed(() => [...new Set(this.venues().map((venue) => venue.location.city))].sort());
  readonly eventTypes = computed(() => [...new Set(this.venues().flatMap((venue) => venue.eventTypes ?? []))].sort());
  readonly amenities = computed(() => [...new Set(this.venues().flatMap((venue) => venue.amenities ?? []))].sort());
  readonly filteredVenues = computed(() => {
    const minimumCapacity = Number(this.capacity());
    const maximumPrice = Number(this.maxPrice());
    const filtered = this.venues().filter((venue) => {
      if (this.city() && venue.location.city !== this.city()) return false;
      const search = this.search().trim().toLowerCase();
      if (search && ![venue.name, venue.description, venue.company?.name, venue.location.city, venue.location.address].filter(Boolean).join(' ').toLowerCase().includes(search)) return false;
      if (this.capacity() && venue.capacity.max < minimumCapacity) return false;
      if (this.maxPrice() && venue.pricing.price > maximumPrice) return false;
      if (this.eventType() && !(venue.eventTypes ?? []).includes(this.eventType())) return false;
      if (this.amenity() && !(venue.amenities ?? []).includes(this.amenity())) return false;
      if (this.date()) {
        if (venue.availability.blockedDates?.includes(this.date())) return false;
        if (this.date() < venue.availability.from || this.date() > venue.availability.to) return false;
      }
      return true;
    });
    return sortVenues(filtered, this.sortBy());
  });
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filteredVenues().length / PAGE_SIZE)));
  readonly pagedVenues = computed(() => this.filteredVenues().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE));

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      this.city.set(params.get('city') ?? '');
      this.search.set(params.get('search') ?? '');
      this.capacity.set(params.get('capacity') ?? '');
      this.maxPrice.set(params.get('maxPrice') ?? '');
      this.eventType.set(params.get('eventType') ?? '');
      this.amenity.set(params.get('amenity') ?? '');
      this.date.set(params.get('date') ?? '');
      const requestedSort = params.get('sort');
      this.sortBy.set(requestedSort === 'price' || requestedSort === 'rating' ? requestedSort : 'newest');
      this.page.set(Math.max(1, Number(params.get('page')) || 1));
    });
    void this.loadVenues();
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
      const wasSaved = previousState;
      this.favoriteIds.update((ids) =>
        wasSaved ? ids.filter((id) => id !== itemId) : [...ids, itemId],
      );
      const rows = await firstValueFrom(
        this.favorites.list({ userId: user.id, itemId, itemType: 'venue' }),
      );
      const ownRows = rows.filter(
        (row) => row.userId === user.id && row.itemId === itemId && row.itemType === 'venue',
      );

      if (wasSaved) {
        await Promise.all(ownRows.map((row) => firstValueFrom(this.favorites.delete(row.id))));
      } else if (!ownRows.length) {
        await firstValueFrom(this.favorites.create({ userId: user.id, itemId, itemType: 'venue' }));
      }
      this.favoriteMessage.set(wasSaved ? 'Removed from favorites.' : 'Added to favorites.');
    } catch {
      if (previousState !== null) {
        const wasSaved = previousState;
        this.favoriteIds.update((ids) =>
          wasSaved ? [...ids, itemId] : ids.filter((id) => id !== itemId),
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
      const rows = await firstValueFrom(this.favorites.list({ userId: user.id, itemType: 'venue' }));
      const savedIds = new Set(rows
        .filter((row) => row.userId === user.id && row.itemType === 'venue')
        .map((row) => row.itemId));
      for (const itemId of guestIds) {
        if (savedIds.has(itemId)) continue;
        await firstValueFrom(this.favorites.create({ userId: user.id, itemId, itemType: 'venue' }));
        savedIds.add(itemId);
      }
      this.favoriteIds.set([...savedIds]);
      this.writeGuestIds([]);
    } catch {
      this.favoriteMessage.set('Could not load your saved venues.');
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

  async loadVenues(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try { this.venues.set(await firstValueFrom(this.venueRepository.list({ status: 'published' }).pipe(timeout({ first: READ_TIMEOUT_MS })))); }
    catch { this.error.set('Could not load venues. Please try again.'); }
    finally { this.loading.set(false); }
  }

  updateCity(event: Event): void { this.updateFilter('city', (event.target as HTMLSelectElement).value); }
  updateSearch(event: Event): void { this.updateFilter('search', (event.target as HTMLInputElement).value.trim()); }
  updateCapacity(event: Event): void { this.updateFilter('capacity', this.nonNegativeValue(event)); }
  updateMaxPrice(event: Event): void { this.updateFilter('maxPrice', this.nonNegativeValue(event)); }
  updateEventType(event: Event): void { this.updateFilter('eventType', (event.target as HTMLSelectElement).value); }
  updateAmenity(event: Event): void { this.updateFilter('amenity', (event.target as HTMLSelectElement).value); }
  updateDate(event: Event): void { this.updateFilter('date', (event.target as HTMLInputElement).value); }
  updateSort(event: Event): void { this.updateFilter('sort', (event.target as HTMLSelectElement).value); }

  /** A quick filter chip: click once to filter, click again to clear. */
  toggleChip(name: 'eventType' | 'amenity', value: string): void {
    const current = name === 'eventType' ? this.eventType() : this.amenity();
    this.updateFilter(name, current === value ? '' : value);
  }

  changePage(page: number): void {
    this.page.set(page);
    void this.updateQuery({ page: page === 1 ? null : String(page) });
  }

  private nonNegativeValue(event: Event): string {
    const value = (event.target as HTMLInputElement).value;
    return value && Number(value) >= 0 ? value : '';
  }

  private updateFilter(name: string, value: string): void {
    this.page.set(1);
    void this.updateQuery({ [name]: value || null, page: null });
  }

  private updateQuery(params: Record<string, string | null>): Promise<boolean> {
    return this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge' });
  }

  private formatDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
