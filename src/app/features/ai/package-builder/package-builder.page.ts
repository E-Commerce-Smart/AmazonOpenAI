// Module #12   |   Owner: Eyad   |   URL: /ai/package-builder   (company / provider only, the route guard is set)
// The company gives an event type and a number of guests. The AI picks items from the company's OWN catalog.
// Prices, quantities and the total are calculated in code. The package is saved as a DRAFT, only after the company confirms.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import { quantity } from '@core/validation/validators';
import type { Company } from '@data/models/company.model';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, } from '@shared/ui';
import { PackageLinesComponent } from './components/package-lines.component';
import {
  MAX_DISCOUNT_PERCENT,
  PACKAGE_CURRENCY,
  catalogForPrompt,
  clampQuantity,
  linesFromSuggestion,
  subtotalOf,
  totalAfterDiscount,
  type CatalogEntry,
  type PackageLine,
} from './package-builder.logic';
import { packageBuilderPrompt } from './package-builder.prompt';
import { PackageBuilderService } from './package-builder.service';

const EVENT_TYPES = ['wedding', 'conference', 'exhibition', 'birthday', 'graduation', 'corporate', 'other'];
const MAX_ATTENDEES = 100_000;
const MAX_BUDGET = 10_000_000;
const NO_COMPANY_ERROR = 'Your account is not linked to a company yet, so there are no items to build a package from.';
const LOAD_ERROR = 'We could not load your items. Please try again.';
const SAVE_ERROR = 'We could not save the package. Please try again.';

@Component({
  selector: 'app-package-builder-page',
  imports: [DecimalPipe, ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PackageLinesComponent],
  template: `
    <section class="page">
      <header class="hero">
        <span class="badge">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9l-5.6 1.9L12 16.5l-1.9-5.6L4.5 9l5.6-1.4L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13z" fill="currentColor" /></svg>
          AI powered
        </span>
        <h1>AI Package Builder</h1>
        <p class="lead">Build an event package from your own products and services.</p>
        <ul class="perks">
          <li>Only items from your catalog</li>
          <li>You edit quantities and discount</li>
          <li>Saved as a draft, never published</li>
        </ul>
      </header>

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="catalog().length === 0"
        emptyTitle="Nothing to build a package from"
        emptyMessage="You need published products or services with a price in JOD. Add them first, then come back."
        (retry)="load()"
      >
        <form class="card" [formGroup]="form" (ngSubmit)="onBuildClick()" novalidate>
          <div class="grid">
          <app-form-field label="Event type">
            <select formControlName="eventType">
              @for (type of eventTypes; track type) { <option [value]="type">{{ type }}</option> }
            </select>
          </app-form-field>
          <app-form-field label="Guests" [control]="form.controls.attendees" [required]="true">
            <input type="number" formControlName="attendees" min="1" inputmode="numeric" />
          </app-form-field>
          <app-form-field label="Budget in JOD (optional)" [control]="form.controls.budget">
            <input type="number" formControlName="budget" min="1" inputmode="decimal" />
          </app-form-field>
          </div>
          <button type="submit" class="primary" [disabled]="isBuilding()">{{ isBuilding() ? 'The AI is building…' : hasPackage() ? 'Regenerate' : 'Build my package' }}</button>
        </form>

        @if (aiError()) { <p class="banner problem" role="alert">{{ aiError() }}</p> }
        @if (saveError()) { <p class="banner problem" role="alert">{{ saveError() }}</p> }
        @if (savedMessage()) { <p class="banner saved" role="status">{{ savedMessage() }}</p> }

        @if (hasPackage()) {
          <section class="result" aria-live="polite">
            <h2>Suggested package</h2>
            @if (rejectedCount() > 0) {
              <p class="banner note" role="status">The AI named {{ rejectedCount() }} item(s) that are not in your catalog. They were removed.</p>
            }

            <form [formGroup]="packageForm" novalidate>
              <app-form-field label="Package name" [control]="packageForm.controls.name" [required]="true">
                <input type="text" formControlName="name" maxlength="80" />
              </app-form-field>
              <app-form-field label="Description" [control]="packageForm.controls.description">
                <textarea formControlName="description" rows="3" maxlength="500"></textarea>
              </app-form-field>

              @if (lines().length === 0) {
                <p class="problem" role="alert">The package has no items. Regenerate it, or it cannot be saved.</p>
              } @else {
                <app-package-lines [lines]="lines()" [currency]="currency" (quantityChanged)="onQuantityChanged($event.line, $event.quantity)" (removed)="onLineRemoved($event)" />
              }

              <app-form-field label="Discount % (optional)" [control]="packageForm.controls.discountPercent" [hint]="'From 0 to ' + maxDiscount + '.'">
                <input type="number" formControlName="discountPercent" min="0" [max]="maxDiscount" inputmode="decimal" />
              </app-form-field>
            </form>

            <p>Items: {{ subtotal() | number: '1.2-2' }} {{ currency }}</p>
            <p class="price"><strong>Package price: {{ total() | number: '1.2-2' }} {{ currency }}</strong></p>
            @if (isOverBudget()) { <p class="problem" role="status">The package costs more than your budget.</p> }

            <p class="small">AI suggestion — check before you rely on it. The package is saved as a draft: nothing is published.</p>
            <button type="button" class="primary" (click)="onSaveClick()" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Save package' }}</button>
          </section>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="isConfirmOpen()"
        title="Save this package?"
        message="The package is saved as a draft. Customers cannot see it until you publish it."
        confirmLabel="Save package"
        cancelLabel="Cancel"
        (confirmed)="savePackage()"
        (cancelled)="isConfirmOpen.set(false)"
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
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: var(--space-3); }
    select, input[type='number'], input[type='text'], textarea { inline-size: 100%; max-inline-size: 28rem; }
    .result { margin-block-start: var(--space-4); padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }
    .result h2 { margin: 0 0 var(--space-3); font-family: var(--font-heading); font-size: var(--fs-lg); color: var(--c-heading); }
    .price { padding: var(--space-2) var(--space-3); border-radius: var(--radius); background: var(--c-surface-2); color: var(--c-heading); font-size: var(--fs-lg); }
    .small, .note { color: var(--c-muted); font-size: var(--fs-md); }
    .problem { color: var(--c-danger); }
    .saved { color: var(--c-success); }
  `,
})
export class PackageBuilderPage {
  private readonly auth = inject(AuthService);
  private readonly gateway = inject(AiGateway);
  private readonly builder = inject(PackageBuilderService);

  readonly eventTypes = EVENT_TYPES;
  readonly currency = PACKAGE_CURRENCY;
  readonly maxDiscount = MAX_DISCOUNT_PERCENT;

  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly company = signal<Company | null>(null);
  readonly catalog = signal<CatalogEntry[]>([]);

  readonly form = new FormGroup({
    eventType: new FormControl('wedding', { nonNullable: true }),
    attendees: new FormControl<number | null>(null, [Validators.required, quantity(1, MAX_ATTENDEES)]),
    budget: new FormControl<number | null>(null, [Validators.min(1), Validators.max(MAX_BUDGET)]),
  });
  readonly packageForm = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
    discountPercent: new FormControl<number | null>(null, [Validators.min(0), Validators.max(MAX_DISCOUNT_PERCENT)]),
  });

  readonly lines = signal<PackageLine[]>([]);
  readonly hasPackage = signal(false);
  readonly rejectedCount = signal(0);
  readonly isBuilding = signal(false);
  readonly aiError = signal('');
  /** The inputs of the package that is shown, so the saved package matches what the AI was asked. */
  private readonly builtFor = signal<{ eventType: string; attendees: number; budget: number | null } | null>(null);
  /** The discount typed by the company; the form value is read again every time it changes. */
  private readonly discountPercent = signal<number | null>(null);

  readonly subtotal = computed(() => subtotalOf(this.lines()));
  readonly total = computed(() => totalAfterDiscount(this.lines(), this.discountPercent()));
  readonly isOverBudget = computed(() => {
    const budget = this.builtFor()?.budget ?? null;
    return budget !== null && this.total() > budget;
  });

  readonly isConfirmOpen = signal(false);
  readonly isSaving = signal(false);
  readonly saveError = signal('');
  readonly savedMessage = signal('');

  constructor() {
    this.packageForm.controls.discountPercent.valueChanges.subscribe((value) => this.discountPercent.set(value));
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
      const loaded = await this.builder.loadCatalog(companyId);
      this.company.set(loaded.company);
      this.catalog.set(loaded.catalog);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  async onBuildClick(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.isBuilding()) return;

    const { eventType, attendees, budget } = this.form.getRawValue();
    const guests = attendees ?? 0;
    this.isBuilding.set(true);
    this.aiError.set('');
    this.saveError.set('');
    this.savedMessage.set('');
    try {
      const input = { eventType, attendees: guests, budget, catalog: catalogForPrompt(this.catalog()) };
      const result = await this.gateway.runJson(packageBuilderPrompt, input);
      const built = linesFromSuggestion(result.data.items, this.catalog(), guests);
      this.lines.set(built.lines);
      this.rejectedCount.set(built.rejectedCount);
      this.builtFor.set({ eventType, attendees: guests, budget });
      this.packageForm.patchValue({ name: result.data.name, description: result.data.description });
      this.hasPackage.set(true);
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.isBuilding.set(false);
    }
  }

  onQuantityChanged(line: PackageLine, newQuantity: number): void {
    const fixed = clampQuantity(newQuantity, line.maxQuantity);
    this.lines.update((all) => all.map((candidate) => (candidate === line ? { ...candidate, quantity: fixed } : candidate)));
  }

  onLineRemoved(line: PackageLine): void {
    this.lines.update((all) => all.filter((candidate) => candidate !== line));
  }

  onSaveClick(): void {
    this.packageForm.markAllAsTouched();
    if (this.packageForm.invalid || this.lines().length === 0 || this.isSaving()) return;
    this.isConfirmOpen.set(true);
  }

  async savePackage(): Promise<void> {
    this.isConfirmOpen.set(false);
    const company = this.company();
    const built = this.builtFor();
    if (!company || !built || this.lines().length === 0 || this.isSaving()) return;

    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const { name, description, discountPercent } = this.packageForm.getRawValue();
      await this.builder.savePackage({ name, description, eventType: built.eventType, attendees: built.attendees, discountPercent }, company, this.lines());
      this.savedMessage.set(`Saved "${name}" as a draft package. Publish it when you are ready.`);
      this.hasPackage.set(false);
      this.lines.set([]);
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }
}
