// Module #4   |   Owner: Alaa   |   URL: /ai/offer-comparison
// Pick 2-5 offers: the facts table comes from the catalog, the AI explains which one is the best pick.
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { Product } from '@data/models/product.model';
import { CartsRepository } from '@data/repositories/carts.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent } from '@shared/ui';
import {
  MAX_OFFERS,
  MIN_OFFERS,
  addOneToCartItems,
  buildOfferFacts,
  canAddToCart,
  canCompare,
  searchProducts,
  toggleSelection,
  validBestId,
  type OfferFacts,
} from './offer-comparison.logic';
import { offerComparisonPrompt, type OfferRanking } from './offer-comparison.prompt';

const LOAD_ERROR = 'We could not load the catalog. Please try again.';
const CART_ERROR = 'We could not add the product to your cart. Please try again.';
const MAX_SEARCH_RESULTS = 8;

@Component({
  selector: 'app-offer-comparison-page',
  imports: [RouterLink, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header title="AI smart offer comparison" subtitle="Choose 2 to 5 offers. We compare the facts and the AI explains the best pick." />

      @if (notice()) { <p class="ok" role="status">{{ notice() }} <a routerLink="/shop/cart">Open cart</a></p> }
      @if (noticeError()) { <p class="problem" role="alert">{{ noticeError() }}</p> }

      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="products().length === 0" emptyTitle="The catalog is empty" (retry)="load()">
        <div class="panel">
          <h2>1. Choose offers ({{ selectedIds().length }} of {{ maxOffers }})</h2>
          <input type="search" aria-label="Search the catalog" placeholder="Search products, companies, cities…" [value]="searchText()" (input)="searchText.set($any($event.target).value)" />
          <ul class="picker">
            @for (product of searchResults(); track product.id) {
              <li>
                <label>
                  <input type="checkbox" [checked]="isSelected(product.id)" (change)="toggle(product.id)" />
                  {{ product.name }} <span class="muted">· {{ product.company.name }}</span>
                </label>
              </li>
            } @empty {
              <li class="muted">No product matches your search.</li>
            }
          </ul>
          @if (selectedIds().length >= maxOffers) { <p class="muted">You can compare 5 offers at most.</p> }
          <button type="button" class="primary" [disabled]="!canRun() || isComparing()" (click)="compare()">
            {{ isComparing() ? 'Comparing…' : 'Compare offers' }}
          </button>
          @if (!canRun()) { <p class="muted">Select at least {{ minOffers }} offers to compare.</p> }
        </div>

        @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }

        @if (facts().length > 0) {
          <div class="panel">
            <h2>2. Facts from the catalog</h2>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr><th>Offer</th><th>Price</th><th>In stock</th><th>Available</th><th>Delivery</th><th>Rating</th><th>Terms</th><th></th></tr>
                </thead>
                <tbody>
                  @for (offer of facts(); track offer.id) {
                    <tr [class.best]="offer.id === bestId()">
                      <td>{{ offer.name }}<br /><span class="muted">{{ offer.company }}, {{ offer.city }}</span>@if (offer.id === bestId()) { <strong> ★ Best pick</strong> }</td>
                      <td>{{ offer.priceText }}</td>
                      <td>{{ offer.stockLeft }}</td>
                      <td>{{ offer.availabilityText }}</td>
                      <td>{{ offer.deliveryText }}</td>
                      <td>{{ offer.ratingText }}</td>
                      <td>{{ offer.termsText }}</td>
                      <td class="buttons">
                        <a [routerLink]="['/products', offer.id]">Open product</a>
                        @if (canBuy(offer.id)) { <button type="button" (click)="askToAdd(offer.id)">Add to cart</button> }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        @if (ranking(); as answer) {
          <div class="panel">
            <h2>3. The AI's explanation</h2>
            <p class="muted">AI suggestion — check before you rely on it. The numbers above come from the catalog, not from the AI.</p>
            @if (bestId() === null) { <p class="problem">The AI did not name one of your offers, so no offer is highlighted.</p> }
            <ul>
              @for (reason of answer.reasons; track $index) { <li>{{ reason }}</li> }
            </ul>
            @if (answer.warnings.length > 0) {
              <h3>Be careful about</h3>
              <ul>
                @for (warning of answer.warnings; track $index) { <li>{{ warning }}</li> }
              </ul>
            }
          </div>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="productToAdd() !== null"
        title="Add to your cart?"
        [message]="(productToAdd()?.name ?? '') + ' will be put in your cart. You pay in the normal checkout.'"
        confirmLabel="Add to cart"
        (confirmed)="confirmAdd()"
        (cancelled)="productToAdd.set(null)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 70rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .panel { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-4); margin-block-end: var(--space-4); }
    .panel h2 { margin: 0 0 var(--space-2); font-size: var(--fs-xl); }
    button { border-radius: var(--radius-pill); font-weight: 600; padding: 0.45rem 1.1rem; }
    .picker { list-style: none; padding: 0; display: grid; gap: var(--space-1); }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius-lg); }
    table { inline-size: 100%; border-collapse: collapse; }
    th { background: var(--c-accent-soft); color: var(--c-muted); font-size: var(--fs-xs); text-transform: uppercase; letter-spacing: 0.05em; }
    th, td { text-align: start; padding: var(--space-3); border-block-end: 1px solid var(--c-border); vertical-align: top; }
    tr.best { background: color-mix(in srgb, var(--c-accent) 12%, transparent); }
    .buttons { display: flex; flex-direction: column; gap: var(--space-1); }
    .muted { color: var(--c-muted); font-size: var(--fs-md); }
    .ok { color: var(--c-success); }
    .problem { color: var(--c-danger); }
    .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
  `,
})
export class OfferComparisonPage {
  private readonly route = inject(ActivatedRoute);
  private readonly ai = inject(AiGateway);
  private readonly auth = inject(AuthService);
  private readonly productsRepository = inject(ProductsRepository);
  private readonly cartsRepository = inject(CartsRepository);

  readonly minOffers = MIN_OFFERS;
  readonly maxOffers = MAX_OFFERS;
  readonly products = signal<Product[]>([]);
  readonly selectedIds = signal<string[]>([]);
  readonly searchText = signal('');
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isComparing = signal(false);
  readonly aiError = signal<string | null>(null);
  readonly ranking = signal<OfferRanking | null>(null);
  /** The offers that were compared (a copy, so the table does not change while the customer picks more). */
  readonly facts = signal<OfferFacts[]>([]);
  readonly productToAdd = signal<Product | null>(null);
  readonly notice = signal<string | null>(null);
  readonly noticeError = signal<string | null>(null);

  readonly searchResults = computed(() => searchProducts(this.products(), this.searchText()).slice(0, MAX_SEARCH_RESULTS));
  readonly canRun = computed(() => canCompare(this.selectedIds()));
  readonly bestId = computed(() => validBestId(this.ranking()?.bestId ?? null, this.facts().map((offer) => offer.id)));

  constructor() {
    void this.load();
  }

  isSelected(id: string): boolean {
    return this.selectedIds().includes(id);
  }

  toggle(id: string): void {
    this.selectedIds.update((ids) => toggleSelection(ids, id));
  }

  canBuy(id: string): boolean {
    const product = this.products().find((item) => item.id === id);
    return product !== undefined && canAddToCart(product);
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      this.products.set((await firstValueFrom(this.productsRepository.list({ status: 'published' }))) ?? []);
      const startId = this.route.snapshot.queryParamMap.get('product');
      if (startId && this.products().some((product) => product.id === startId)) this.selectedIds.set([startId]);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  async compare(): Promise<void> {
    if (!this.canRun()) return;
    const chosen = this.products().filter((product) => this.selectedIds().includes(product.id));
    const offers = chosen.map(buildOfferFacts);

    this.isComparing.set(true);
    this.aiError.set(null);
    this.ranking.set(null);
    this.facts.set(offers);
    try {
      const answer = await this.ai.runJson(offerComparisonPrompt, { offers });
      this.ranking.set(answer.data);
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Could not compare the offers.');
    } finally {
      this.isComparing.set(false);
    }
  }

  askToAdd(id: string): void {
    this.productToAdd.set(this.products().find((product) => product.id === id) ?? null);
  }

  async confirmAdd(): Promise<void> {
    const product = this.productToAdd();
    this.productToAdd.set(null);
    if (!product) return;

    this.notice.set(null);
    this.noticeError.set(null);
    await this.auth.whenReady();
    const userId = this.auth.profile()?.id;
    if (!userId) {
      this.noticeError.set('Please log in to add products to your cart.');
      return;
    }
    try {
      const carts = await firstValueFrom(this.cartsRepository.list({ userId }));
      const cart = carts[0];
      if (cart) {
        await firstValueFrom(this.cartsRepository.update(cart.id, { items: addOneToCartItems(cart.items ?? [], product) }));
      } else {
        await firstValueFrom(this.cartsRepository.create({ userId, items: addOneToCartItems([], product) }));
      }
      this.notice.set(`${product.name} was added to your cart.`);
    } catch {
      this.noticeError.set(CART_ERROR);
    }
  }
}
