// URL: /ai/pricing-advisor[?product=<id>]   (company / provider only, the route guard is set)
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
      <app-page-header title="AI Dynamic Pricing Advisor" subtitle="Understand product demand and get a price recommendation backed by your recent activity." />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="products().length === 0"
        emptyTitle="No products yet"
        emptyMessage="Add a product first, then come back for a price idea."
        (retry)="load()"
      >
        <div class="product-picker">
          <label for="product-select">Choose a product to analyze</label>
          <select id="product-select" [value]="selectedProduct()?.id ?? ''" (change)="onProductChange($any($event.target).value)">
            <option value="">Choose a product…</option>
            @for (product of products(); track product.id) {
              <option [value]="product.id">{{ product.name }}</option>
            }
          </select>
          @if (selectedProduct(); as product) {
            <div class="product-context">
              <strong>{{ product.name }}</strong>
              <span>{{ product.location.city }} · {{ product.condition }} · {{ offerLabel(product.offerType) }}</span>
              <span>{{ product.rating.count > 0 ? (product.rating.average | number: '1.1-1') + ' / 5 · ' + product.rating.count + ' reviews' : 'No customer reviews yet' }}</span>
            </div>
          }
        </div>

        @if (isLoadingStats()) { <p role="status">Loading the statistics…</p> }
        @if (statsError()) { <p class="problem" role="alert">{{ statsError() }}</p> }

        @if (stats(); as numbers) {
          <section class="stats" aria-label="Statistics of the last {{ statsDays }} days">
            <div class="section-heading">
              <div><p class="eyebrow">PRODUCT PERFORMANCE</p><h2>Your last {{ statsDays }} days</h2></div>
              <span class="period-pill">90 day view</span>
            </div>
            <div class="metrics-grid">
              <article class="metric"><span>Rentals</span><strong>{{ numbers.rentalsInPeriod }}</strong><small>completed and active rentals</small></article>
              <article class="metric"><span>Occupancy</span><strong>{{ numbers.occupancyPercent | number: '1.0-1' }}%</strong><small>of available unit-days rented</small></article>
              <article class="metric"><span>Time rented</span><strong>{{ numbers.unitDaysRented }}</strong><small>unit-days in this period</small></article>
              <article class="metric"><span>Available stock</span><strong>{{ numbers.unitsInStock }}</strong><small>{{ numbers.soldUnits }} sold to date</small></article>
            </div>
            <div class="price-row">
              <span>Current prices</span>
              <div>
                @if (numbers.currentSalePrice !== null) { <strong>Buy {{ numbers.currentSalePrice | number: '1.2-3' }} {{ selectedProduct()?.currency }}</strong> }
                @if (numbers.currentRentPriceDaily !== null) { <strong>Rent {{ numbers.currentRentPriceDaily | number: '1.2-3' }} {{ selectedProduct()?.currency }} / day</strong> }
              </div>
            </div>
            <p class="metric-explainer">Occupancy compares rented unit-days with the stock available during this 90-day period. Sold units are shown as a lifetime total because the current records do not include dated sales history.</p>
            @if (!suggestion()) {
              <button type="button" (click)="askForSuggestion()" [disabled]="isAsking()">{{ isAsking() ? 'The AI is thinking…' : 'Suggest a price' }}</button>
            }
          </section>
        }

        @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }
        @if (noChangeNote()) { <p class="note" role="status">{{ noChangeNote() }}</p> }
        @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }
        @if (savedMessage()) { <p class="saved" role="status">{{ savedMessage() }}</p> }

        @if (analysis(); as idea) {
          <section class="suggestion" aria-live="polite">
            <div class="section-heading">
              <div><p class="eyebrow">AI PRICING REPORT</p><h2>{{ suggestion() ? 'Recommendation' : 'Demand analysis' }}</h2></div>
              <div class="badges">
                <span class="badge" [class.high]="idea.demandLevel === 'high'" [class.low]="idea.demandLevel === 'low'" [class.muted]="idea.demandLevel === 'insufficient'">{{ demandLabel(idea.demandLevel) }} demand</span>
                <span class="badge confidence">{{ confidenceLabel(idea.confidence) }} confidence</span>
              </div>
            </div>
            <p class="assessment">{{ idea.demandAssessment }}</p>
            @if (suggestion()) {
              <div class="recommendation-prices">
            @if (idea.suggestedSalePrice !== null) { <p>Sale price: <strong>{{ idea.suggestedSalePrice | number: '1.2-3' }} {{ selectedProduct()?.currency }}</strong></p> }
            @if (idea.suggestedRentPriceDaily !== null) { <p>Rent price per day: <strong>{{ idea.suggestedRentPriceDaily | number: '1.2-3' }} {{ selectedProduct()?.currency }}</strong></p> }
              </div>
            } @else {
              <p class="keep-price">No price change is recommended with the current evidence.</p>
            }
            <div class="report-grid">
              <article><h3>Why this recommendation</h3><p>{{ idea.reason }}</p></article>
              <article><h3>What the data says</h3>
                @if (idea.factors.length) { <ul>@for (factor of idea.factors; track factor) { <li>{{ factor }}</li> }</ul> }
                @else { <p>The available records do not include additional demand factors.</p> }
              </article>
              <article><h3>Expected effect</h3><p>{{ idea.expectedEffect || 'The effect is uncertain; compare future activity after any price change.' }}</p></article>
              <article><h3>Suggested next step</h3><p>{{ idea.nextStep || 'Review the recommendation against your costs and business goals.' }}</p></article>
            </div>
            <p class="evidence-note">This estimate uses this product’s rental history, stock, sales total, and rating. It does not compare competitor or market prices.</p>
            <p class="small">AI suggestion — check before you rely on it. A price never changes by more than {{ maxChangePercent }} %, and it changes only after you confirm.</p>
            @if (suggestion()) {
              <button type="button" (click)="isConfirmOpen.set(true)" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Apply price' }}</button>
            }
            <button type="button" class="secondary" (click)="dismiss()" [disabled]="isSaving()">{{ suggestion() ? 'Dismiss' : 'Close report' }}</button>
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
    .page { max-width: 66rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .product-picker { display: grid; grid-template-columns: minmax(16rem, 0.8fr) 1.2fr; align-items: end; gap: var(--space-2) var(--space-3); margin-block: var(--space-3); }
    .product-picker label { grid-column: 1; color: var(--c-muted); font-weight: 700; }
    select { display: block; grid-column: 1; width: 100%; min-height: 2.9rem; border: 1px solid var(--c-border); border-radius: var(--radius-md); background: var(--c-surface); padding-inline: var(--space-2); color: var(--c-text); }
    .product-context { display: grid; gap: 0.25rem; min-height: 3.3rem; align-content: center; border-inline-start: 3px solid var(--c-accent); padding-inline-start: var(--space-2); color: var(--c-muted); }
    .product-context strong { color: var(--c-text); }
    .stats, .suggestion { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: clamp(1rem, 3vw, 1.6rem); margin-block-end: var(--space-3); }
    .section-heading { display: flex; justify-content: space-between; align-items: center; gap: var(--space-2); margin-block-end: var(--space-3); }
    .eyebrow { margin: 0 0 0.3rem; color: var(--c-accent); font-size: 0.72rem; font-weight: 800; letter-spacing: 0.12em; }
    .stats h2, .suggestion h2 { margin: 0; font-size: clamp(1.2rem, 2.5vw, 1.55rem); }
    .period-pill, .badge { border-radius: 999px; background: var(--c-surface-muted, #f4ebe5); color: var(--c-text); padding: 0.42rem 0.75rem; font-size: 0.8rem; font-weight: 700; white-space: nowrap; }
    .metrics-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.75rem; }
    .metric { display: grid; gap: 0.28rem; border: 1px solid var(--c-border); border-radius: var(--radius-md); background: var(--c-page, #fbf6f0); padding: 1rem; }
    .metric span, .metric small { color: var(--c-muted); }
    .metric strong { color: var(--c-primary, #633750); font-size: clamp(1.45rem, 3vw, 2rem); line-height: 1.1; }
    .metric small { font-size: 0.78rem; }
    .price-row { display: flex; justify-content: space-between; gap: 1rem; align-items: baseline; border-top: 1px solid var(--c-border); margin-block-start: 1rem; padding-block-start: 1rem; }
    .price-row > span { color: var(--c-muted); }
    .price-row div { display: flex; flex-wrap: wrap; gap: 0.5rem 1.2rem; }
    .metric-explainer, .evidence-note { color: var(--c-muted); font-size: 0.85rem; line-height: 1.55; }
    .metrics-grid + button { margin-block-start: var(--space-2); }
    .badges { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: flex-end; }
    .badge.high { background: #e8efe5; color: #38613d; }
    .badge.low { background: #faeee2; color: #9a5c20; }
    .badge.muted { background: #f1e9eb; color: var(--c-muted); }
    .badge.confidence { background: #eee8f3; color: #583c61; }
    .assessment { margin: 0 0 1rem; font-size: 1.05rem; line-height: 1.65; }
    .recommendation-prices { display: flex; flex-wrap: wrap; gap: 0.75rem; padding: 0.9rem 1rem; margin-block-end: 1rem; border-radius: var(--radius-md); background: var(--c-page, #fbf6f0); }
    .recommendation-prices p { margin: 0; }
    .keep-price { border-inline-start: 3px solid var(--c-accent); padding-inline-start: 0.8rem; font-weight: 700; }
    .report-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
    .report-grid article { border: 1px solid var(--c-border); border-radius: var(--radius-md); padding: 1rem; }
    .report-grid h3 { margin: 0 0 0.45rem; font-size: 1rem; }
    .report-grid p { margin: 0; line-height: 1.55; }
    .report-grid ul { margin: 0; padding-inline-start: 1.2rem; line-height: 1.6; }
    .secondary { margin-inline-start: var(--space-2); }
    .small { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
    .saved { color: var(--c-success); }
    .note { color: var(--c-muted); }
    @media (max-width: 700px) { .product-picker { grid-template-columns: 1fr; } .product-picker label, select { grid-column: 1; } .metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .section-heading, .price-row { align-items: flex-start; flex-direction: column; } .badges { justify-content: flex-start; } }
    @media (max-width: 460px) { .report-grid { grid-template-columns: 1fr; } .metric { padding: 0.8rem; } }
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
  readonly analysis = signal<PriceSuggestion | null>(null);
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

  offerLabel(offerType: Product['offerType']): string {
    return offerType === 'both' ? 'For sale and rent' : offerType === 'sale' ? 'For sale' : 'For rent';
  }

  demandLabel(level: PriceSuggestion['demandLevel']): string {
    return level === 'high' ? 'High' : level === 'low' ? 'Low' : level === 'moderate' ? 'Moderate' : 'Insufficient';
  }

  confidenceLabel(confidence: PriceSuggestion['confidence']): string {
    return confidence === 'high' ? 'High' : confidence === 'medium' ? 'Medium' : 'Low';
  }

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
    this.analysis.set(null);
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
      const input = {
        productName: product.name,
        categoryId: product.categoryId,
        city: product.location.city,
        condition: product.condition,
        offerType: product.offerType,
        ratingAverage: product.rating.average,
        ratingCount: product.rating.count,
        currency: product.currency,
        stats: numbers,
      };
      const answer = await this.gateway.runJson(pricingAdvisorPrompt, input);
      const cleaned = cleanSuggestion(answer.data, numbers);
      this.analysis.set(cleaned);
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
    this.analysis.set(null);
    this.noChangeNote.set('');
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
