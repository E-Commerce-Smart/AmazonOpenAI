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
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent } from '@shared/ui';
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
  imports: [ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PhotoFieldComponent, ListingFormComponent],
  template: `
    <section class="page">
      <app-page-header title="AI Seller Assistant" subtitle="Send a product photo and get a listing you can review." />

      <app-data-state [loading]="isLoading()" [error]="loadError()" (retry)="load()">
        @if (productError()) { <p class="problem" role="alert">{{ productError() }}</p> }

        @if (savedMessage()) {
          <p class="saved" role="status">{{ savedMessage() }}</p>
          <button type="button" (click)="startAgain()">Write another listing</button>
        } @else {
          @if (existingProduct(); as product) { <p class="note">Improving: <strong>{{ product.name }}</strong></p> }

          <form (submit)="onFormSubmit($event)" novalidate>
            <app-photo-field [required]="!existingProduct()" [isBusy]="isWriting()" (photoChosen)="onPhotoChosen($event)" />
            @if (hasTriedWithoutPhoto()) { <p class="problem" role="alert">Choose a photo of the product.</p> }
            <button type="submit" [disabled]="isWriting()">{{ isWriting() ? 'The AI is writing…' : draft() ? 'Write it again' : 'Write my listing' }}</button>
          </form>

          @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }
          @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }
          @if (copyMessage()) { <p class="note" role="status">{{ copyMessage() }}</p> }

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
