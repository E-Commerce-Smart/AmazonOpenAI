import { newestFirst } from '@shared/utils/newest-first';
import type { Order } from '@data/models/order.model';
import type { Rental } from '@data/models/rental.model';
import { productTracking } from './product-tracking';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import type { Company } from '@data/models/company.model';
// URL: /admin/products
// Review/moderate products.
// Data used: products
import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import type { Category } from '@data/models/category.model';
import type { Product } from '@data/models/product.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import { DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';

@Component({
  selector: 'app-admin-products-page',
  imports: [CurrencyPipe, DataStateComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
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
                    <div><strong>{{ product.name }}</strong><small>{{ product.condition }} · {{ product.location?.city || 'Location not specified' }}</small><small>{{ product.company.name }}</small>
                    </div>
                  </div></th>
                  <td data-label="Category">{{ categoryName(product.categoryId) }}</td>
                  <td data-label="Sale price" class="price">@if (product.salePrice != null) { {{ product.salePrice | currency:product.currency:'code' }} } @else { — }</td>
                  <td data-label="Status"><app-status-badge [status]="product.status" /></td>
                  <td data-label="Actions"><div class="row-actions">
                    <button type="button" (click)="openDetails(product)" aria-haspopup="dialog" [attr.aria-label]="'Details for ' + product.name">Details</button>
                    <button class="primary" type="button" (click)="setStatus(product, product.status === 'published' ? 'hidden' : 'published')" [disabled]="isSaving()">{{ product.status === 'published' ? 'Hide' : 'Publish' }}</button>
                    <button type="button" (click)="setStatus(product, 'pending-review')" [disabled]="isSaving() || product.status === 'pending-review'">Send for review</button>
                    <button class="danger-outline" type="button" (click)="requestDelete(product)" [disabled]="isSaving() || deleteChecking()" title="Delete product" [attr.aria-label]="'Delete ' + product.name">Delete</button>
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
      @if (actionMessage()) { <p role="status">{{ actionMessage() }}</p> }
      @if (actionError() && !pendingDelete()) { <p role="alert">{{ actionError() }}</p> }
      <dialog #deleteDialog class="product-dialog delete-product-dialog" aria-labelledby="delete-product-title" (close)="pendingDelete.set(null)" (cancel)="(isSaving() || deleteChecking()) && $event.preventDefault()">
        @if (pendingDelete(); as product) {
          <header class="dialog-heading"><h2 id="delete-product-title">{{ tracking().has(product.id) ? 'Cannot delete product' : 'Delete product?' }}</h2><button type="button" autofocus (click)="deleteDialog.close()" [disabled]="isSaving() || deleteChecking()">Close</button></header>
          <p><strong>{{ product.name }}</strong></p>
          @if (deleteChecking()) { <p role="status">Checking linked orders and rentals…</p> }
          @else if (!trackingKnown()) { <p role="alert">Could not check linked orders and rentals. Deletion is blocked until this check succeeds.</p><button type="button" (click)="requestDelete(product)">Retry check</button> }
          @else if (tracking().get(product.id); as usage) {
            <section class="product-tracking"><p role="alert">This product cannot be deleted because it is linked to orders or rentals. Hide it from the marketplace instead.</p>
              <p><strong>{{ usage.active ? 'In progress' : 'Linked transaction history' }}</strong> · {{ usage.orders.length }} orders · {{ usage.rentals.length }} rentals</p>
              <ul>@for (order of usage.orders; track $index) { <li><strong>{{ order.orderNo || order.id }}</strong><span>Order</span><app-status-badge [status]="order.status" /></li> }
              @for (rental of usage.rentals; track $index) { <li><strong>{{ rental.rentalNo || rental.id }}</strong><span>Rental</span><app-status-badge [status]="rental.status" /></li> }</ul>
            </section>
          } @else { <p>No linked orders or rentals were found. Are you sure you want to permanently delete this product?</p> }
          @if (actionError() && !pendingDelete()) { <p role="alert">{{ actionError() }}</p> }
          <footer class="delete-actions"><button type="button" (click)="deleteDialog.close()" [disabled]="isSaving() || deleteChecking()">Cancel</button><button class="danger-outline" type="button" (click)="remove()" [disabled]="isSaving() || deleteChecking() || !trackingKnown() || tracking().has(product.id)">{{ isSaving() ? 'Deleting…' : 'Delete product' }}</button></footer>
        }
      </dialog>
    </section>
  `,
})
export class AdminProductsPage {
  private readonly repository = inject(ProductsRepository);
  private readonly categoriesRepository = inject(CategoriesRepository);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly companiesRepository = inject(CompaniesRepository);
  readonly trackedOrders = signal<Order[]>([]);
  readonly trackedRentals = signal<Rental[]>([]);
  readonly trackingKnown = signal(false);
  readonly tracking = computed(() => productTracking(this.trackedOrders(), this.trackedRentals()));
  readonly deleteChecking = signal(false);
  private readonly deleteDialog = viewChild.required<ElementRef<HTMLDialogElement>>('deleteDialog');
  async requestDelete(product: Product): Promise<void> {
    if (this.isSaving() || this.deleteChecking()) return;
    this.actionError.set(''); this.pendingDelete.set(product);
    const dialog = this.deleteDialog().nativeElement; if (!dialog.open) dialog.showModal();
    this.deleteChecking.set(true); this.trackingKnown.set(false);
    try { await this.refreshTracking(); }
    catch { this.trackingKnown.set(false); }
    finally { this.deleteChecking.set(false); }
  }
  private async refreshTracking(): Promise<void> {
    const [orders, rentals] = await Promise.all([firstValueFrom(this.ordersRepository.list().pipe(timeout(15000))), firstValueFrom(this.rentalsRepository.list().pipe(timeout(15000)))]);
    this.trackedOrders.set(orders); this.trackedRentals.set(rentals); this.trackingKnown.set(true);
  }
  readonly companies = signal<Company[]>([]);
  readonly actionMessage = signal('');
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
    for (const company of this.companies()) companies.set(company.id, company.name);
    return Array.from(companies, ([id, name]) => ({ id, name })).sort((first, second) => first.name.localeCompare(second.name));
  });
  readonly categoryOptions = computed(() => Array.from(new Set(this.items().map(product => product.categoryId).filter(Boolean)))
    .map(id => ({ id, name: this.categoryName(id) })).sort((first, second) => first.name.localeCompare(second.name)));
  readonly filtered = computed(() => newestFirst(this.items()).filter(item =>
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
    this.isLoading.set(true); this.error.set(''); this.trackingKnown.set(false);
    try {
      const [products, categories, companies] = await Promise.all([
        firstValueFrom(this.repository.list()),
        firstValueFrom(this.categoriesRepository.list()).catch(() => [] as Category[]),
        firstValueFrom(this.companiesRepository.list()),
        this.refreshTracking().catch(() => { this.trackingKnown.set(false); }),
      ]);
      this.items.set(products);
      this.categories.set(categories); this.companies.set(companies);
    }
    catch { this.error.set('Could not load products. Please retry.'); }
    finally { this.isLoading.set(false); }
  }
  async setStatus(product: Product, status: Product['status']): Promise<void> {
    if (this.isSaving() || product.status === status) return;
    this.isSaving.set(true); this.actionError.set(''); this.actionMessage.set('');
    try {
      const updated = await firstValueFrom(this.repository.update(product.id, { status }));
      this.items.update(items => items.map(item => item.id === updated.id ? updated : item));
      if (this.selected()?.id === updated.id) this.selected.set(updated);
      this.actionMessage.set(status === 'pending-review' ? product.name + ' was sent for review.' : product.name + ': ' + status + '.');
    } catch { this.actionError.set('Could not update product. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
  async remove(): Promise<void> {
    const product = this.pendingDelete();
    if (!product || this.isSaving() || this.deleteChecking()) return;
    this.isSaving.set(true); this.actionError.set('');
    try {
      this.trackingKnown.set(false);
      await this.refreshTracking();
      if (this.tracking().has(product.id)) {
        this.actionError.set('This product is linked to orders or rentals and cannot be deleted. Hide it instead.'); return;
      }
      await firstValueFrom(this.repository.delete(product.id));
      this.items.update(items => items.filter(item => item.id !== product.id));
      if (this.selected()?.id === product.id) this.selected.set(null);
      this.page.set(1);
      this.pendingDelete.set(null);
      const dialog = this.deleteDialog().nativeElement; if (dialog.open) dialog.close();
    } catch { this.actionError.set('Could not delete product. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
}
