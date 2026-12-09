import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CateringRepository } from '@data/repositories/catering.repository';
import type { CateringOffer } from '@data/models/catering-offer.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';

const PAGE_SIZE = 12;

@Component({
  selector: 'app-catering-listing-page',
  imports: [RouterLink, DataStateComponent, PageHeaderComponent],
  template: `
    <main class="catering-page">
      <app-page-header title="Catering" subtitle="Explore menus and food services for your event." />
      <section class="filters" aria-label="Filter catering">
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
      </section>

      <app-data-state [loading]="loading()" [error]="error()" [empty]="filteredOffers().length === 0" emptyTitle="No catering found" emptyMessage="Try changing your filters." (retry)="loadOffers()">
        <section class="offer-grid" aria-label="Catering offers">
          @for (offer of pagedOffers(); track offer.id) {
            <article class="offer-card">
              @if (offer.images[0]) { <img [src]="offer.images[0]" [alt]="offer.name" loading="lazy" /> }
              @else { <div class="image-placeholder" aria-hidden="true">Catering</div> }
              <div class="offer-content">
                <p class="eyebrow">{{ offer.kind }} · {{ offer.company.name }}</p>
                <h2>{{ offer.name }}</h2>
                <p>{{ offer.description }}</p>
                <p class="price">{{ offer.pricePerPerson }} per person · minimum {{ offer.minimumOrderGuests }} guests</p>
                <p>★ {{ offer.rating.average }} ({{ offer.rating.count }})</p>
                <ul class="tag-list">
                  @for (tag of offerDietaryTags(offer); track tag) { <li>{{ tag }}</li> }
                </ul>
                <a [routerLink]="['/catering', offer.id]">View offer</a>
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
    :host { display: block; }
    .catering-page { width: min(100% - 2rem, 76rem); margin-inline: auto; padding-block: var(--space-5); }
    .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: var(--space-3); margin-block: var(--space-4); padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    label { display: grid; gap: var(--space-1); font-weight: 600; }
    input, select { min-width: 0; padding: var(--space-2); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; }
    .offer-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr)); gap: var(--space-4); }
    .offer-card { overflow: hidden; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    .offer-card img, .image-placeholder { width: 100%; height: 12rem; object-fit: cover; background: var(--c-bg); }
    .image-placeholder { display: grid; place-items: center; color: var(--c-muted); }
    .offer-content { display: grid; gap: var(--space-2); padding: var(--space-3); }
    .offer-content h2, .offer-content p { margin: 0; }
    .eyebrow { color: var(--c-muted); text-transform: capitalize; }
    .price { font-weight: 700; }
    .tag-list { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .tag-list li { padding: var(--space-1) var(--space-2); border-radius: var(--radius); background: var(--c-bg); }
    a { color: var(--c-accent); font-weight: 700; }
    .pagination { display: flex; justify-content: center; align-items: center; gap: var(--space-3); margin-block-start: var(--space-5); }
    .pagination button { padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); font: inherit; cursor: pointer; }
    .pagination button:disabled { opacity: .55; cursor: not-allowed; }
  `,
})
export class CateringListingPage {
  private readonly cateringRepository = inject(CateringRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly pageSize = PAGE_SIZE;
  readonly offers = signal<CateringOffer[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>('');
  readonly kind = signal('');
  readonly maxPrice = signal('');
  readonly minimumGuests = signal('');
  readonly dietaryTag = signal('');
  readonly page = signal(1);
  readonly kinds = computed(() => [...new Set(this.offers().map((offer) => offer.kind))].sort());
  readonly dietaryTags = computed(() => [...new Set(this.offers().flatMap((offer) => this.offerDietaryTags(offer)))].sort());
  readonly filteredOffers = computed(() => this.offers().filter((offer) => {
    if (this.kind() && offer.kind !== this.kind()) return false;
    if (this.maxPrice() && offer.pricePerPerson > Number(this.maxPrice())) return false;
    if (this.minimumGuests() && offer.minimumOrderGuests < Number(this.minimumGuests())) return false;
    if (this.dietaryTag() && !this.offerDietaryTags(offer).includes(this.dietaryTag())) return false;
    return true;
  }).sort((first, second) => first.pricePerPerson - second.pricePerPerson));
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filteredOffers().length / PAGE_SIZE)));
  readonly pagedOffers = computed(() => this.filteredOffers().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE));

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      this.kind.set(params.get('kind') ?? '');
      this.maxPrice.set(params.get('maxPrice') ?? '');
      this.minimumGuests.set(params.get('minimumGuests') ?? '');
      this.dietaryTag.set(params.get('dietaryTag') ?? '');
      this.page.set(Math.max(1, Number(params.get('page')) || 1));
    });
    void this.loadOffers();
  }

  offerDietaryTags(offer: CateringOffer): string[] {
    return [...new Set(offer.menu.flatMap((menuItem) => menuItem.dietaryTags))];
  }

  async loadOffers(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try { this.offers.set(await firstValueFrom(this.cateringRepository.list({ status: 'published' }))); }
    catch { this.error.set('Could not load catering offers. Please try again.'); }
    finally { this.loading.set(false); }
  }

  updateKind(event: Event): void { this.updateFilter('kind', (event.target as HTMLSelectElement).value); }
  updateDietaryTag(event: Event): void { this.updateFilter('dietaryTag', (event.target as HTMLSelectElement).value); }
  updateMaxPrice(event: Event): void { this.updateFilter('maxPrice', this.nonNegativeValue(event)); }
  updateMinimumGuests(event: Event): void { this.updateFilter('minimumGuests', this.nonNegativeValue(event)); }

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
