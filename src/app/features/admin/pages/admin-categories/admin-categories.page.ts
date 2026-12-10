// Page #56   |   Owner: Raghad   |   URL: /admin/categories
// CRUD categories.
// Data used: categories
// YOUR PROMPT: run  npm run task -- 56  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import type { Category } from '@data/models/category.model';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';

@Component({
  selector: 'app-admin-categories-page',
  imports: [ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <app-page-header title="Manage categories" />
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <app-form-field label="Name" [control]="form.controls.name"><input [formControl]="form.controls.name" /></app-form-field>
        <app-form-field label="Arabic name" [control]="form.controls.nameAr"><input [formControl]="form.controls.nameAr" /></app-form-field>
        <app-form-field label="Slug" [control]="form.controls.slug" hint="Leave empty to generate from the English name"><input [formControl]="form.controls.slug" /></app-form-field>
        <app-form-field label="Icon" [control]="form.controls.icon"><input [formControl]="form.controls.icon" /></app-form-field>
        <app-form-field label="Sort order" [control]="form.controls.sortOrder"><input type="number" [formControl]="form.controls.sortOrder" /></app-form-field>
        <label>Type <select [formControl]="form.controls.type"><option value="product">Product</option><option value="service">Service</option><option value="venue">Venue</option><option value="catering">Catering</option></select></label>
        <label><input type="checkbox" [formControl]="form.controls.isActive" /> Active</label>
        <button type="submit" [disabled]="isSaving()">{{ editingId() ? 'Save changes' : 'Add category' }}</button>
        <button type="button" (click)="reset()" [disabled]="isSaving()">Reset</button>
      </form>
      @if (actionError()) { <p role="alert">{{ actionError() }}</p> }
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="items().length === 0" emptyTitle="No categories yet" (retry)="load()">
        @for (item of sorted(); track item.id) {
          <article><h2>{{ item.name }} / {{ item.nameAr }}</h2><p>{{ item.slug }} · {{ item.sortOrder }}</p>
            <button type="button" (click)="edit(item)" [disabled]="isSaving()">Edit</button>
            <button type="button" (click)="move(item, -1)" [disabled]="isSaving() || $first">Up</button>
            <button type="button" (click)="move(item, 1)" [disabled]="isSaving() || $last">Down</button>
            <button type="button" (click)="askDelete(item)" [disabled]="isSaving()">Delete</button>
          </article>
        }
      </app-data-state>
      <app-confirm-dialog [open]="pendingDelete() !== null" title="Delete category?" confirmLabel="Delete" [danger]="true" (confirmed)="remove()" (cancelled)="pendingDelete.set(null)" />
    </section>
  `,
})
export class AdminCategoriesPage {
  private readonly repository = inject(CategoriesRepository);
  private readonly products = inject(ProductsRepository);
  readonly items = signal<Category[]>([]);
  readonly sorted = computed(() => [...this.items()].sort((first, second) => first.sortOrder - second.sortOrder));
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly actionError = signal('');
  readonly editingId = signal('');
  readonly pendingDelete = signal<Category | null>(null);
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80), Validators.pattern(/\S/)] }),
    nameAr: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80), Validators.pattern(/\S/)] }),
    slug: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)] }),
    icon: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] }),
    sortOrder: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)] }),
    type: new FormControl<Category['type']>('product', { nonNullable: true, validators: [Validators.required] }),
    isActive: new FormControl(true, { nonNullable: true }),
  });
  constructor() { void this.load(); }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try { this.items.set(await firstValueFrom(this.repository.list())); }
    catch { this.error.set('Could not load categories. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
  edit(item: Category): void { this.editingId.set(item.id); this.form.patchValue({ ...item, nameAr: item.nameAr ?? '' }); }
  reset(): void { this.editingId.set(''); this.form.reset(); }
  async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.isSaving()) return;
    const values = this.form.getRawValue();
    const slug = values.slug || values.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slug || this.items().some(item => item.slug === slug && item.id !== this.editingId())) { this.actionError.set('Choose a unique non-empty slug.'); return; }
    this.isSaving.set(true); this.actionError.set('');
    try {
      const payload = { ...values, name: values.name.trim(), nameAr: values.nameAr.trim(), slug };
      if (this.editingId()) await firstValueFrom(this.repository.update(this.editingId(), payload));
      else await firstValueFrom(this.repository.create(payload));
      this.reset(); await this.load();
    } catch { this.actionError.set('Could not save category. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
  async askDelete(item: Category): Promise<void> {
    this.isSaving.set(true); this.actionError.set('');
    try {
      const products = await firstValueFrom(this.products.list({ categoryId: item.id }));
      if (products.length) { this.actionError.set('This category is used by products and cannot be deleted.'); return; }
      this.pendingDelete.set(item);
    } catch { this.actionError.set('Could not check category usage. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
  async remove(): Promise<void> {
    const item = this.pendingDelete();
    if (!item || this.isSaving()) return;
    this.pendingDelete.set(null); this.isSaving.set(true); this.actionError.set('');
    try {
      const products = await firstValueFrom(this.products.list({ categoryId: item.id }));
      if (products.length) { this.actionError.set('This category is now used by products.'); return; }
      await firstValueFrom(this.repository.delete(item.id)); await this.load();
    } catch { this.actionError.set('Could not delete category. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
  async move(item: Category, direction: number): Promise<void> {
    const ordered = [...this.sorted()];
    const index = ordered.findIndex(category => category.id === item.id);
    const otherIndex = index + direction;
    if (index < 0 || otherIndex < 0 || otherIndex >= ordered.length || this.isSaving()) return;
    [ordered[index], ordered[otherIndex]] = [ordered[otherIndex], ordered[index]];
    this.isSaving.set(true); this.actionError.set('');
    try {
      // Normalise every position so equal sort numbers still move predictably.
      for (const [position, category] of ordered.entries()) {
        if (category.sortOrder !== position) await firstValueFrom(this.repository.update(category.id, { sortOrder: position }));
      }
      await this.load();
    } catch { this.actionError.set('Could not reorder categories. Reload before retrying.'); await this.load(); }
    finally { this.isSaving.set(false); }
  }
}
