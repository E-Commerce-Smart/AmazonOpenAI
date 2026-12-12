// Page #54   |   Owner: Raghad   |   URL: /admin/products
// Review/moderate products.
// Data used: products
// YOUR PROMPT: run  npm run task -- 54  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import type { Category } from '@data/models/category.model';
import type { Product } from '@data/models/product.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';

@Component({
  selector: 'app-admin-products-page',
  imports: [CurrencyPipe, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  styleUrls: ['../../raghad-palette.scss', '../../admin-polish.scss', './product-table.scss'],
  template: `
    <section class="admin-page">
      <header class="admin-hero">
        <p class="eyebrow">ADMINISTRATION <span aria-hidden="true">✦</span> Curated marketplace</p>
        <app-page-header title="Manage products" subtitle="Review products, refine your catalog, and keep every listing event-ready." />
      </header>
      <div class="filters" role="group" aria-label="Filter products">
        <label>Search <input #searchInput (input)="search.set(searchInput.value); page.set(1)" /></label>
        <label>Company <select #companyInput [value]="company()" (change)="company.set(companyInput.value); page.set(1)"><option value="">All companies</option>@for (option of companyOptions(); track option.id) { <option [value]="option.id">{{ option.name }}</option> }</select></label>
        <label>Category <select #categoryInput [value]="category()" (change)="category.set(categoryInput.value); page.set(1)"><option value="">All categories</option>@for (option of categoryOptions(); track option.id) { <option [value]="option.id">{{ option.name }}</option> }</select></label>
        <label>Status <select #statusInput (change)="status.set(statusInput.value); page.set(1)"><option value="">All</option>@for (value of statuses; track value) { <option [value]="value">{{ value }}</option> }</select></label>
      </div>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="filtered().length === 0" emptyTitle="No products found" (retry)="load()">
        <div class="product-table-scroll" role="region" aria-label="Products" tabindex="0">
          <table class="product-table">
            <caption class="sr-only">Products with sale prices, publication status, and moderation actions</caption>
            <colgroup><col class="col-product" /><col class="col-category" /><col class="col-price" /><col class="col-status" /><col class="col-actions" /></colgroup>
            <thead><tr>
              <th scope="col">Product</th><th scope="col">Category</th><th scope="col">Sale price</th>
              <th scope="col">Status</th><th scope="col">Actions</th>
            </tr></thead>
            <tbody>
              @for (product of visible(); track product.id) {
                <tr>
                  <th scope="row"><div class="product-cell">
                    @if (product.images?.[0]; as photo) { <img [src]="photo" [alt]="product.name" width="52" height="52" loading="lazy" /> }
                    @else { <span class="photo-placeholder" aria-label="No product image">—</span> }
                    <div><strong>{{ product.name }}</strong><small>{{ product.condition }} · {{ product.location?.city || 'Location not specified' }}</small><small>{{ product.company.name }}</small></div>
                  </div></th>
                  <td data-label="Category">{{ categoryName(product.categoryId) }}</td>
                  <td data-label="Sale price" class="price">@if (product.salePrice != null) { {{ product.salePrice | currency:product.currency:'code' }} } @else { — }</td>
                  <td data-label="Status"><app-status-badge [status]="product.status" /></td>
                  <td data-label="Actions"><div class="row-actions">
                    <button type="button" (click)="openDetails(product)" aria-haspopup="dialog" [attr.aria-label]="'Details for ' + product.name">Details</button>
                    <button class="primary" type="button" (click)="setStatus(product, product.status === 'published' ? 'hidden' : 'published')" [disabled]="isSaving()">{{ product.status === 'published' ? 'Hide' : 'Publish' }}</button>
                    <button type="button" (click)="setStatus(product, 'pending-review')" [disabled]="isSaving()">Send for review</button>
                    <button class="danger-outline" type="button" (click)="pendingDelete.set(product)" [disabled]="isSaving()" [attr.aria-label]="'Delete ' + product.name">Delete</button>
                  </div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [total]="filtered().length" [pageSize]="10" [(page)]="page" />
      </app-data-state>
      <dialog #productDialog class="product-dialog" aria-labelledby="product-details-title" (close)="selected.set(null)">
        @if (selected(); as product) {
          <header class="dialog-heading"><div><p class="eyebrow">Product details</p><h2 id="product-details-title">{{ product.name }}</h2></div>
            <button type="button" autofocus (click)="productDialog.close()">Close</button>
          </header>
          <div class="dialog-summary">
            @if (product.images?.[0]; as photo) { <img [src]="photo" [alt]="product.name" /> }
            <div><app-status-badge [status]="product.status" /><p>{{ product.description || 'No description provided.' }}</p></div>
          </div>
          <dl class="dialog-fields">
            <div><dt>Company</dt><dd>{{ product.company.name }}</dd></div>
            <div><dt>Category</dt><dd>{{ categoryName(product.categoryId) }}</dd></div>
            <div><dt>Condition</dt><dd>{{ product.condition }}</dd></div>
            <div><dt>Location</dt><dd>{{ product.location?.city || 'Not specified' }}</dd></div>
            <div><dt>Sale price</dt><dd>@if (product.salePrice != null) { {{ product.salePrice | currency:product.currency:'code' }} } @else { Not offered }</dd></div>
            <div><dt>Daily rent</dt><dd>@if (product.rentPriceDaily != null) { {{ product.rentPriceDaily | currency:product.currency:'code' }} } @else { Not offered }</dd></div>
            <div><dt>Quantity</dt><dd>{{ product.quantity?.total ?? 0 }}</dd></div>
            <div><dt>Sold</dt><dd>{{ product.quantity?.sold ?? 0 }}</dd></div>
          </dl>
          @if (product.specifications?.length) {
            <h3>Specifications</h3><dl class="dialog-fields">@for (spec of product.specifications; track $index) { <div><dt>{{ spec.label }}</dt><dd>{{ spec.value }}</dd></div> }</dl>
          }
        }
      </dialog>
      @if (actionError()) { <p role="alert">{{ actionError() }}</p> }
      <app-confirm-dialog [open]="pendingDelete() !== null" title="Delete product?" confirmLabel="Delete" [danger]="true" (confirmed)="remove()" (cancelled)="pendingDelete.set(null)" />
    </section>
  `,
})
export class AdminProductsPage {
  private readonly repository = inject(ProductsRepository);
  private readonly categoriesRepository = inject(CategoriesRepository);
  readonly categories = signal<Category[]>([]);
  readonly items = signal<Product[]>([]);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly actionError = signal('');
  readonly search = signal('');
  readonly company = signal('');
  readonly category = signal('');
  readonly status = signal('');
  readonly page = signal(1);
  readonly selected = signal<Product | null>(null);
  readonly pendingDelete = signal<Product | null>(null);
  readonly statuses: Product['status'][] = ['draft', 'pending-review', 'published', 'hidden', 'rejected'];
  readonly companyOptions = computed(() => {
    const companies = new Map<string, string>();
    for (const product of this.items()) {
      if (product.companyId) companies.set(product.companyId, product.company?.name || product.companyId);
    }
    return Array.from(companies, ([id, name]) => ({ id, name })).sort((first, second) => first.name.localeCompare(second.name));
  });
  readonly categoryOptions = computed(() => Array.from(new Set(this.items().map(product => product.categoryId).filter(Boolean)))
    .map(id => ({ id, name: this.categoryName(id) })).sort((first, second) => first.name.localeCompare(second.name)));
  readonly filtered = computed(() => this.items().filter(item =>
    item.name.toLowerCase().includes(this.search().trim().toLowerCase()) &&
    (!this.company() || item.companyId === this.company()) &&
    (!this.category() || item.categoryId === this.category()) &&
    (!this.status() || item.status === this.status())));
  readonly visible = computed(() => pageSlice(this.filtered(), this.page(), 10));
  private readonly productDialog = viewChild.required<ElementRef<HTMLDialogElement>>('productDialog');
  constructor() { void this.load(); }
  openDetails(product: Product): void {
    this.selected.set(product);
    this.productDialog().nativeElement.showModal();
  }
  categoryName(id: string): string {
    return this.categories().find(category => category.id === id)?.name ?? id;
  }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try {
      const [products, categories] = await Promise.all([
        firstValueFrom(this.repository.list()),
        firstValueFrom(this.categoriesRepository.list()).catch(() => [] as Category[]),
      ]);
      this.items.set(products);
      this.categories.set(categories);
    }
    catch { this.error.set('Could not load products. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
  async setStatus(product: Product, status: Product['status']): Promise<void> {
    if (this.isSaving()) return;
    this.isSaving.set(true); this.actionError.set('');
    try {
      const updated = await firstValueFrom(this.repository.update(product.id, { status }));
      this.items.update(items => items.map(item => item.id === updated.id ? updated : item));
      if (this.selected()?.id === updated.id) this.selected.set(updated);
    } catch { this.actionError.set('Could not update product. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
  async remove(): Promise<void> {
    const product = this.pendingDelete();
    if (!product || this.isSaving()) return;
    this.pendingDelete.set(null); this.isSaving.set(true); this.actionError.set('');
    try {
      await firstValueFrom(this.repository.delete(product.id));
      this.items.update(items => items.filter(item => item.id !== product.id));
      if (this.selected()?.id === product.id) this.selected.set(null);
      this.page.set(1);
    } catch { this.actionError.set('Could not delete product. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
}
