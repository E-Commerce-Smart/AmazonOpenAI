import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { FavoritesRepository } from '@data/repositories/favorites.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import type { CateringOffer } from '@data/models/catering-offer.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { sortCateringOffers, type CateringSort } from './catering-listing.logic';

const PAGE_SIZE = 12;
const READ_TIMEOUT_MS = 10000;

@Component({
  selector: 'app-catering-listing-page',
  imports: [RouterLink, DataStateComponent],
  template: `
<main class="v-container listing-page">
  <section class="v-hero" aria-labelledby="catering-title">
    <nav class="v-tabs" aria-label="Marketplace sections">
      <a routerLink="/venues">Venues</a>
      <a routerLink="/services">Services</a>
      <a routerLink="/catering" aria-current="page">Catering</a>
    </nav>
    <h1 id="catering-title">Menus for every guest list</h1>
    <form class="v-search" role="search" aria-label="Search catering" (submit)="$event.preventDefault()">
      <label>What
        <input type="search" [value]="search()" (input)="updateSearch($event)" placeholder="Buffet, desserts, coffee..." />
      </label>
      <label>Guests
        <input type="number" min="1" [value]="minimumGuests()" (change)="updateMinimumGuests($event)" placeholder="150" />
      </label>
      <label>Max price per person
        <input type="number" min="0" [value]="maxPrice()" (change)="updateMaxPrice($event)" placeholder="Any price" />
      </label>
      <button type="submit">Search</button>
    </form>
  </section>

  @if (favoriteMessage()) { <p class="favorite-message" role="status">{{ favoriteMessage() }}</p> }

  <div class="v-toolbar" role="group" aria-label="Catering types">
    <span class="v-count">{{ filteredOffers().length }} offers</span>
    @for (offerKind of kinds().slice(0, 5); track offerKind) {
      <button type="button" class="v-chip" [attr.aria-pressed]="kind() === offerKind" (click)="toggleKind(offerKind)">{{ offerKind }}</button>
    }
  </div>

  <details class="more-filters">
    <summary>More filters and sorting</summary>
    <div class="filters">
      <label class="v-field">Cuisine / catering type
        <select [value]="kind()" (change)="updateKind($event)">
          <option value="">All types</option>
          @for (offerKind of kinds(); track offerKind) { <option [value]="offerKind">{{ offerKind }}</option> }
        </select>
      </label>
      <label class="v-field">Dietary option
        <select [value]="dietaryTag()" (change)="updateDietaryTag($event)">
          <option value="">All dietary options</option>
          @for (tag of dietaryTags(); track tag) { <option [value]="tag">{{ tag }}</option> }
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

  <app-data-state [loading]="loading()" [error]="error()" [empty]="filteredOffers().length === 0" emptyTitle="No catering found" emptyMessage="Try changing your filters." (retry)="loadOffers()">
    <section class="v-grid" aria-label="Catering offers">
      @for (offer of pagedOffers(); track offer.id) {
        <article class="v-card">
          <div class="v-card-media">
            @if (offer.images?.[0]) { <img [src]="offer.images[0]" [alt]="offer.name" loading="lazy" /> }
            @else { <div class="v-placeholder" aria-hidden="true">Catering photo</div> }
            <span class="v-badge">{{ offer.kind }}</span>
            <button type="button" class="v-heart" [class.is-saved]="isFavorite(offer.id)" [attr.aria-pressed]="isFavorite(offer.id)" [attr.aria-label]="isFavorite(offer.id) ? 'Remove from favorites' : 'Add to favorites'" [disabled]="isSavingFavorite(offer.id)" (click)="toggleFavorite(offer.id)"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" /></svg></button>
          </div>
          <div class="v-card-body">
            <div class="name-row">
              <h2><a class="v-card-link" [routerLink]="['/catering', offer.id]">{{ offer.name }}</a></h2>
              @if (offer.rating.count > 0) { <span class="rating"><span aria-hidden="true">★</span> {{ offer.rating.average }}</span> }
              @else { <span class="rating-new">New</span> }
            </div>
            <p>{{ offer.company?.name || 'Catering provider' }} · min. {{ offer.minimumOrderGuests }} guests</p>
            <p class="v-price">{{ offer.pricePerPerson }} <small>per person</small></p>
          </div>
        </article>
      }
    </section>
    @if (filteredOffers().length > pageSize) {
      <nav class="v-pager" aria-label="Catering pages">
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
export class CateringListingPage {
  private readonly cateringRepository = inject(CateringRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesRepository);
  private readonly document = inject(DOCUMENT);
  private readonly guestStorageKey = 'marketplace-guest-catering-wishlist';

  readonly pageSize = PAGE_SIZE;
  readonly offers = signal<CateringOffer[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly search = signal('');
  readonly kind = signal('');
  readonly maxPrice = signal('');
  readonly minimumGuests = signal('');
  readonly dietaryTag = signal('');
  readonly sortBy = signal<CateringSort>('newest');
  readonly page = signal(1);
  readonly favoriteIds = signal<string[]>([]);
  readonly savingFavoriteIds = signal<string[]>([]);
  readonly favoriteMessage = signal('');
  readonly kinds = computed(() => [...new Set(this.offers().map((offer) => offer.kind))].sort());
  readonly dietaryTags = computed(() => [...new Set(this.offers().flatMap((offer) => this.offerDietaryTags(offer)))].sort());
  readonly filteredOffers = computed(() => this.offers().filter((offer) => {
    const search = this.search().trim().toLowerCase();
    if (search && ![offer.name, offer.description, offer.kind, offer.company?.name].filter(Boolean).join(' ').toLowerCase().includes(search)) return false;
    if (this.kind() && offer.kind !== this.kind()) return false;
    if (this.maxPrice() && offer.pricePerPerson > Number(this.maxPrice())) return false;
    if (this.minimumGuests() && offer.minimumOrderGuests < Number(this.minimumGuests())) return false;
    if (this.dietaryTag() && !this.offerDietaryTags(offer).includes(this.dietaryTag())) return false;
    return true;
  }));
  readonly sortedOffers = computed(() => sortCateringOffers(this.filteredOffers(), this.sortBy()));
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filteredOffers().length / PAGE_SIZE)));
  readonly pagedOffers = computed(() => this.sortedOffers().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE));

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      this.kind.set(params.get('kind') ?? '');
      this.search.set(params.get('search') ?? '');
      this.maxPrice.set(params.get('maxPrice') ?? '');
      this.minimumGuests.set(params.get('minimumGuests') ?? '');
      this.dietaryTag.set(params.get('dietaryTag') ?? '');
      const requestedSort = params.get('sort');
      this.sortBy.set(requestedSort === 'price' || requestedSort === 'rating' ? requestedSort : 'newest');
      this.page.set(Math.max(1, Number(params.get('page')) || 1));
    });
    void this.loadOffers();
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
        this.favorites.list({ userId: user.id, itemId, itemType: 'catering' }),
      );
      const ownRows = rows.filter(
        (row) => row.userId === user.id && row.itemId === itemId && row.itemType === 'catering',
      );

      if (wasSaved) {
        await Promise.all(ownRows.map((row) => firstValueFrom(this.favorites.delete(row.id))));
      } else if (!ownRows.length) {
        await firstValueFrom(this.favorites.create({ userId: user.id, itemId, itemType: 'catering' }));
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
      const rows = await firstValueFrom(this.favorites.list({ userId: user.id, itemType: 'catering' }));
      const savedIds = new Set(rows
        .filter((row) => row.userId === user.id && row.itemType === 'catering')
        .map((row) => row.itemId));
      for (const itemId of guestIds) {
        if (savedIds.has(itemId)) continue;
        await firstValueFrom(this.favorites.create({ userId: user.id, itemId, itemType: 'catering' }));
        savedIds.add(itemId);
      }
      this.favoriteIds.set([...savedIds]);
      this.writeGuestIds([]);
    } catch {
      this.favoriteMessage.set('Could not load your saved catering offers.');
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

  offerDietaryTags(offer: CateringOffer): string[] {
    return [...new Set((offer.menu ?? []).flatMap((menuItem) => menuItem.dietaryTags ?? []))];
  }

  async loadOffers(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try { this.offers.set(await firstValueFrom(this.cateringRepository.list({ status: 'published' }).pipe(timeout({ first: READ_TIMEOUT_MS })))); }
    catch { this.error.set('Could not load catering offers. Please try again.'); }
    finally { this.loading.set(false); }
  }

  updateKind(event: Event): void { this.updateFilter('kind', (event.target as HTMLSelectElement).value); }
  updateSearch(event: Event): void { this.updateFilter('search', (event.target as HTMLInputElement).value.trim()); }
  updateDietaryTag(event: Event): void { this.updateFilter('dietaryTag', (event.target as HTMLSelectElement).value); }
  updateMaxPrice(event: Event): void { this.updateFilter('maxPrice', this.nonNegativeValue(event)); }
  updateMinimumGuests(event: Event): void { this.updateFilter('minimumGuests', this.nonNegativeValue(event)); }
  updateSort(event: Event): void { this.updateFilter('sort', (event.target as HTMLSelectElement).value); }

  /** A quick filter chip: click once to filter, click again to clear. */
  toggleKind(value: string): void {
    this.updateFilter('kind', this.kind() === value ? '' : value);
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
}
