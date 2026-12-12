// Module #11   |   Owner: Eyad   |   URL: /ai/condition-checker[?item=<id>|?product=<id>]   (company / provider only, the route guard is set)
// The company picks an inventory item and sends 1 to 4 photos. The AI suggests a rating and lists what it sees.
// The company confirms or changes the rating; only then the item and its history are updated.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AiError, AiGateway, prepareImage } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { InventoryItem } from '@data/models/inventory-item.model';
import type { Product } from '@data/models/product.model';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, } from '@shared/ui';
import { CheckResultComponent, type ConfirmedRating } from './components/check-result.component';
import { PhotoUploaderComponent } from './components/photo-uploader.component';
import { inspectionEntry, itemLabel, itemsOfProduct, labelOfCondition, type PhotoMoment } from './condition-checker.logic';
import { conditionCheckerPrompt, type CheckAnswer } from './condition-checker.prompt';
import { ConditionCheckerService } from './condition-checker.service';

const NO_COMPANY_ERROR = 'Your account is not linked to a company yet, so there are no items to check.';
const LOAD_ERROR = 'We could not load your inventory. Please try again.';
const PHOTO_ERROR = 'We could not read one of the pictures. Try other pictures.';
const SAVE_ERROR = 'We could not save the rating. Please try again.';

@Component({
  selector: 'app-condition-checker-page',
  imports: [ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PhotoUploaderComponent, CheckResultComponent],
  template: `
    <section class="page">
      <header class="hero">
        <span class="badge">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9l-5.6 1.9L12 16.5l-1.9-5.6L4.5 9l5.6-1.4L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13z" fill="currentColor" /></svg>
          AI powered
        </span>
        <h1>AI Condition Checker</h1>
        <p class="lead">Check the condition of an item from photos. You decide the final rating.</p>
        <ul class="perks">
          <li>1 to 4 photos</li>
          <li>The AI suggests, you decide</li>
          <li>Saved only after you confirm</li>
        </ul>
      </header>

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="items().length === 0"
        emptyTitle="No tracked items yet"
        emptyMessage="Add your equipment in Inventory Management first, then come back to check its condition."
        (retry)="load()"
      >
        @if (savedMessage()) { <p class="banner saved" role="status">{{ savedMessage() }}</p> }

        @if (!answer()) {
          <form class="card" [formGroup]="form" (ngSubmit)="check()" novalidate>
            <app-form-field label="Item" [control]="form.controls.itemId" [required]="true">
              <select formControlName="itemId">
                <option value="">Choose an item…</option>
                @for (item of shownItems(); track item.id) { <option [value]="item.id">{{ labelOf(item) }}</option> }
              </select>
            </app-form-field>

            <app-form-field label="When were the photos taken?">
              <select formControlName="moment">
                <option value="before">Before the rental</option>
                <option value="after">After the rental</option>
              </select>
            </app-form-field>

            <app-photo-uploader [isBusy]="isChecking()" (photosChosen)="onPhotosChosen($event)" />
            @if (hasTriedWithoutPhotos()) { <p class="problem" role="alert">Choose at least one photo.</p> }

            <button type="submit" class="primary" [disabled]="isChecking()">{{ isChecking() ? 'The AI is looking at the photos…' : 'Check the condition' }}</button>
          </form>
        }

        @if (aiError()) { <p class="banner problem" role="alert">{{ aiError() }}</p> }
        @if (saveError()) { <p class="banner problem" role="alert">{{ saveError() }}</p> }

        @if (answer(); as checked) {
          @if (selectedItem(); as item) {
            <p class="banner note">Item: <strong>{{ labelOf(item) }}</strong></p>
            <app-check-result [answer]="checked" [currentCondition]="item.condition" [isBusy]="isSaving()" (saveClicked)="onSaveClicked($event)" (cancelClicked)="cancel()" />
          }
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="pendingRating() !== null"
        title="Save this rating?"
        [message]="confirmMessage()"
        confirmLabel="Save rating"
        cancelLabel="Cancel"
        (confirmed)="onConfirm()"
        (cancelled)="pendingRating.set(null)"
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
    select { inline-size: 100%; max-inline-size: 28rem; }
    .problem { color: var(--c-danger); }
    .saved { color: var(--c-success); }
    .note { color: var(--c-muted); }
  `,
})
export class ConditionCheckerPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly gateway = inject(AiGateway);
  private readonly checker = inject(ConditionCheckerService);

  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly items = signal<InventoryItem[]>([]);
  readonly products = signal<Product[]>([]);
  /** Other pages link here with ?product=<id> to show only the items of one product. */
  private readonly linkedProductId = this.route.snapshot.queryParamMap.get('product');
  readonly shownItems = computed(() => itemsOfProduct(this.items(), this.linkedProductId));

  readonly form = new FormGroup({
    itemId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    moment: new FormControl<PhotoMoment>('after', { nonNullable: true }),
  });
  private readonly photos = signal<File[]>([]);
  readonly hasTriedWithoutPhotos = signal(false);
  readonly isChecking = signal(false);
  readonly aiError = signal('');
  readonly answer = signal<CheckAnswer | null>(null);
  /** The item and the moment of the check that is shown (the form can change while the result is open). */
  private readonly checked = signal<{ item: InventoryItem; moment: PhotoMoment } | null>(null);
  readonly selectedItem = computed(() => this.checked()?.item ?? null);

  readonly pendingRating = signal<ConfirmedRating | null>(null);
  readonly isSaving = signal(false);
  readonly saveError = signal('');
  readonly savedMessage = signal('');

  readonly confirmMessage = computed(() => {
    const pending = this.pendingRating();
    return pending ? `The rating of this item will be set to "${labelOfCondition(pending.rating)}" and the inspection is added to its history.` : '';
  });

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
      const inventory = await this.checker.loadInventory(companyId);
      this.items.set(inventory.items);
      this.products.set(inventory.products);
      // Other pages link here with ?item=<id>.
      const linkedItemId = this.route.snapshot.queryParamMap.get('item');
      if (linkedItemId && this.shownItems().some((item) => item.id === linkedItemId)) this.form.controls.itemId.setValue(linkedItemId);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  labelOf(item: InventoryItem): string {
    return itemLabel(item, this.products());
  }

  onPhotosChosen(files: File[]): void {
    this.photos.set(files);
    if (files.length > 0) this.hasTriedWithoutPhotos.set(false);
  }

  async check(): Promise<void> {
    this.form.markAllAsTouched();
    const item = this.items().find((candidate) => candidate.id === this.form.controls.itemId.value);
    if (this.photos().length === 0) this.hasTriedWithoutPhotos.set(true);
    if (!item || this.photos().length === 0 || this.isChecking()) return;

    this.isChecking.set(true);
    this.aiError.set('');
    this.saveError.set('');
    this.savedMessage.set('');
    try {
      const photos = await this.readPhotos(this.photos());
      if (photos === null) {
        this.aiError.set(PHOTO_ERROR);
        return;
      }
      const moment = this.form.controls.moment.value;
      const productName = this.products().find((product) => product.id === item.productId)?.name ?? 'Unknown product';
      const input = { productName, currentCondition: item.condition, photoCount: photos.length, moment };
      const result = await this.gateway.runJson(conditionCheckerPrompt, input, photos);
      this.checked.set({ item, moment });
      this.answer.set(result.data);
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.isChecking.set(false);
    }
  }

  /** The pictures as small data URLs (resized before they are sent), or null when the browser cannot read one of them. */
  private async readPhotos(files: File[]): Promise<string[] | null> {
    try {
      return await Promise.all(files.map((file) => prepareImage(file)));
    } catch {
      return null;
    }
  }

  onSaveClicked(confirmed: ConfirmedRating): void {
    this.pendingRating.set(confirmed);
  }

  /** The company changed its mind: the result is thrown away and the item stays as it was. */
  cancel(): void {
    this.answer.set(null);
    this.checked.set(null);
    this.pendingRating.set(null);
    this.saveError.set('');
    this.photos.set([]);
  }

  async onConfirm(): Promise<void> {
    const confirmed = this.pendingRating();
    this.pendingRating.set(null);
    const result = this.answer();
    const target = this.checked();
    const userId = this.auth.profile()?.id;
    if (!confirmed || !result || !target || !userId || this.isSaving()) return;

    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const entry = inspectionEntry({
        rating: confirmed.rating,
        suggestedRating: result.rating,
        confidence: result.confidence,
        findings: result.findings,
        moment: target.moment,
        companyNote: confirmed.companyNote,
        byUserId: userId,
        now: new Date(),
      });
      const saved = await this.checker.saveInspection(target.item, confirmed.rating, entry);
      this.items.update((all) => all.map((item) => (item.id === saved.id ? saved : item)));
      this.savedMessage.set(`Saved. ${this.labelOf(saved)} is now rated "${labelOfCondition(saved.condition)}" and the inspection is in its history.`);
      this.cancel();
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }
}
