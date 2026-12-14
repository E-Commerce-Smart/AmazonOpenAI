import { ADMIN_SERVICE_GROUPS } from '../../services/admin-service-groups';
import { newestFirst } from '@shared/utils/newest-first';
import { CateringRepository } from '@data/repositories/catering.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
// URL: /admin/categories
// CRUD categories.
// Data used: categories
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom, timeout } from 'rxjs';
import type { Category } from '@data/models/category.model';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';

@Component({
  selector: 'app-admin-categories-page',
  imports: [ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  styleUrls: ['../../raghad-palette.scss', '../../admin-polish.scss', './category-table.scss'],
  template: `
    <section class="admin-page">
      <header class="admin-hero">
        <p class="eyebrow">ADMINISTRATION <span aria-hidden="true">✦</span> Catalog organization</p>
        <app-page-header title="Manage categories" subtitle="Give every offering a place with a beautifully organized catalog." />
        <div class="category-toolbar"><button type="button" class="primary" (click)="openCreate()" aria-haspopup="dialog">Add category</button></div>
      </header>
      <dialog #categoryDialog class="category-dialog" aria-labelledby="category-form-title" (close)="reset()" (cancel)="isSaving() && $event.preventDefault()">
      <form class="category-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="form-heading"><h2 id="category-form-title">{{ editingId() ? 'Edit category' : 'Add category' }}</h2><button type="button" (click)="categoryDialog.close()" [disabled]="isSaving()">Close</button></div>
        <app-form-field label="Name" [control]="form.controls.name"><input [formControl]="form.controls.name" /></app-form-field>
        <app-form-field label="Arabic name" [control]="form.controls.nameAr"><input [formControl]="form.controls.nameAr" /></app-form-field>
        <app-form-field label="Slug" [control]="form.controls.slug" hint="Optional. Use letters or numbers separated by hyphens, e.g. event-planning or تخطيط-فعاليات. Leave empty to generate automatically."><input [formControl]="form.controls.slug" /></app-form-field>
        <app-form-field label="Icon" [control]="form.controls.icon"><input [formControl]="form.controls.icon" /></app-form-field>
        <app-form-field label="Sort order" [control]="form.controls.sortOrder"><input type="number" [formControl]="form.controls.sortOrder" /></app-form-field>
        <label>Type <select [formControl]="form.controls.type"><option value="product">Product</option><option value="service">Service</option>@for (group of serviceGroups; track group.value) { <option [value]="group.value">{{ group.label }}</option> }</select></label>
        <label class="active-field"><input type="checkbox" [formControl]="form.controls.isActive" /> Active</label>
        <div class="form-actions"><button class="primary" type="submit" [disabled]="isSaving()">{{ editingId() ? 'Save changes' : 'Add category' }}</button>
        <button type="button" (click)="reset()" [disabled]="isSaving()">Reset</button></div>
        @if (actionError()) { <p class="form-error" role="alert">{{ actionError() }}</p> }
      </form>
      </dialog>
      @if (actionError() && !categoryDialog.open) { <p role="alert">{{ actionError() }}</p> }
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="items().length === 0" emptyTitle="No categories yet" (retry)="load()">
        <div class="category-table-wrap" role="region" aria-label="Categories" tabindex="0">
          <table class="category-table">
            <caption class="sr-only">Categories, types, display order, status, and management actions</caption>
            <colgroup><col class="col-category" /><col class="col-type" /><col class="col-order" /><col class="col-status" /><col class="col-actions" /></colgroup>
            <thead><tr><th scope="col">Category</th><th scope="col">Type</th><th scope="col">Sort order</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              @for (item of sorted(); track item.id) {
                <tr>
                  <th scope="row"><strong>{{ item.name }}</strong>@if (item.nameAr) { <small lang="ar" dir="auto">{{ item.nameAr }}</small> }<small>{{ item.slug }}</small></th>
                  <td data-label="Type" class="category-type">{{ item.type }}</td>
                  <td data-label="Sort order">{{ item.sortOrder }}</td>
                  <td data-label="Status"><span class="category-status" [class.inactive]="!item.isActive">{{ item.isActive ? 'Active' : 'Inactive' }}</span></td>
                  <td data-label="Actions"><div class="row-actions">
                    <button class="primary" type="button" (click)="edit(item)" [disabled]="isSaving()" [attr.aria-label]="'Edit ' + item.name">Edit</button>
                    <button class="danger-outline" type="button" (click)="askDelete(item)" [disabled]="isSaving()" [attr.aria-label]="'Delete ' + item.name">Delete</button>
                  </div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </app-data-state>
      <app-confirm-dialog [open]="pendingDelete() !== null" title="Delete category?" confirmLabel="Delete" [danger]="true" (confirmed)="remove()" (cancelled)="pendingDelete.set(null)" />
    </section>
  `,
})
export class AdminCategoriesPage {
  readonly serviceGroups = ADMIN_SERVICE_GROUPS;
  private readonly repository = inject(CategoriesRepository);
  private readonly services = inject(ServicesRepository);
  private readonly venues = inject(VenuesRepository);
  private readonly catering = inject(CateringRepository);
  private readonly products = inject(ProductsRepository);
  readonly items = signal<Category[]>([]);
  readonly sorted = computed(() => newestFirst(this.items()));
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly actionError = signal('');
  readonly editingId = signal('');
  readonly pendingDelete = signal<Category | null>(null);
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80), Validators.pattern(/\S/)] }),
    nameAr: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80), Validators.pattern(/\S/)] }),
    slug: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u)] }),
    icon: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] }),
    sortOrder: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)] }),
    type: new FormControl<string>('product', { nonNullable: true, validators: [Validators.required] }),
    isActive: new FormControl(true, { nonNullable: true }),
  });
  private readonly categoryDialog = viewChild.required<ElementRef<HTMLDialogElement>>('categoryDialog');
  constructor() { void this.load(); }
  openCreate(): void {
    this.reset();
    this.actionError.set('');
    this.categoryDialog().nativeElement.showModal();
  }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try { this.items.set(await firstValueFrom(this.repository.list())); }
    catch { this.error.set('Could not load categories. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
  edit(item: Category): void {
    this.editingId.set(item.id);
    this.form.patchValue({ ...item, type: item.type === 'service' ? item.serviceKind ?? 'service' : item.type, nameAr: item.nameAr ?? '' });
    this.actionError.set('');
    this.categoryDialog().nativeElement.showModal();
  }
  reset(): void { this.editingId.set(''); this.form.reset(); }
  async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.isSaving()) return;
    if (this.form.invalid) {
      this.actionError.set(this.form.controls.slug.invalid ? 'Use letters or numbers separated by hyphens in Slug, or leave it empty to generate automatically.' : 'Please complete the required fields and correct the highlighted values.');
      return;
    }
    const values = this.form.getRawValue();
    const slug = values.slug || values.name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    if (!slug || this.items().some(item => item.slug === slug && item.id !== this.editingId())) { this.actionError.set('Choose a unique non-empty slug.'); return; }
    this.isSaving.set(true); this.actionError.set('');
    try {
      const isServiceGroup = !['product', 'service', 'venue', 'catering'].includes(values.type);
      const type = (isServiceGroup ? 'service' : values.type) as Category['type'];
      const serviceKind = isServiceGroup ? values.type as Category['serviceKind'] : null;
      const payload = { ...values, type, serviceKind, name: values.name.trim(), nameAr: values.nameAr.trim(), slug };
      if (this.editingId()) await firstValueFrom(this.repository.update(this.editingId(), payload).pipe(timeout(15000)));
      else await firstValueFrom(this.repository.create(payload).pipe(timeout(15000)));
      this.categoryDialog().nativeElement.close(); this.reset(); await this.load();
    } catch { this.actionError.set('Could not save category. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
  private async categoryUsage(categoryId: string) {
    const lists = await Promise.all([firstValueFrom(this.products.list({ categoryId })), firstValueFrom(this.services.list({ categoryId })), firstValueFrom(this.venues.list({ categoryId })), firstValueFrom(this.catering.list({ categoryId }))]);
    return lists.flat();
  }
  async askDelete(item: Category): Promise<void> {
    this.isSaving.set(true); this.actionError.set('');
    try {
      const products = await this.categoryUsage(item.id);
      if (products.length) { this.actionError.set('This category is used by products or other listings and cannot be deleted.'); return; }
      this.pendingDelete.set(item);
    } catch { this.actionError.set('Could not check category usage. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
  async remove(): Promise<void> {
    const item = this.pendingDelete();
    if (!item || this.isSaving()) return;
    this.pendingDelete.set(null); this.isSaving.set(true); this.actionError.set('');
    try {
      const products = await this.categoryUsage(item.id);
      if (products.length) { this.actionError.set('This category is now used by products or other listings.'); return; }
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
