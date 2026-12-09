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
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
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
  imports: [DecimalPipe, ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, PackageLinesComponent],
  template: `
    <section class="page">
      <app-page-header title="AI Package Builder" subtitle="Build an event package from your own products and services." />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="catalog().length === 0"
        emptyTitle="Nothing to build a package from"
        emptyMessage="You need published products or services with a price in JOD. Add them first, then come back."
        (retry)="load()"
      >
        <form [formGroup]="form" (ngSubmit)="onBuildClick()" novalidate>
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
          <button type="submit" [disabled]="isBuilding()">{{ isBuilding() ? 'The AI is building…' : hasPackage() ? 'Regenerate' : 'Build my package' }}</button>
        </form>

        @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }
        @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }
        @if (savedMessage()) { <p class="saved" role="status">{{ savedMessage() }}</p> }

        @if (hasPackage()) {
          <section class="result" aria-live="polite">
            <h2>Suggested package</h2>
            @if (rejectedCount() > 0) {
              <p class="note" role="status">The AI named {{ rejectedCount() }} item(s) that are not in your catalog. They were removed.</p>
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
            <p><strong>Package price: {{ total() | number: '1.2-2' }} {{ currency }}</strong></p>
            @if (isOverBudget()) { <p class="problem" role="status">The package costs more than your budget.</p> }

            <p class="small">AI suggestion — check before you rely on it. The package is saved as a draft: nothing is published.</p>
            <button type="button" (click)="onSaveClick()" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Save package' }}</button>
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
    select, input[type='number'], input[type='text'], textarea { inline-size: 100%; max-inline-size: 28rem; }
    .result { border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); padding: var(--space-3); margin-block-start: var(--space-3); }
    .result h2 { margin: 0 0 var(--space-2); font-size: 1.15rem; }
    .small, .note { color: var(--c-muted); font-size: 0.9rem; }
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
