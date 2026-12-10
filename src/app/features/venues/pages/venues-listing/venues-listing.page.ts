import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { VenuesRepository } from '@data/repositories/venues.repository';
import type { Venue } from '@data/models/venue.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import { sortVenues, type VenueSort } from './venues-listing.logic';

const PAGE_SIZE = 12;
const READ_TIMEOUT_MS = 10000;

@Component({
  selector: 'app-venues-listing-page',
  imports: [RouterLink, DataStateComponent, PageHeaderComponent],
  template: `
    <main class="venues-page">
      <app-page-header title="Event venues" subtitle="Find a space that fits your event and guests." />
      <section class="filters" aria-label="Filter venues">
        <label>Search venues
          <input type="search" [value]="search()" (input)="updateSearch($event)" placeholder="Name, provider, or description" />
        </label>
        <label>City
          <select [value]="city()" (change)="updateCity($event)">
            <option value="">All cities</option>
            @for (venueCity of cities(); track venueCity) { <option [value]="venueCity">{{ venueCity }}</option> }
          </select>
        </label>
        <label>Minimum capacity
          <input type="number" min="1" [value]="capacity()" (change)="updateCapacity($event)" placeholder="Any capacity" />
        </label>
        <label>Maximum price
          <input type="number" min="0" [value]="maxPrice()" (change)="updateMaxPrice($event)" placeholder="Any price" />
        </label>
        <label>Event type
          <select [value]="eventType()" (change)="updateEventType($event)">
            <option value="">All event types</option>
            @for (venueEventType of eventTypes(); track venueEventType) { <option [value]="venueEventType">{{ venueEventType }}</option> }
          </select>
        </label>
        <label>Amenity
          <select [value]="amenity()" (change)="updateAmenity($event)">
            <option value="">All amenities</option>
            @for (venueAmenity of amenities(); track venueAmenity) { <option [value]="venueAmenity">{{ venueAmenity }}</option> }
          </select>
        </label>
        <label>Event date
          <input type="date" [value]="date()" (change)="updateDate($event)" [min]="today" />
        </label>
        <label>Sort by
          <select [value]="sortBy()" (change)="updateSort($event)">
            <option value="newest">Newest first</option>
            <option value="price">Price</option><option value="rating">Rating</option>
          </select>
        </label>
      </section>

      <app-data-state [loading]="loading()" [error]="error()" [empty]="filteredVenues().length === 0" emptyTitle="No venues found" emptyMessage="Try changing your filters." (retry)="loadVenues()">
        <section class="venue-grid" aria-label="Available venues">
          @for (venue of pagedVenues(); track venue.id) {
            <article class="venue-card">
              @if (venue.images?.[0]) { <img [src]="venue.images[0]" [alt]="venue.name" loading="lazy" /> }
              @else { <div class="image-placeholder" aria-hidden="true">Venue</div> }
              <div class="card-content">
                <p class="eyebrow">{{ venue.location.city }} · Capacity {{ venue.capacity.min }}–{{ venue.capacity.max }}</p>
                <h2>{{ venue.name }}</h2>
                <p>{{ venue.company?.name || 'Venue provider' }}</p>
                <p class="price">{{ venue.pricing.price }} {{ venue.pricing.currency }} / {{ venue.pricing.model }}</p>
                <p>★ {{ venue.rating.average }} ({{ venue.rating.count }})</p>
                <ul class="amenity-list">@for (item of (venue.amenities ?? []).slice(0, 4); track item) { <li>{{ item }}</li> }</ul>
                <div class="card-action"><a class="details-link" [routerLink]="['/venues', venue.id]">View venue</a></div>
              </div>
            </article>
          }
        </section>
        @if (filteredVenues().length > pageSize) {
          <nav class="pagination" aria-label="Venue pages">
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
    :host .venue-grid { align-items:stretch; }
    :host .venue-card { display:flex; height:100%; flex-direction:column; border-color:#e3d8d0; border-radius:1rem; background:#fffaf4; box-shadow:0 5px 18px rgb(36 27 36 / .1); }
    :host .card-content { display:flex; flex:1; flex-direction:column; }
    :host .card-action { margin-top:auto; padding-top:1rem; }
    :host .details-link { display:flex; width:100%; min-height:2.8rem; align-items:center; justify-content:center; border:0; border-radius:.55rem; background-color:#60344E!important; color:#FFFAF4!important; text-decoration:none; }
    :host .details-link:hover { background-color:#F4BE82!important; color:#241B24!important; }
    :host .venue-card { border-radius:1rem!important; background:#fffaf4!important; box-shadow:0 5px 18px rgb(38 27 35 / .1); }
    :host .venue-card h2 { color:#241b24!important; font-family:Georgia,'Times New Roman',serif; font-size:1.45rem; }
    :host .details-link { display:flex; justify-content:center; margin-block-start:.5rem; padding:.65rem .9rem; border:1px solid #60344E; border-radius:.55rem; background-color:#60344E!important; color:#FFFAF4!important; font-family:Georgia,'Times New Roman',serif; font-weight:700; text-decoration:none; transition:background-color 180ms ease,color 180ms ease; }
    :host .details-link:hover { border-color:#F4BE82!important; background-color:#F4BE82!important; color:#241B24!important; }
    :host { --radius:1rem; --shadow:0 5px 18px rgb(38 27 35 / .08); }
    :host :is(h1,h2,h3) { color:#241b24; font-family:Georgia,'Times New Roman',serif; }
    .venue-card { border-radius:1rem; box-shadow:0 5px 18px rgb(38 27 35 / .08); transition:transform 180ms ease,box-shadow 180ms ease; }
    .venue-card:hover { transform:translateY(-3px); box-shadow:0 10px 26px rgb(38 27 35 / .14); }
    .venue-card h2 { color:#241b24; font-family:Georgia,'Times New Roman',serif; }
    :host { display:block; background:var(--c-bg); color:var(--c-text); --c-bg:#faf5ee; --c-surface:#fffaf4; --c-text:#261b23; --c-muted:#62525d; --c-border:#e3d8d0; --c-accent:#60344e; --c-accent-soft:#f3e6ee; --c-on-accent:#fff7ec; }
    :host { display: block; }
    .venues-page { width: min(100% - 2rem, 76rem); margin-inline: auto; padding-block: var(--space-5); }
    .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: var(--space-3); margin-block: var(--space-4); padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    label { display: grid; gap: var(--space-1); font-weight: 600; }
    input, select { min-width: 0; padding: var(--space-2); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; }
    .venue-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr)); gap: var(--space-4); align-items:stretch; }
    .venue-card { overflow: hidden; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .venue-card { display:flex; flex-direction:column; height:100%; }
    .venue-card img, .image-placeholder { width: 100%; height: 12rem; object-fit: cover; background: var(--c-bg); }
    .image-placeholder { display: grid; place-items: center; color: var(--c-muted); }
    .card-content { display: flex; flex:1; flex-direction:column; gap: var(--space-2); padding: var(--space-3); }
    .card-content h2, .card-content p { margin: 0; }
    .eyebrow { color: var(--c-muted); }
    .price { font-weight: 700; }
    .amenity-list { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .amenity-list li { padding: var(--space-1) var(--space-2); border-radius: var(--radius); background: var(--c-bg); }
    a { color: var(--c-accent); font-weight: 700; }
    .card-action { display:flex; margin-top:auto; padding-top:var(--space-2); }
    .card-action .details-link { width:100%; min-height:2.75rem; align-items:center; }
    .pagination { display: flex; justify-content: center; align-items: center; gap: var(--space-3); margin-block-start: var(--space-5); }
    .pagination button { padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; cursor: pointer; }
    .pagination button:disabled { opacity: .55; cursor: not-allowed; }
  `,
})
export class VenuesListingPage {
  private readonly venueRepository = inject(VenuesRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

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
