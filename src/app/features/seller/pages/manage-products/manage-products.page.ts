// URL: /seller/products
import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators, type ValidatorFn } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { dateRange, futureDate, quantity } from '@core/validation/validators';
import type { Category } from '@data/models/category.model';
import type { InventoryItem } from '@data/models/inventory-item.model';
import type { Product } from '@data/models/product.model';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { InventoryItemsRepository } from '@data/repositories/inventory-items.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';
import { addDays, todayKey } from '../../seller.logic';

const PAGE_SIZE = 8;
type OfferType = Product['offerType'];
interface ProductDeleteReferences { trackedUnits: InventoryItem[]; protectedUnits: InventoryItem[]; linkedOrderCount: number; rentalCount: number; }

import { SELLER_IMAGE_SOURCE, SellerImagePickerComponent } from '../../seller-image-picker.component';
import { SellerSuccessDialogComponent } from '../../seller-success-dialog.component';

@Component({
  selector: 'app-manage-products-page',
  styleUrls: ['../../seller-theme.scss', '../../seller-theme-polish.scss', '../../seller-live-filters.scss', '../../seller-compact-forms.scss'],
  imports: [SellerSuccessDialogComponent, SellerImagePickerComponent, CurrencyPipe, ReactiveFormsModule, AiSlot, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Manage products" subtitle="Create polished sale and rental listings with safe stock values."><button class="primary" type="button" (click)="openCreate()">Add product</button></app-page-header>
      <div class="toolbar live-filter-bar" role="group" aria-label="Product filters">
        <label class="live-search">Search
          <input #searchBox type="search" placeholder="Product name, description, or tag" [value]="search()" (input)="setSearch(searchBox.value)" />
        </label>
        <label>Category
          <select [value]="categoryFilter()" (change)="setCategory($event)">
            <option value="all">All categories</option>
            @for (category of categories(); track category.id) { <option [value]="category.id">{{ category.name }}</option> }
          </select>
        </label>
        <button class="clear-search" type="button" aria-label="Clear product search" [disabled]="!search()"
          (click)="setSearch(''); searchBox.focus()">Clear</button>
        <span class="filter-count">{{ filteredProducts().length }} products</span>
      </div>
      <app-seller-success-dialog [message]="message()" (dismissed)="message.set(null)" /> @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="products().length === 0" emptyTitle="No products yet" emptyMessage="Add your first product for sale, rent, or both." (retry)="load()">
        @if (filteredProducts().length === 0) { <p class="empty-filter">No products match these filters.</p> }
        @else { <div class="table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Sale price</th><th>Rent/day</th><th>Quantity</th><th>Offer</th><th>Status</th><th>Actions</th></tr></thead><tbody>@for (product of visibleProducts(); track product.id) { <tr><td><div class="product-cell">@if ((product.images ?? [])[0]; as image) { <img [src]="image" [alt]="product.name" /> } @else { <span class="image-placeholder">{{ product.name.charAt(0) }}</span> }<div><strong>{{ product.name }}</strong><small>{{ product.condition }} · {{ product.location.city }}</small></div></div></td><td>{{ categoryName(product.categoryId) }}</td><td>{{ product.salePrice == null ? '—' : (product.salePrice | currency:product.currency:'symbol':'1.3-3') }}</td><td>{{ product.rentPriceDaily == null ? '—' : (product.rentPriceDaily | currency:product.currency:'symbol':'1.3-3') }}</td><td>{{ product.quantity.total }}<small>{{ product.quantity.sold }} sold</small></td><td>{{ product.offerType }}</td><td><app-status-badge [status]="product.status" /></td><td class="action-cell"><div class="row-actions"><button type="button" (click)="openEdit(product)">Edit</button><button class="danger-text" type="button" [disabled]="isDeleting() || isCheckingDelete()" (click)="requestDelete(product)">{{ isCheckingDelete() ? 'Checking…' : 'Delete' }}</button></div></td></tr> }</tbody></table></div><app-pagination [total]="filteredProducts().length" [pageSize]="pageSize" [(page)]="page" /> }
      </app-data-state>
      @if (formOpen()) { <div class="backdrop"><form class="modal listing-form" [formGroup]="form" (ngSubmit)="save()" novalidate><div class="head"><div><p class="eyebrow">{{ editingProduct() ? 'Edit listing' : 'New listing' }}</p><h2>{{ editingProduct()?.name ?? 'Add product' }}</h2></div><button type="button" (click)="closeForm()">×</button></div><app-ai-slot feature="seller-assistant" label="Fill this form from a photo" />
        <div class="two"><app-form-field label="Name" [control]="form.controls.name" [required]="true"><input type="text" [formControl]="form.controls.name" /></app-form-field><app-form-field label="Category" [control]="form.controls.categoryId" [required]="true"><select [formControl]="form.controls.categoryId"><option value="">Choose a category</option>@for (category of categories(); track category.id) { <option [value]="category.id">{{ category.name }}</option> }</select></app-form-field></div>
        <app-form-field label="Description" [control]="form.controls.description" [required]="true"><textarea rows="4" [formControl]="form.controls.description"></textarea></app-form-field>
        <div class="three"><app-form-field label="Offer type" [control]="form.controls.offerType" [required]="true"><select [formControl]="form.controls.offerType"><option value="sale">Sale</option><option value="rent">Rent</option><option value="both">Sale and rent</option></select></app-form-field><app-form-field label="Condition" [control]="form.controls.condition" [required]="true"><select [formControl]="form.controls.condition"><option value="new">New</option><option value="like-new">Like new</option><option value="good">Good</option><option value="fair">Fair</option></select></app-form-field><app-form-field label="Status" [control]="form.controls.status"><select [formControl]="form.controls.status"><option value="draft">Draft</option><option value="pending-review">Pending review</option><option value="published">Published</option><option value="hidden">Hidden</option></select></app-form-field></div>
        <div class="three">
          <app-form-field label="Sale price" [control]="form.controls.salePrice" [required]="form.controls.offerType.value !== 'rent'">
            <input type="number" min="0" step="0.001" [formControl]="form.controls.salePrice" />
          </app-form-field>
          <app-form-field label="Daily rental price" [control]="form.controls.rentPriceDaily" [required]="form.controls.offerType.value !== 'sale'">
            <input class="rental-price" type="number" inputmode="decimal" min="0" step="any" [formControl]="form.controls.rentPriceDaily" />
          </app-form-field>
          <app-form-field label="Weekly rental price" [control]="form.controls.rentPriceWeekly">
            <input class="rental-price" type="number" inputmode="decimal" min="0" step="any" [formControl]="form.controls.rentPriceWeekly" />
          </app-form-field>
        </div>
        <div class="three"><app-form-field label="Total quantity" [control]="form.controls.quantityTotal" [required]="true"><input type="number" min="0" step="1" [formControl]="form.controls.quantityTotal" /></app-form-field><app-form-field label="City" [control]="form.controls.city" [required]="true"><input type="text" [formControl]="form.controls.city" /></app-form-field><app-form-field label="Tags" [control]="form.controls.tags" hint="Comma-separated"><input type="text" [formControl]="form.controls.tags" /></app-form-field></div>
        <div class="two"><app-form-field label="Available from" [control]="form.controls.availableFrom" [required]="true"><input type="date" [formControl]="form.controls.availableFrom" /></app-form-field><app-form-field label="Available to" [control]="form.controls.availableTo" [required]="true"><input type="date" [formControl]="form.controls.availableTo" /></app-form-field></div>@if (form.hasError('dateRange') && form.touched) { <p class="error">Availability end must be after its start.</p> }
        <section class="repeat"><div class="section-head"><h3>Specifications *</h3><button class="form-add" type="button" (click)="addSpecification()">Add row</button></div><div formArrayName="specifications">@for (group of specifications.controls; track $index) { <div class="repeat-row" [formGroupName]="$index"><input aria-label="Specification label (required)" placeholder="Label *" formControlName="label" /><input aria-label="Specification value (required)" placeholder="Value *" formControlName="value" /><button class="form-remove" type="button" (click)="specifications.removeAt($index)">Remove</button></div> }</div></section>
        <section class="repeat"><div class="section-head"><h3>Photos *</h3><button class="form-add" type="button" (click)="addImage()">Add photo</button></div><div formArrayName="images">@for (control of images.controls; track $index) { <div class="repeat-row image-row"><app-seller-image-picker label="Product photo" [control]="control" [required]="true" [removable]="false" [disabled]="isSaving()" /><button class="form-remove" type="button" (click)="images.removeAt($index)">Remove</button></div> }</div><app-ai-slot feature="image-enhancer" label="Improve photos" /></section>
        @if (saveError()) { <p class="error" role="alert">{{ saveError() }}</p> }<div class="modal-actions"><button type="button" (click)="closeForm()">Cancel</button><button class="primary" type="submit" [disabled]="isSaving() || form.pending">{{ isSaving() ? 'Saving…' : 'Save product' }}</button></div>
      </form></div> }
      @if (isCheckingDelete()) { <p class="notice" role="status">Checking for customer orders and rental requests…</p> }
      <app-confirm-dialog [open]="productToDelete() !== null" title="Delete this product?" [message]="deleteMessage()" [confirmLabel]="deleteBlocked() ? 'Close' : 'Delete product'" [cancelLabel]="deleteBlocked() ? '' : 'Cancel'" [danger]="!deleteBlocked()" (confirmed)="deleteProduct()" (cancelled)="cancelDelete()" />
    </section>
  `,
  styles: `
    .page { max-width: 80rem; margin: var(--space-4) auto; padding-inline: var(--space-3); } .primary { color: var(--c-on-accent); background: var(--c-accent); border-color: transparent; } .toolbar, .head, .section-head, .modal-actions { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); } .toolbar { flex-wrap: wrap; padding: var(--space-3); margin-block-end: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } .toolbar label { display: grid; gap: var(--space-1); font-weight: 600; }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } table { width: 100%; border-collapse: collapse; } th, td { padding: .8rem; border-block-end: 1px solid var(--c-border); text-align: start; vertical-align: middle; } th { color: var(--c-muted); font-size: .72rem; text-transform: uppercase; } .product-cell { display: flex; align-items: center; gap: var(--space-2); min-width: 14rem; } .product-cell img, .image-placeholder { width: 3rem; height: 3rem; border-radius: .5rem; object-fit: cover; } .image-placeholder { display: grid; place-items: center; color: var(--c-on-accent); background: var(--c-accent); font-weight: 800; } small { display: block; color: var(--c-muted); margin-block-start: .2rem; } .actions { display: flex; gap: var(--space-1); } .danger-text, .error { color: var(--c-danger); } .notice { color: var(--c-success); } .empty-filter { padding: var(--space-4); text-align: center; color: var(--c-muted); }
    .backdrop { position: fixed; inset: 0; z-index: 30; overflow: auto; padding: var(--space-3); background: rgb(0 0 0 / .5); } .modal { width: min(62rem, 100%); margin: auto; padding: var(--space-4); border-radius: var(--radius); background: var(--c-surface); box-shadow: var(--shadow); } .head { margin-block-end: var(--space-3); } .head h2, .head p, h3 { margin: 0; } .eyebrow { color: var(--c-muted); font-size: .72rem; text-transform: uppercase; letter-spacing: .08em; } .two, .three { display: grid; gap: 0 var(--space-3); } .two { grid-template-columns: repeat(2, 1fr); } .three { grid-template-columns: repeat(3, 1fr); } input, select, textarea { width: 100%; box-sizing: border-box; }
    .rental-price { appearance: textfield; -moz-appearance: textfield; }
    .rental-price::-webkit-inner-spin-button, .rental-price::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
    .repeat { padding: var(--space-3); margin-block-end: var(--space-3); border-radius: var(--radius); background: var(--c-bg); } .repeat-row { display: grid; grid-template-columns: 1fr 1fr auto; gap: var(--space-2); margin-block-start: var(--space-2); } .image-row { grid-template-columns: 1fr auto; } .modal-actions { justify-content: flex-end; }
    @media (max-width: 46rem) { .two, .three, .repeat-row { grid-template-columns: 1fr; } .toolbar { align-items: stretch; flex-direction: column; } }
  `,
})
export class ManageProductsPage {
  private readonly auth = inject(AuthService); private readonly productsRepository = inject(ProductsRepository); private readonly categoriesRepository = inject(CategoriesRepository);
  readonly products = signal<Product[]>([]); readonly categories = signal<Category[]>([]); readonly isLoading = signal(true); readonly loadError = signal<string | null>(null); readonly actionError = signal<string | null>(null); readonly message = signal<string | null>(null); readonly saveError = signal<string | null>(null); readonly isSaving = signal(false);
  private readonly inventoryItemsRepository = inject(InventoryItemsRepository);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  readonly isDeleting = signal(false);
  readonly isCheckingDelete = signal(false);
  private readonly deleteLinkCounts = signal('');
  readonly deleteBlocked = signal(false);
  private readonly deleteInventoryIds = signal<string[]>([]);
  readonly deleteMessage = signal('Check for linked customer orders and rental requests before deleting this product.');
  readonly search = signal(''); readonly categoryFilter = signal('all'); readonly page = signal(1); readonly pageSize = PAGE_SIZE; readonly formOpen = signal(false); readonly editingProduct = signal<Product | null>(null); readonly productToDelete = signal<Product | null>(null);
  private availabilityDate(field: 'from' | 'to'): ValidatorFn {
    return (control) => control.value === this.editingProduct()?.availability[field] ? null : futureDate(control);
  }

  readonly form = new FormGroup({ name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(120)] }), categoryId: new FormControl('', { nonNullable: true, validators: [Validators.required] }), description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(20), Validators.maxLength(1800)] }), condition: new FormControl<Product['condition']>('new', { nonNullable: true, validators: [Validators.required] }), offerType: new FormControl<OfferType>('sale', { nonNullable: true, validators: [Validators.required] }), salePrice: new FormControl(0, { nonNullable: true, validators: [Validators.min(0)] }), rentPriceDaily: new FormControl(0, { nonNullable: true, validators: [Validators.min(0)] }), rentPriceWeekly: new FormControl(0, { nonNullable: true, validators: [Validators.min(0)] }), quantityTotal: new FormControl(0, { nonNullable: true, validators: [Validators.required, quantity(0)] }), city: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80)] }), tags: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(300)] }), status: new FormControl<Product['status']>('draft', { nonNullable: true }), availableFrom: new FormControl(todayKey(), { nonNullable: true, validators: [Validators.required, this.availabilityDate('from')] }), availableTo: new FormControl(addDays(todayKey(), 365), { nonNullable: true, validators: [Validators.required, this.availabilityDate('to')] }), specifications: new FormArray<FormGroup<{ label: FormControl<string>; value: FormControl<string> }>>([]), images: new FormArray<FormControl<string>>([]) }, { validators: [dateRange('availableFrom', 'availableTo')] });
  get specifications(): FormArray<FormGroup<{ label: FormControl<string>; value: FormControl<string> }>> { return this.form.controls.specifications; } get images(): FormArray<FormControl<string>> { return this.form.controls.images; }
  readonly filteredProducts = computed(() => { const terms = this.search().trim().toLowerCase(); return this.products().filter((product) => (this.categoryFilter() === 'all' || product.categoryId === this.categoryFilter()) && (!terms || `${product.name} ${product.description} ${(product.tags ?? []).join(' ')}`.toLowerCase().includes(terms))); }); readonly visibleProducts = computed(() => pageSlice(this.filteredProducts(), this.page(), PAGE_SIZE));
  constructor() { void this.load(); }
  async load(): Promise<void> { this.isLoading.set(true); this.loadError.set(null); try { await this.auth.whenReady(); const companyId = this.auth.profile()?.companyId; if (!companyId) throw new Error('Missing company'); const [products, categories] = await Promise.all([firstValueFrom(this.productsRepository.list({ companyId, sortBy: 'createdAt', order: 'desc' })), firstValueFrom(this.categoriesRepository.list({ type: 'product', isActive: true }))]); this.products.set(products); this.categories.set(categories); } catch { this.loadError.set('We could not load products. Please try again.'); } finally { this.isLoading.set(false); } }
  setSearch(value: string): void { this.search.set(value); this.page.set(1); } setCategory(event: Event): void { this.categoryFilter.set((event.target as HTMLSelectElement).value); this.page.set(1); } categoryName(id: string): string { return this.categories().find((row) => row.id === id)?.name ?? 'Uncategorised'; }
  addSpecification(label = '', value = ''): void { this.specifications.push(new FormGroup({ label: new FormControl(label, { nonNullable: true, validators: [Validators.required, Validators.maxLength(80)] }), value: new FormControl(value, { nonNullable: true, validators: [Validators.required, Validators.maxLength(160)] }) })); } addImage(value = ''): void { this.images.push(new FormControl(value, { nonNullable: true, validators: [Validators.required, Validators.pattern(SELLER_IMAGE_SOURCE)] })); }
  openCreate(): void { this.editingProduct.set(null); this.resetForm(); this.formOpen.set(true); } openEdit(product: Product): void { this.editingProduct.set(product); this.resetForm(); this.specifications.clear(); this.images.clear(); this.form.patchValue({ name: product.name, categoryId: product.categoryId, description: product.description, condition: product.condition, offerType: product.offerType, salePrice: product.salePrice ?? 0, rentPriceDaily: product.rentPriceDaily ?? 0, rentPriceWeekly: product.rentPriceWeekly ?? 0, quantityTotal: product.quantity.total, city: product.location.city, tags: (product.tags ?? []).join(', '), status: product.status, availableFrom: product.availability.from, availableTo: product.availability.to }); for (const spec of product.specifications ?? []) this.addSpecification(spec.label, spec.value); for (const image of product.images ?? []) this.addImage(image); if (this.specifications.length === 0) this.addSpecification(); if (this.images.length === 0) this.addImage(); this.formOpen.set(true); } closeForm(): void { this.formOpen.set(false); this.editingProduct.set(null); this.saveError.set(null); }
  async save(): Promise<void> { if (this.isSaving() || this.form.pending) return; this.saveError.set(null); if (this.form.invalid) { this.form.markAllAsTouched(); this.saveError.set('Complete every required field marked * and correct the highlighted values.'); return; } const profile = this.auth.profile(); if (!profile?.companyId) { this.saveError.set('Your company account is missing a company id. Sign in again and retry.'); return; } const value = this.form.getRawValue(); if ((value.offerType === 'sale' || value.offerType === 'both') && value.salePrice < 0) { this.saveError.set('Sale price cannot be negative.'); return; } if ((value.offerType === 'rent' || value.offerType === 'both') && value.rentPriceDaily <= 0) { this.form.controls.rentPriceDaily.setErrors({ min: { min: 0.001, actual: value.rentPriceDaily } }); this.form.controls.rentPriceDaily.markAsTouched(); this.saveError.set('Daily rental price must be greater than zero for rental products.'); return; } this.isSaving.set(true); this.message.set(null); try { const existing = this.editingProduct(); const payload = { companyId: profile.companyId, company: existing?.company ?? { name: profile.displayName, logoUrl: profile.avatarUrl ?? '' }, categoryId: value.categoryId, name: value.name.trim(), description: value.description.trim(), images: value.images.map((image) => image.trim()), condition: value.condition, specifications: value.specifications.map((spec) => ({ label: spec.label.trim(), value: spec.value.trim() })), offerType: value.offerType, salePrice: value.offerType === 'rent' ? undefined : value.salePrice, rentPriceDaily: value.offerType === 'sale' ? undefined : value.rentPriceDaily, rentPriceWeekly: value.offerType === 'sale' ? undefined : value.rentPriceWeekly, currency: existing?.currency ?? 'JOD' as const, quantity: { total: value.quantityTotal, sold: existing?.quantity.sold ?? 0 }, rentalTerms: existing?.rentalTerms ?? { minDays: 1, maxDays: 30, depositAmount: 0, deliveryFee: 0, lateFeePerDay: 0, earlyReturnPolicy: 'no-refund' as const, cancellationPolicy: 'Contact the company before the rental starts.' }, availability: { from: value.availableFrom, to: value.availableTo, blockedDates: existing?.availability.blockedDates ?? [] }, location: { city: value.city.trim() }, tags: value.tags.split(',').map((tag) => tag.trim()).filter(Boolean), rating: existing?.rating ?? { average: 0, count: 0 }, status: value.status };
      const result = existing ? await firstValueFrom(this.productsRepository.update(existing.id, payload)) : await firstValueFrom(this.productsRepository.create(payload)); const saved = await firstValueFrom(this.productsRepository.get(result.id)); this.products.update((all) => existing ? all.map((product) => product.id === saved.id ? saved : product) : [saved, ...all]); this.closeForm(); this.message.set(`${saved.name} was saved.`); } catch { this.saveError.set('The product could not be saved. Please try again.'); } finally { this.isSaving.set(false); } }
  async requestDelete(product: Product): Promise<void> {
    if (this.isCheckingDelete() || this.isDeleting()) return;

    this.actionError.set(null);
    this.deleteBlocked.set(false);
    this.deleteLinkCounts.set('');
    this.isCheckingDelete.set(true);
    try {
      const references = await this.productDeleteReferences(product);
      this.deleteLinkCounts.set(`${references.linkedOrderCount}:${references.rentalCount}`);
      this.deleteInventoryIds.set(references.trackedUnits.map((unit) => unit.id));
      this.deleteMessage.set(this.deletePrompt(product, references));
      if (references.protectedUnits.length) {
        this.deleteBlocked.set(true);
        this.deleteMessage.set(this.productInventoryBlockMessage(product, references));
      }

      this.productToDelete.set(product);
    } catch {
      this.deleteBlocked.set(true);
      this.deleteMessage.set('Customer orders, rental requests, and inventory could not be checked. The product was not deleted. Close this message and try again.');
      this.productToDelete.set(product);
    } finally {
      this.isCheckingDelete.set(false);
    }
  }

  cancelDelete(): void {
    this.productToDelete.set(null);
    this.deleteLinkCounts.set('');
    this.deleteBlocked.set(false);
    this.deleteInventoryIds.set([]);
  }

  async deleteProduct(): Promise<void> {
    const product = this.productToDelete();
    if (!product || this.isDeleting()) return;
    if (this.deleteBlocked()) { this.cancelDelete(); return; }

    this.actionError.set(null);
    this.isDeleting.set(true);

    try {
      let references: ProductDeleteReferences;
      try {
        references = await this.productDeleteReferences(product);
      } catch {
        this.deleteBlocked.set(true);
        this.actionError.set('Customer orders, rental requests, and inventory could not be rechecked.');
        this.deleteMessage.set('The product was not deleted because its customer orders, rental requests, and inventory could not be rechecked. Close this message and try again.');
        return;
      }

      if (references.protectedUnits.length) {
        this.deleteBlocked.set(true);
        this.actionError.set(null);
        this.deleteMessage.set(this.productInventoryBlockMessage(product, references));
        return;
      }

      const previousIds = this.deleteInventoryIds();
      const inventoryChanged = references.trackedUnits.length !== previousIds.length || references.trackedUnits.some((unit) => !previousIds.includes(unit.id));
      const linkCounts = `${references.linkedOrderCount}:${references.rentalCount}`;
      if (inventoryChanged || linkCounts !== this.deleteLinkCounts()) {
        this.deleteLinkCounts.set(linkCounts);
        this.deleteInventoryIds.set(references.trackedUnits.map((unit) => unit.id));
        this.deleteMessage.set(this.deletePrompt(product, references));
        return;
      }

      this.cancelDelete();
      let removedUnits = 0;
      try {
        for (const unit of references.trackedUnits) {
          await firstValueFrom(this.inventoryItemsRepository.delete(unit.id));
          removedUnits++;
        }
        await firstValueFrom(this.productsRepository.delete(product.id));
      } catch {
        this.actionError.set(`The product could not be deleted. ${removedUnits} unused inventory record(s) were removed. Please try again.`);
        return;
      }
      this.products.update((all) => all.filter((item) => item.id !== product.id));
      this.message.set(`${product.name} was deleted.`);
    } finally {
      this.isDeleting.set(false);
    }
  }

  private async productDeleteReferences(product: Product): Promise<ProductDeleteReferences> {
    const [trackedUnits, companyOrders, rentals] = await Promise.all([
      firstValueFrom(this.inventoryItemsRepository.list({ productId: product.id })),
      firstValueFrom(this.ordersRepository.list({ companyId: product.companyId })),
      firstValueFrom(this.rentalsRepository.list({ companyId: product.companyId, productId: product.id })),
    ]);
    const linkedOrderCount = companyOrders.filter((order) => (order.items ?? []).some((item) => item.productId === product.id)).length;
    const rentalCount = rentals.length;
    return {
      trackedUnits,
      protectedUnits: trackedUnits.filter((unit) => unit.companyId !== product.companyId || unit.status !== 'available' || !!unit.currentRentalId ||
        (unit.history ?? []).some((entry) => entry.action !== 'inspection' || entry.notes !== 'Unit created and added to inventory.')),
      linkedOrderCount,
      rentalCount,
    };
  }

  private deletePrompt(product: Product, references: ProductDeleteReferences): string {
    const { linkedOrderCount: orderCount, rentalCount } = references;
    const inventoryNote = references.trackedUnits.length ? ` ${references.trackedUnits.length} unused inventory record(s) will also be removed.` : '';
    if (orderCount > 0 || rentalCount > 0) {
      const linkedRecords = [
        orderCount > 0 ? `${orderCount} customer order${orderCount === 1 ? '' : 's'}` : '',
        rentalCount > 0 ? `${rentalCount} rental request${rentalCount === 1 ? '' : 's'}` : '',
      ].filter(Boolean).join(' and ');
      return `${product.name} is linked to ${linkedRecords}. A customer has ordered or requested this product. Are you sure you still want to delete it?${inventoryNote}`;
    }

    if (product.status === 'draft') {
      return `This draft has no customer orders or rental requests, so it is safe to delete. Do you want to delete ${product.name}?${inventoryNote}`;
    }
    if (product.status === 'published') {
      return `No customer orders or rental requests were found. Deleting this published product will remove it from the marketplace. Continue?${inventoryNote}`;
    }

    const status = product.status.replace('-', ' ');
    return `No customer orders or rental requests were found for this ${status} product. Are you sure you want to delete ${product.name}?${inventoryNote}`;
  }

  private productInventoryBlockMessage(product: Product, references: ProductDeleteReferences): string {
    const linkedRecords = [
      references.linkedOrderCount > 0 ? `${references.linkedOrderCount} customer order${references.linkedOrderCount === 1 ? '' : 's'}` : '',
      references.rentalCount > 0 ? `${references.rentalCount} rental request${references.rentalCount === 1 ? '' : 's'}` : '',
    ].filter(Boolean).join(' and ');
    return `${product.name} cannot be deleted because ${references.protectedUnits.length} inventory unit(s) are in use or have recorded activity. Resolve their inventory status first.${linkedRecords ? ` It is also linked to ${linkedRecords}.` : ''}`;
  }
  private resetForm(): void { this.form.reset({ name: '', categoryId: '', description: '', condition: 'new', offerType: 'sale', salePrice: 0, rentPriceDaily: 0, rentPriceWeekly: 0, quantityTotal: 0, city: '', tags: '', status: 'draft', availableFrom: todayKey(), availableTo: addDays(todayKey(), 365), specifications: [], images: [] }); this.specifications.clear(); this.images.clear(); this.addSpecification(); this.addImage(); }
}
