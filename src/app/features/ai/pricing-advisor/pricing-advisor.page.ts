// Module #19   |   Owner: Wadea   |   URL: /ai/pricing-advisor[?product=<id>]   (company / provider only, the route guard is set)
// The company picks a product, sees its statistics and gets a price idea from the AI.
// Statistics and price limits are calculated in code. The price changes only after the company confirms.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { Product } from '@data/models/product.model';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent } from '@shared/ui';
import { MAX_PRICE_CHANGE, STATS_DAYS, cleanSuggestion, hasPriceChange, type PriceSuggestion, type ProductStats } from './pricing-advisor.logic';
import { pricingAdvisorPrompt } from './pricing-advisor.prompt';
import { PricingAdvisorService } from './pricing-advisor.service';

const LOAD_ERROR = 'We could not load your products. Please try again.';
const STATS_ERROR = 'We could not load the statistics of this product. Please try again.';
const SAVE_ERROR = 'We could not save the new price. Please try again.';

@Component({
  selector: 'app-pricing-advisor-page',
  imports: [DecimalPipe, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header title="AI Dynamic Pricing Advisor" subtitle="Get a price idea for one of your products." />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="products().length === 0"
        emptyTitle="No products yet"
        emptyMessage="Add a product first, then come back for a price idea."
        (retry)="load()"
      >
        <label for="product-select">Product</label>
        <select id="product-select" [value]="selectedProduct()?.id ?? ''" (change)="onProductChange($any($event.target).value)">
          <option value="">Choose a product…</option>
          @for (product of products(); track product.id) {
            <option [value]="product.id">{{ product.name }}</option>
          }
        </select>

        @if (isLoadingStats()) { <p role="status">Loading the statistics…</p> }
        @if (statsError()) { <p class="problem" role="alert">{{ statsError() }}</p> }

        @if (stats(); as numbers) {
          <section class="stats" aria-label="Statistics of the last {{ statsDays }} days">
            <h2>Last {{ statsDays }} days</h2>
            <p>Rentals: <strong>{{ numbers.rentalsInPeriod }}</strong></p>
            <p>Occupancy: <strong>{{ numbers.occupancyPercent | number: '1.0-1' }} %</strong></p>
            <p>Units in stock: <strong>{{ numbers.unitsInStock }}</strong></p>
            @if (numbers.currentSalePrice !== null) { <p>Sale price: <strong>{{ numbers.currentSalePrice | number: '1.2-3' }} {{ selectedProduct()?.currency }}</strong></p> }
            @if (numbers.currentRentPriceDaily !== null) { <p>Rent price per day: <strong>{{ numbers.currentRentPriceDaily | number: '1.2-3' }} {{ selectedProduct()?.currency }}</strong></p> }
            @if (!suggestion()) {
              <button type="button" (click)="askForSuggestion()" [disabled]="isAsking()">{{ isAsking() ? 'The AI is thinking…' : 'Suggest a price' }}</button>
            }
          </section>
        }

        @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }
        @if (noChangeNote()) { <p class="note" role="status">{{ noChangeNote() }}</p> }
        @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }
        @if (savedMessage()) { <p class="saved" role="status">{{ savedMessage() }}</p> }

        @if (suggestion(); as idea) {
          <section class="suggestion" aria-live="polite">
            <h2>Price idea</h2>
            @if (idea.suggestedSalePrice !== null) { <p>Sale price: <strong>{{ idea.suggestedSalePrice | number: '1.2-3' }} {{ selectedProduct()?.currency }}</strong></p> }
            @if (idea.suggestedRentPriceDaily !== null) { <p>Rent price per day: <strong>{{ idea.suggestedRentPriceDaily | number: '1.2-3' }} {{ selectedProduct()?.currency }}</strong></p> }
            <p><strong>Why:</strong> {{ idea.reason }}</p>
            <p><strong>Expected effect:</strong> {{ idea.expectedEffect }}</p>
            <p class="small">AI suggestion — check before you rely on it. A price never changes by more than {{ maxChangePercent }} %, and it changes only after you confirm.</p>
            <button type="button" (click)="isConfirmOpen.set(true)" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Apply price' }}</button>
            <button type="button" class="secondary" (click)="dismiss()" [disabled]="isSaving()">Dismiss</button>
          </section>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="isConfirmOpen()"
        title="Change the price?"
        message="The new price will be saved on the product and customers will see it."
        confirmLabel="Apply price"
        cancelLabel="Cancel"
        (confirmed)="applyPrice()"
        (cancelled)="isConfirmOpen.set(false)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    select { display: block; margin-block: var(--space-1) var(--space-3); min-width: 16rem; }
    .stats, .suggestion { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-3); margin-block-end: var(--space-3); }
    .stats h2, .suggestion h2 { margin: 0 0 var(--space-2); font-size: var(--fs-lg); }
    .stats p, .suggestion p { margin: 0 0 var(--space-1); }
    .secondary { margin-inline-start: var(--space-2); }
    .small { color: var(--c-muted); font-size: var(--fs-md); }
    .problem { color: var(--c-danger); }
    .saved { color: var(--c-success); }
    .note { color: var(--c-muted); }
  `,
})
export class PricingAdvisorPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly gateway = inject(AiGateway);
  private readonly advisor = inject(PricingAdvisorService);

  readonly statsDays = STATS_DAYS;
  readonly maxChangePercent = Math.round(MAX_PRICE_CHANGE * 100);
  private readonly today = new Date().toISOString().slice(0, 10);

  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);

  readonly selectedProduct = signal<Product | null>(null);
  readonly stats = signal<ProductStats | null>(null);
  readonly isLoadingStats = signal(false);
  readonly statsError = signal('');

  readonly suggestion = signal<PriceSuggestion | null>(null);
  readonly isAsking = signal(false);
  readonly aiError = signal('');
  /** The AI looked at the numbers and found the price fine: that is an answer, not an error. */
  readonly noChangeNote = signal('');

  readonly isConfirmOpen = signal(false);
  readonly isSaving = signal(false);
  readonly saveError = signal('');
  readonly savedMessage = signal('');

  readonly canApply = computed(() => {
    const idea = this.suggestion();
    return idea !== null && hasPriceChange(idea);
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      const companyId = this.auth.profile()?.companyId;
      this.products.set(companyId ? await this.advisor.loadProducts(companyId) : []);
      // Other pages link here with ?product=<id>.
      const productId = this.route.snapshot.queryParamMap.get('product');
      if (productId) await this.selectProduct(productId);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  onProductChange(productId: string): void {
    void this.selectProduct(productId);
  }

  private async selectProduct(productId: string): Promise<void> {
    this.suggestion.set(null);
    this.stats.set(null);
    this.aiError.set('');
    this.noChangeNote.set('');
    this.saveError.set('');
    this.savedMessage.set('');
    this.statsError.set('');
    const product = this.products().find((item) => item.id === productId) ?? null;
    this.selectedProduct.set(product);
    if (!product) return;

    this.isLoadingStats.set(true);
    try {
      this.stats.set(await this.advisor.loadStats(product, this.today));
    } catch {
      this.statsError.set(STATS_ERROR);
    } finally {
      this.isLoadingStats.set(false);
    }
  }

  async askForSuggestion(): Promise<void> {
    const product = this.selectedProduct();
    const numbers = this.stats();
    if (!product || !numbers || this.isAsking()) return;

    this.isAsking.set(true);
    this.aiError.set('');
    this.noChangeNote.set('');
    this.savedMessage.set('');
    try {
      const input = { productName: product.name, currency: product.currency, month: new Date().getMonth() + 1, stats: numbers };
      const answer = await this.gateway.runJson(pricingAdvisorPrompt, input);
      const cleaned = cleanSuggestion(answer.data, numbers);
      if (hasPriceChange(cleaned)) this.suggestion.set(cleaned);
      else this.noChangeNote.set(`No price change suggested. ${cleaned.reason}`);
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.isAsking.set(false);
    }
  }

  dismiss(): void {
    this.suggestion.set(null);
  }

  async applyPrice(): Promise<void> {
    this.isConfirmOpen.set(false);
    const product = this.selectedProduct();
    const idea = this.suggestion();
    if (!product || !idea || !this.canApply() || this.isSaving()) return;

    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const updated = await this.advisor.applyPrice(product, idea);
      this.products.update((all) => all.map((item) => (item.id === updated.id ? updated : item)));
      this.selectedProduct.set(updated);
      this.suggestion.set(null);
      this.stats.set(await this.advisor.loadStats(updated, this.today));
      this.savedMessage.set('The new price is saved.');
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }
}
