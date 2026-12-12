// Module #9   |   Owner: Eyad   |   URL: /ai/seller-assistant[?productId=<id>]   (company / provider only, the route guard is set)
// The company sends a product photo and the AI writes a listing. The company edits it and confirms: a new product is
// ALWAYS saved as a draft, never published. With ?productId the text of an existing product is improved instead.
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AiError, AiGateway, prepareImage } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { Category } from '@data/models/category.model';
import type { Company } from '@data/models/company.model';
import type { Product } from '@data/models/product.model';
import { ConfirmDialogComponent, DataStateComponent, } from '@shared/ui';
import { ListingFormComponent } from './components/listing-form.component';
import { PhotoFieldComponent } from './components/photo-field.component';
import { copyTextOf, emptyListing, valuesFromAnswer, valuesOfProduct, type ListingValues } from './seller-assistant.logic';
import { sellerAssistantPrompt } from './seller-assistant.prompt';
import { SellerAssistantService } from './seller-assistant.service';

const NO_COMPANY_ERROR = 'Your account is not linked to a company yet, so there is nothing to list.';
const LOAD_ERROR = 'We could not load your company and the categories. Please try again.';
const PRODUCT_ERROR = 'We could not open that product. It may not exist or it is not one of your products, so you can write a new listing instead.';
const PHOTO_ERROR = 'We could not read this picture. Try another one.';
const SAVE_ERROR = 'We could not save the listing. Please try again.';

@Component({
  selector: 'app-seller-assistant-page',
  imports: [ConfirmDialogComponent, DataStateComponent, PhotoFieldComponent, ListingFormComponent],
  template: `
    <section class="page">
      <header class="hero">
        <span class="badge">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9l-5.6 1.9L12 16.5l-1.9-5.6L4.5 9l5.6-1.4L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13z" fill="currentColor" /></svg>
          AI powered
        </span>
        <h1>AI Seller Assistant</h1>
        <p class="lead">Send a product photo and get a listing you can review.</p>
        <ul class="perks">
          <li>One photo is enough</li>
          <li>You review every field</li>
          <li>Saved as a draft only after you confirm</li>
        </ul>
      </header>

      <app-data-state [loading]="isLoading()" [error]="loadError()" (retry)="load()">
        @if (productError()) { <p class="banner problem" role="alert">{{ productError() }}</p> }

        @if (savedMessage()) {
          <p class="banner saved" role="status">{{ savedMessage() }}</p>
          <button type="button" class="primary" (click)="startAgain()">Write another listing</button>
        } @else {
          @if (existingProduct(); as product) { <p class="banner note">Improving: <strong>{{ product.name }}</strong></p> }

          <form class="card" (submit)="onFormSubmit($event)" novalidate>
            <app-photo-field [required]="!existingProduct()" [isBusy]="isWriting()" (photoChosen)="onPhotoChosen($event)" />
            @if (hasTriedWithoutPhoto()) { <p class="problem" role="alert">Choose a photo of the product.</p> }
            <button type="submit" class="primary" [disabled]="isWriting()">{{ isWriting() ? 'The AI is writing…' : draft() ? 'Write it again' : 'Write my listing' }}</button>
          </form>

          @if (aiError()) { <p class="banner problem" role="alert">{{ aiError() }}</p> }
          @if (saveError()) { <p class="banner problem" role="alert">{{ saveError() }}</p> }
          @if (copyMessage()) { <p class="banner note" role="status">{{ copyMessage() }}</p> }

          @if (draft(); as values) {
            <app-listing-form
              [values]="values"
              [categories]="categories()"
              [isBusy]="isSaving()"
              [isImproving]="existingProduct() !== null"
              [categoryNotFound]="categoryNotFound()"
              (submitted)="onFormSubmitted($event)"
              (copyClicked)="copyText($event)"
            />
          }
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="pendingValues() !== null"
        [title]="confirmTitle()"
        [message]="confirmMessage()"
        [confirmLabel]="existingProduct() ? 'Save changes' : 'Create draft'"
        cancelLabel="Cancel"
        (confirmed)="onConfirm()"
        (cancelled)="pendingValues.set(null)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .hero {
      position: relative; overflow: hidden; margin-block-end: var(--space-4); padding: var(--space-5) var(--space-4);
      border-radius: var(--radius-lg); color: #fff8f0; box-shadow: var(--shadow);
      background: radial-gradient(circle at 90% 0%, rgb(244 190 130 / .35), transparent 55%), linear-gradient(135deg, #3a2230, #60344e);
    }
    .badge {
      display: inline-flex; align-items: center; gap: var(--space-1); padding: .25rem .7rem; border-radius: var(--radius-pill);
      background: rgb(244 190 130 / .18); color: var(--c-gold); font-size: var(--fs-xs); font-weight: 700; letter-spacing: .04em; text-transform: uppercase;
    }
    h1 { margin: var(--space-3) 0 var(--space-1); font-family: var(--font-heading); font-size: clamp(1.7rem, 4vw, 2.3rem); color: #fff8f0; }
    .lead { margin: 0; max-inline-size: 36rem; color: #ead9e1; font-size: var(--fs-lg); }
    .perks { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-3) 0 0; padding: 0; list-style: none; }
    .perks li { padding: .3rem .8rem; border: 1px solid rgb(244 190 130 / .4); border-radius: var(--radius-pill); font-size: var(--fs-sm); color: #ffe7cc; }
    .card { display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }
    .card .primary { justify-self: start; }
    .banner { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-3) 0 0; padding: var(--space-2) var(--space-3); border-radius: var(--radius); border: 1px solid var(--c-border); background: var(--c-surface); }
    .banner.problem { border-color: var(--c-danger); }
    .banner.saved { border-color: var(--c-success); }
    .spinner { inline-size: 1rem; block-size: 1rem; border: 2px solid var(--c-border); border-top-color: var(--c-accent); border-radius: 50%; animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
    .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: 0; padding: 0; border: 0; }
    .chips legend { padding: 0; margin-block-end: var(--space-1); font-weight: 600; color: var(--c-heading); }
    .chip { position: relative; display: inline-flex; align-items: center; padding: .45rem 1rem; border: 1px solid var(--c-border); border-radius: var(--radius-pill); background: var(--c-surface); cursor: pointer; text-transform: capitalize; transition: all var(--speed) var(--ease); }
    .chip:hover { border-color: var(--c-accent); }
    .chip input { position: absolute; inline-size: 1px; block-size: 1px; opacity: 0; }
    .chip:has(input:checked) { background: var(--c-accent); border-color: var(--c-accent); color: #fff; }
    .chip:has(input:focus-visible) { outline: 2px solid var(--c-gold); outline-offset: 2px; }
    .problem { color: var(--c-danger); }
    .saved { color: var(--c-success); }
    .note { color: var(--c-muted); }
  `,
})
export class SellerAssistantPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly gateway = inject(AiGateway);
  private readonly assistant = inject(SellerAssistantService);

  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly company = signal<Company | null>(null);
  readonly categories = signal<Category[]>([]);
  /** The product to improve (from ?productId=), or null when a new listing is written. */
  readonly existingProduct = signal<Product | null>(null);
  readonly productError = signal('');

  private readonly photo = signal<File | null>(null);
  readonly hasTriedWithoutPhoto = signal(false);
  readonly isWriting = signal(false);
  readonly aiError = signal('');
  readonly draft = signal<ListingValues | null>(null);
  readonly categoryNotFound = signal(false);

  readonly pendingValues = signal<ListingValues | null>(null);
  readonly isSaving = signal(false);
  readonly saveError = signal('');
  readonly savedMessage = signal('');
  readonly copyMessage = signal('');

  readonly confirmTitle = computed(() => (this.existingProduct() ? 'Save the changes?' : 'Create the draft product?'));
  readonly confirmMessage = computed(() =>
    this.existingProduct()
      ? 'The text of this product will be replaced by what you see in the form.'
      : 'The product is saved as a draft. Customers cannot see it until you publish it.',
  );

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      const companyId = this.auth.profile()?.companyId;
      if (!companyId) {
        this.loadError.set(NO_COMPANY_ERROR);
        return;
      }
      this.company.set(await this.assistant.loadCompany(companyId));
      this.categories.set(await this.assistant.loadCategories());
      await this.loadLinkedProduct(companyId);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Other pages link here with ?productId=<id> to improve a listing. Only a product of this company can be opened. */
  private async loadLinkedProduct(companyId: string): Promise<void> {
    const productId = this.route.snapshot.queryParamMap.get('productId');
    if (!productId) return;
    try {
      const product = await this.assistant.loadProduct(productId);
      if (product.companyId !== companyId) throw new Error('not your product');
      this.existingProduct.set(product);
      this.draft.set(valuesOfProduct(product));
    } catch {
      this.productError.set(PRODUCT_ERROR);
    }
  }

  onPhotoChosen(file: File | null): void {
    this.photo.set(file);
    if (file) this.hasTriedWithoutPhoto.set(false);
  }

  /** This form has no [formGroup], so Angular's ngSubmit does not exist here: stop the browser's own submit, which would reload the page. */
  onFormSubmit(submitEvent: Event): void {
    submitEvent.preventDefault();
    void this.writeListing();
  }

  async writeListing(): Promise<void> {
    if (this.isWriting()) return;
    const photoFile = this.photo();
    if (!photoFile && !this.existingProduct()) {
      this.hasTriedWithoutPhoto.set(true);
      return;
    }

    this.isWriting.set(true);
    this.aiError.set('');
    this.saveError.set('');
    this.copyMessage.set('');
    try {
      const photo = photoFile ? await this.readPhoto(photoFile) : null;
      if (photoFile && photo === null) {
        this.aiError.set(PHOTO_ERROR);
        return;
      }
      const current = this.existingProduct();
      const input = { categoryNames: this.categories().map((category) => category.name), hasPhoto: photo !== null, currentName: current?.name, currentDescription: current?.description };
      const answer = await this.gateway.runJson(sellerAssistantPrompt, input, photo ? [photo] : undefined);
      const base = this.draft() ?? emptyListing(this.company()?.location?.city ?? '');
      const result = valuesFromAnswer(base, answer.data, this.categories());
      this.draft.set(result.values);
      this.categoryNotFound.set(!result.isCategoryFound);
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.isWriting.set(false);
    }
  }

  /** The picture as a small data URL (resized before it is sent), or null when the browser cannot read it. */
  private async readPhoto(file: File): Promise<string | null> {
    try {
      return await prepareImage(file);
    } catch {
      return null;
    }
  }

  onFormSubmitted(values: ListingValues): void {
    this.pendingValues.set(values);
  }

  async onConfirm(): Promise<void> {
    const values = this.pendingValues();
    this.pendingValues.set(null);
    const company = this.company();
    if (!values || !company || this.isSaving()) return;

    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const current = this.existingProduct();
      if (current) {
        this.existingProduct.set(await this.assistant.updateListing(current, values));
        this.savedMessage.set('The changes are saved.');
      } else {
        await this.assistant.createDraft(values, company);
        this.savedMessage.set('The draft product is saved. Review it, add pictures and publish it from Manage Products.');
      }
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }

  async copyText(values: ListingValues): Promise<void> {
    try {
      await navigator.clipboard.writeText(copyTextOf(values));
      this.copyMessage.set('The text is copied.');
    } catch {
      this.copyMessage.set('Your browser could not copy the text. Select it and copy it by hand.');
    }
  }

  startAgain(): void {
    this.savedMessage.set('');
    this.photo.set(null);
    this.hasTriedWithoutPhoto.set(false);
    this.aiError.set('');
    this.copyMessage.set('');
    const current = this.existingProduct();
    this.draft.set(current ? valuesOfProduct(current) : null);
    this.categoryNotFound.set(false);
  }
}
