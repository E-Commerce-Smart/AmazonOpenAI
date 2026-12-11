import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { FavoritesRepository } from '@data/repositories/favorites.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import type { CateringOffer } from '@data/models/catering-offer.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import { sortCateringOffers, type CateringSort } from './catering-listing.logic';

const PAGE_SIZE = 12;
const READ_TIMEOUT_MS = 10000;

@Component({
  selector: 'app-catering-listing-page',
  imports: [RouterLink, DataStateComponent, PageHeaderComponent],
  template: `
    <main class="catering-page">
      <app-page-header title="Catering" subtitle="Explore menus and food services for your event." />
      @if (favoriteMessage()) { <p class="favorite-message" role="status">{{ favoriteMessage() }}</p> }
      <section class="filters" aria-label="Filter catering">
        <label>Search catering
          <input type="search" [value]="search()" (input)="updateSearch($event)" placeholder="Name, provider, or description" />
        </label>
        <label>Cuisine / catering type
          <select [value]="kind()" (change)="updateKind($event)">
            <option value="">All types</option>
            @for (offerKind of kinds(); track offerKind) { <option [value]="offerKind">{{ offerKind }}</option> }
          </select>
        </label>
        <label>Maximum price per person
          <input type="number" min="0" [value]="maxPrice()" (change)="updateMaxPrice($event)" placeholder="Any price" />
        </label>
        <label>Minimum guests
          <input type="number" min="1" [value]="minimumGuests()" (change)="updateMinimumGuests($event)" placeholder="Any guest count" />
        </label>
        <label>Dietary option
          <select [value]="dietaryTag()" (change)="updateDietaryTag($event)">
            <option value="">All dietary options</option>
            @for (tag of dietaryTags(); track tag) { <option [value]="tag">{{ tag }}</option> }
          </select>
        </label>
        <label>Sort by
          <select [value]="sortBy()" (change)="updateSort($event)">
            <option value="newest">Newest first</option>
            <option value="price">Price</option><option value="rating">Rating</option>
          </select>
        </label>
      </section>

      <app-data-state [loading]="loading()" [error]="error()" [empty]="filteredOffers().length === 0" emptyTitle="No catering found" emptyMessage="Try changing your filters." (retry)="loadOffers()">
        <section class="offer-grid" aria-label="Catering offers">
          @for (offer of pagedOffers(); track offer.id) {
            <article class="offer-card">
              <div class="card-image">
                @if (offer.images?.[0]) { <img [src]="offer.images[0]" [alt]="offer.name" loading="lazy" /> }
                @else { <div class="image-placeholder" aria-hidden="true">Catering</div> }
                <button
                  type="button"
                  class="wishlist-heart"
                  [class.is-saved]="isFavorite(offer.id)"
                  [attr.aria-pressed]="isFavorite(offer.id)"
                  [attr.aria-label]="isFavorite(offer.id) ? 'Remove from favorites' : 'Add to favorites'"
                  [disabled]="isSavingFavorite(offer.id)"
                  (click)="toggleFavorite(offer.id)"
                ><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z" /></svg></button>
              </div>
              <div class="offer-content">
                <p class="eyebrow">{{ offer.kind }} · {{ offer.company?.name || 'Catering provider' }}</p>
                <h2>{{ offer.name }}</h2>
                <p>{{ offer.description }}</p>
                <p class="price">{{ offer.pricePerPerson }} per person · minimum {{ offer.minimumOrderGuests }} guests</p>
                <p>★ {{ offer.rating.average }} ({{ offer.rating.count }})</p>
                <ul class="tag-list">
                  @for (tag of offerDietaryTags(offer); track tag) { <li>{{ tag }}</li> }
                </ul>
                <div class="card-action"><a class="details-link" [routerLink]="['/catering', offer.id]">View offer</a></div>
              </div>
            </article>
          }
        </section>
        @if (filteredOffers().length > pageSize) {
          <nav class="pagination" aria-label="Catering pages">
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
    :host .offer-grid { align-items:stretch; }
    :host .offer-card { display:flex; height:100%; flex-direction:column; border-color:#e3d8d0; border-radius:1rem; background:#fffaf4; box-shadow:0 5px 18px rgb(36 27 36 / .1); }
    :host .offer-content { display:flex; flex:1; flex-direction:column; }
    :host .card-action { margin-top:auto; padding-top:1rem; }
    :host .details-link { display:flex; width:100%; min-height:2.8rem; align-items:center; justify-content:center; border:0; border-radius:.55rem; background-color:#60344E!important; color:#FFFAF4!important; }
    :host .details-link:hover { background-color:#F4BE82!important; color:#241B24!important; }
    :host .offer-card { border-radius:1rem!important; background:#fffaf4!important; box-shadow:0 5px 18px rgb(38 27 35 / .1); }
    :host .offer-card h2 { color:#241b24!important; font-family:Georgia,'Times New Roman',serif; font-size:1.45rem; }
    :host .offer-card a { display:flex; justify-content:center; margin-block-start:.5rem; padding:.65rem .9rem; border:1px solid #60344E; border-radius:.55rem; background-color:#60344E!important; color:#FFFAF4!important; font-family:Georgia,'Times New Roman',serif; font-weight:700; text-decoration:none; transition:background-color 180ms ease,color 180ms ease; }
    :host .offer-card a:hover { border-color:#F4BE82!important; background-color:#F4BE82!important; color:#241B24!important; }
    :host { --radius:1rem; --shadow:0 5px 18px rgb(38 27 35 / .08); }
    :host :is(h1,h2,h3) { color:#241b24; font-family:Georgia,'Times New Roman',serif; }
    .offer-card { border-radius:1rem; box-shadow:0 5px 18px rgb(38 27 35 / .08); transition:transform 180ms ease,box-shadow 180ms ease; }
    .offer-card:hover { transform:translateY(-3px); box-shadow:0 10px 26px rgb(38 27 35 / .14); }
    .offer-card h2 { color:#241b24; font-family:Georgia,'Times New Roman',serif; }
    :host { display:block; background:var(--c-bg); color:var(--c-text); --c-bg:#faf5ee; --c-surface:#fffaf4; --c-text:#261b23; --c-muted:#62525d; --c-border:#e3d8d0; --c-accent:#60344e; --c-accent-soft:#f3e6ee; --c-on-accent:#fff7ec; }
    :host { display: block; }
    .catering-page { width: min(100% - 2 * var(--gutter), 76rem); margin-inline: auto; padding-block: var(--space-5); }
    .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: var(--space-3); margin-block: var(--space-4); padding: var(--space-4); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    label { display: grid; gap: var(--space-1); font-weight: 600; }
    input, select { min-width: 0; padding: var(--space-2); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); color: var(--c-text); font: inherit; }
    .offer-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr)); gap: var(--space-4); align-items:stretch; }
    .offer-card { overflow: hidden; border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    .offer-card { display:flex; flex-direction:column; height:100%; }
    .card-image { position:relative; width:100%; height:12rem; background:var(--c-bg); }
    .card-image img, .image-placeholder { display:block; width:100%; height:100%; object-fit:cover; background:var(--c-bg); }
    .wishlist-heart { position:absolute; inset-block-start:.75rem; inset-inline-end:.75rem; display:grid; place-items:center; width:3rem; height:3rem; padding:0; border:1px solid rgb(96 52 78 / .12); border-radius:50%; background:#fffaf4; color:#60344e; box-shadow:0 3px 10px rgb(36 27 36 / .2); font-family:Arial,sans-serif; font-size:1.25rem; line-height:1; cursor:pointer; transition:transform 180ms ease,background-color 180ms ease,color 180ms ease,box-shadow 180ms ease; }
    .wishlist-heart svg { width:1.25rem; height:1.25rem; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
    .wishlist-heart:hover { transform:scale(1.08); box-shadow:0 5px 14px rgb(36 27 36 / .24); }
    .wishlist-heart:active { transform:scale(.92); }
    .wishlist-heart.is-saved { border-color:#60344e; background:#60344e; color:#fff; }
    .wishlist-heart.is-saved svg { fill:currentColor; }
    .wishlist-heart:disabled { cursor:wait; opacity:.72; }
    .wishlist-heart:focus-visible { outline:3px solid #60344e; outline-offset:3px; }
    .favorite-message { min-height:1.4rem; color:var(--c-accent); }
    .image-placeholder { display: grid; place-items: center; color: var(--c-muted); }
    .offer-content { display: flex; flex:1; flex-direction:column; gap: var(--space-2); padding: var(--space-3); }
    .offer-content h2, .offer-content p { margin: 0; }
    .eyebrow { color: var(--c-muted); text-transform: capitalize; }
    .price { font-weight: 700; }
    .tag-list { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .tag-list li { padding: var(--space-1) var(--space-2); border-radius: var(--radius); background: var(--c-bg); }
    a { color: var(--c-accent); font-weight: 700; }
    .card-action { display:flex; margin-top:auto; padding-top:var(--space-2); }
    .card-action .details-link { width:100%; min-height:2.75rem; align-items:center; }
    .pagination { display: flex; justify-content: center; align-items: center; gap: var(--space-3); margin-block-start: var(--space-5); }
    .pagination button { padding: var(--space-2) var(--space-3); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); color: var(--c-text); font: inherit; cursor: pointer; }
    .pagination button:disabled { opacity: .55; cursor: not-allowed; }
    @media (prefers-reduced-motion: reduce) { .wishlist-heart { transition:none; } }
    /* VELORA look (design layer): later rules win over the older ones above */
    .catering-page { width: min(100% - 2 * var(--gutter), var(--width-content)); }
    :host .filters { gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    :host .filters label { color: var(--c-eyebrow); font-size: 0.75rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
    :host .filters :is(input, select) { border: 1px solid var(--c-card-border); border-radius: var(--radius); background: var(--c-bg); color: var(--c-text); font-size: 0.95rem; font-weight: 400; letter-spacing: 0; text-transform: none; }
    :host .offer-card { border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5) !important; background: var(--c-surface) !important; box-shadow: none; }
    :host .offer-card:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgb(36 27 36 / 0.12); }
    :host .offer-card h2 { color: var(--c-heading) !important; font-family: var(--font-heading); font-size: 1.2rem; font-weight: 400; }
    :host .offer-card .eyebrow { color: var(--c-eyebrow); font-size: 0.7rem; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; }
    :host .offer-card .price { color: var(--c-accent); font-size: 1.05rem; }
    :host .offer-content :is(.amenity-list, .tag-list) li { border-radius: 999px; background: var(--c-neutral-bg); color: var(--c-accent); font-size: 0.8rem; font-weight: 700; }
    :host .details-link { border: 0 !important; border-radius: var(--radius) !important; background-color: var(--c-accent) !important; color: var(--c-on-accent) !important; font-weight: 700; }
    :host .details-link:hover { background-color: var(--c-gold) !important; color: var(--c-on-gold) !important; }
    :host .pagination button { min-block-size: 2.75rem; border-radius: var(--radius); }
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
