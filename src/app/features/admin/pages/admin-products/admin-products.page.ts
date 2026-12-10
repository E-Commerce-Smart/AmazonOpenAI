// Page #54   |   Owner: Raghad   |   URL: /admin/products
// Review/moderate products.
// Data used: products
// YOUR PROMPT: run  npm run task -- 54  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Product } from '@data/models/product.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';

@Component({
  selector: 'app-admin-products-page',
  imports: [ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <app-page-header title="Manage products" />
      <div class="filters">
        <label>Search <input #searchInput (input)="search.set(searchInput.value); page.set(1)" /></label>
        <label>Company <input #companyInput (input)="company.set(companyInput.value); page.set(1)" /></label>
        <label>Category <input #categoryInput (input)="category.set(categoryInput.value); page.set(1)" /></label>
        <label>Status <select #statusInput (change)="status.set(statusInput.value); page.set(1)"><option value="">All</option>@for (value of statuses; track value) { <option [value]="value">{{ value }}</option> }</select></label>
      </div>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="filtered().length === 0" emptyTitle="No products found" (retry)="load()">
        @for (product of visible(); track product.id) {
          <article>
            @if (product.images?.[0]; as photo) { <img [src]="photo" [alt]="product.name" width="80" height="80" /> }
            <h2>{{ product.name }}</h2><p>{{ product.company.name }} · {{ product.categoryId }}</p>
            <p>Sale: {{ product.salePrice ?? '—' }} · Daily rent: {{ product.rentPriceDaily ?? '—' }} {{ product.currency }}</p>
            <app-status-badge [status]="product.status" />
            <button type="button" (click)="selected.set(product)">Details</button>
            <button type="button" (click)="setStatus(product, product.status === 'published' ? 'hidden' : 'published')" [disabled]="isSaving()">{{ product.status === 'published' ? 'Hide' : 'Publish' }}</button>
            <button type="button" (click)="setStatus(product, 'pending-review')" [disabled]="isSaving()">Send for review</button>
            <button type="button" (click)="pendingDelete.set(product)" [disabled]="isSaving()">Delete</button>
          </article>
        }
        <app-pagination [total]="filtered().length" [pageSize]="10" [(page)]="page" />
      </app-data-state>
      @if (selected(); as product) { <section aria-label="Product details"><h2>{{ product.name }}</h2><p>{{ product.description }}</p><p>Company: {{ product.companyId }}</p><button type="button" (click)="selected.set(null)">Close details</button></section> }
      @if (actionError()) { <p role="alert">{{ actionError() }}</p> }
      <app-confirm-dialog [open]="pendingDelete() !== null" title="Delete product?" confirmLabel="Delete" [danger]="true" (confirmed)="remove()" (cancelled)="pendingDelete.set(null)" />
    </section>
  `,
  styles: `.filters { display: flex; flex-wrap: wrap; gap: var(--space-3); } article { padding-block: var(--space-3); border-block-end: 1px solid var(--c-border); } button { margin-inline-end: var(--space-2); }`,
})
export class AdminProductsPage {
  private readonly repository = inject(ProductsRepository);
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
  readonly filtered = computed(() => this.items().filter(item =>
    item.name.toLowerCase().includes(this.search().trim().toLowerCase()) &&
    (!this.company() || item.companyId === this.company()) &&
    (!this.category() || item.categoryId === this.category()) &&
    (!this.status() || item.status === this.status())));
  readonly visible = computed(() => pageSlice(this.filtered(), this.page(), 10));
  constructor() { void this.load(); }
  async load(): Promise<void> {
    this.isLoading.set(true); this.error.set('');
    try { this.items.set(await firstValueFrom(this.repository.list())); }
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
