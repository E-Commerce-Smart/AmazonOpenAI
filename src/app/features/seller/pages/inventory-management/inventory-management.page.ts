// Page #44   |   Owner: Sara Alrjoub   |   URL: /seller/inventory
import { Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { quantity } from '@core/validation/validators';
import type { InventoryItem } from '@data/models/inventory-item.model';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import { InventoryItemsRepository } from '@data/repositories/inventory-items.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { inventorySummary, minimumSafeQuantity, todayKey, type InventorySummary } from '../../seller.logic';

interface InventoryRow { product: Product; summary: InventorySummary; }

import { SellerSuccessDialogComponent } from '../../seller-success-dialog.component';

@Component({
  selector: 'app-inventory-management-page',
  styleUrls: ['../../seller-theme.scss', '../../seller-theme-polish.scss', '../../seller-compact-forms.scss', '../../seller-unit-dialog.scss'],
  imports: [SellerSuccessDialogComponent, ReactiveFormsModule, RouterLink, AiSlot, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Inventory management" subtitle="Know exactly what is sold, rented, and available.">
        <a class="primary button" routerLink="/modules/inventory-tracking">Open unit tracking</a>
      </app-page-header>
      <app-seller-success-dialog [message]="message()" (dismissed)="message.set(null)" /> @if (actionError() && !editingRow()) { <p class="error" role="alert">{{ actionError() }}</p> }
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="rows().length === 0" emptyTitle="No inventory yet" emptyMessage="Create a product first, then manage its stock here." (retry)="load()">
        <div class="summary"><article><span>Total units</span><strong>{{ totalUnits() }}</strong></article><article><span>Available now</span><strong>{{ availableUnits() }}</strong></article><article><span>Currently rented</span><strong>{{ rentedUnits() }}</strong></article><article [class.warning]="lowStockCount() > 0"><span>Low-stock products</span><strong>{{ lowStockCount() }}</strong></article></div>
        <div class="table-wrap"><table><thead><tr><th>Product</th><th>Total</th><th>Sold</th><th>Rented</th><th>Available</th><th>Health</th><th>Actions</th></tr></thead><tbody>
          @for (row of rows(); track row.product.id) { <tr [class.low]="row.summary.available <= 3"><td><strong>{{ row.product.name }}</strong><small>{{ row.product.offerType }} · {{ row.product.status }}</small></td><td>{{ row.summary.total }}</td><td>{{ row.summary.sold }}</td><td>{{ row.summary.rented }}</td><td><strong>{{ row.summary.available }}</strong></td><td><span class="stock" [class.good]="row.summary.available > 3">{{ row.summary.available === 0 ? 'Out of stock' : row.summary.available <= 3 ? 'Low stock' : 'Healthy' }}</span></td><td class="action-cell"><div class="row-actions"><button type="button" (click)="startEdit(row)">Edit total</button><button type="button" (click)="openUnits(row.product)">View units</button><a [routerLink]="['/modules/inventory-tracking']" [queryParams]="{ product: row.product.id }">Track units</a></div></td></tr> }
        </tbody></table></div>
      </app-data-state>
      @if (editingRow(); as row) { <div class="backdrop"><form class="modal" [formGroup]="quantityForm" (ngSubmit)="saveTotal()" novalidate><div class="head"><div><p>Safe stock adjustment</p><h2>{{ row.product.name }}</h2></div><button type="button" aria-label="Close" [disabled]="isSaving()" (click)="editingRow.set(null)">×</button></div><p class="muted">The total cannot be lower than {{ minimumFor(row) }} because {{ row.summary.sold }} are sold and {{ row.summary.rented }} are currently rented.</p><app-form-field label="Total quantity" [control]="totalQuantity" [required]="true"><input type="text" inputmode="numeric" [value]="totalQuantity.value ?? ''" (input)="setTotalQuantity($event)" /></app-form-field>@if (totalQuantity.invalid && totalQuantity.touched) { <p class="error">Enter a whole number of at least {{ minimumFor(row) }}. Arabic and English digits are accepted.</p> } @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }<div class="modal-actions"><button type="button" [disabled]="isSaving()" (click)="editingRow.set(null)">Cancel</button><button class="primary" type="submit" [disabled]="isSaving() || totalQuantity.invalid">{{ isSaving() ? 'Saving…' : 'Save quantity' }}</button></div></form></div> }
      <dialog #unitDialog class="unit-dialog" aria-label="Physical units"
        (click)="$event.target === unitDialog && unitDialog.close()" (close)="selectedProduct.set(null)">
        @if (selectedProduct(); as product) { <div class="unit-dialog-content"><div class="head"><div><p>Physical units</p><h2>{{ product.name }}</h2></div><button type="button" class="unit-close" autofocus aria-label="Close" (click)="unitDialog.close()">×</button></div>@if (selectedUnits().length === 0) { <div class="empty"><p>No tracked units yet.</p><a [routerLink]="['/modules/inventory-tracking']" [queryParams]="{ product: product.id }">Create tracked units</a></div> } @for (unit of selectedUnits(); track unit.id) { <article class="unit"><div><code>{{ unit.code }}</code><p>{{ unit.location }}</p></div><div><app-status-badge [status]="unit.status" /><span>{{ unit.condition }}</span></div><app-ai-slot feature="condition-checker" label="Check condition" /></article> }</div> }
      </dialog>
    </section>
  `,
  styles: `
    .page { max-width: 78rem; margin: var(--space-4) auto; padding-inline: var(--space-3); } .button { text-decoration: none; } .primary { color: var(--c-on-accent); background: var(--c-accent); border-color: transparent; } .notice, .error { padding: var(--space-2) var(--space-3); border-radius: var(--radius); background: var(--c-accent-soft); } .error { color: var(--c-danger); }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-3); margin-block-end: var(--space-3); } .summary article { display: grid; gap: var(--space-1); padding: var(--space-3); border: 1px solid var(--c-border); border-block-start: 3px solid var(--c-success); border-radius: var(--radius); background: var(--c-surface); } .summary article.warning { border-block-start-color: var(--c-warning); } .summary span, small, .muted { color: var(--c-muted); } .summary strong { font-size: 1.35rem; }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } table { width: 100%; border-collapse: collapse; } th, td { padding: .85rem; border-block-end: 1px solid var(--c-border); text-align: start; } th { color: var(--c-muted); font-size: .75rem; text-transform: uppercase; } small { display: block; margin-block-start: .2rem; } tr.low { background: color-mix(in srgb, var(--c-warning) 6%, transparent); } .stock { color: var(--c-warning); font-weight: 700; } .stock.good { color: var(--c-success); } .actions { display: flex; flex-wrap: wrap; gap: var(--space-1); min-width: 14rem; }
    .backdrop { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; padding: var(--space-3); background: rgb(0 0 0 / .48); } .modal { width: min(31rem, 100%); padding: var(--space-4); border-radius: var(--radius); background: var(--c-surface); } .head, .modal-actions { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); } .head h2, .head p { margin: 0; } .head p { color: var(--c-muted); } .modal-actions { justify-content: flex-end; }
    .drawer { position: fixed; inset-block: 0; inset-inline-end: 0; z-index: 20; width: min(34rem, 94vw); padding: var(--space-4); overflow: auto; background: var(--c-surface); border-inline-start: 1px solid var(--c-border); box-shadow: var(--shadow); } .unit { display: grid; grid-template-columns: 1fr auto; gap: var(--space-2); padding: var(--space-3); margin-block-start: var(--space-2); border: 1px solid var(--c-border); border-radius: var(--radius); } .unit code { font-weight: 700; color: var(--c-accent); } .unit p { margin-block: .35rem 0; color: var(--c-muted); } .unit > div:nth-child(2) { display: grid; justify-items: end; gap: var(--space-1); } .unit app-ai-slot { grid-column: 1 / -1; } .empty { padding: var(--space-4); text-align: center; }
    @media (max-width: 56rem) { .summary { grid-template-columns: repeat(2, 1fr); } } @media (max-width: 34rem) { .summary { grid-template-columns: 1fr; } }
  `,
})
export class InventoryManagementPage {
  private readonly auth = inject(AuthService); private readonly productsRepository = inject(ProductsRepository); private readonly rentalsRepository = inject(RentalsRepository); private readonly inventoryRepository = inject(InventoryItemsRepository);
  readonly products = signal<Product[]>([]); readonly rentals = signal<Rental[]>([]); readonly inventoryItems = signal<InventoryItem[]>([]); readonly isLoading = signal(true); readonly loadError = signal<string | null>(null); readonly actionError = signal<string | null>(null); readonly message = signal<string | null>(null); readonly isSaving = signal(false);
  readonly editingRow = signal<InventoryRow | null>(null); readonly selectedProduct = signal<Product | null>(null); readonly totalQuantity = new FormControl<number | null>(0, { validators: [Validators.required, quantity(0)] });
  readonly quantityForm = new FormGroup({ totalQuantity: this.totalQuantity });
  readonly rows = computed<InventoryRow[]>(() => this.products().map((product) => ({ product, summary: inventorySummary(product, this.rentals().filter((rental) => rental.productId === product.id), todayKey()) })));
  readonly selectedUnits = computed(() => { const productId = this.selectedProduct()?.id; return productId ? this.inventoryItems().filter((item) => item.productId === productId) : []; });
  readonly totalUnits = computed(() => this.rows().reduce((sum, row) => sum + row.summary.total, 0)); readonly availableUnits = computed(() => this.rows().reduce((sum, row) => sum + row.summary.available, 0)); readonly rentedUnits = computed(() => this.rows().reduce((sum, row) => sum + row.summary.rented, 0)); readonly lowStockCount = computed(() => this.rows().filter((row) => row.summary.available <= 3).length);
  private readonly unitDialog = viewChild<ElementRef<HTMLDialogElement>>('unitDialog');

  constructor() {
    effect(() => {
      const item = this.selectedProduct();
      const dialog = this.unitDialog()?.nativeElement;
      if (item && dialog && !dialog.open) dialog.showModal();
    });
    void this.load();
  }
  async load(): Promise<void> { this.isLoading.set(true); this.loadError.set(null); try { await this.auth.whenReady(); const companyId = this.auth.profile()?.companyId; if (!companyId) throw new Error('Missing company'); const newestFirst = { companyId, sortBy: 'createdAt', order: 'desc' }; const [products, rentals, items] = await Promise.all([firstValueFrom(this.productsRepository.list(newestFirst)), firstValueFrom(this.rentalsRepository.list(newestFirst)), firstValueFrom(this.inventoryRepository.list(newestFirst))]); this.products.set(products); this.rentals.set(rentals); this.inventoryItems.set(items); } catch { this.loadError.set('We could not load inventory. Please try again.'); } finally { this.isLoading.set(false); } }
  startEdit(row: InventoryRow): void { this.actionError.set(null); const minimum = minimumSafeQuantity(row.summary); this.totalQuantity.setValidators([Validators.required, quantity(minimum)]); this.totalQuantity.reset(row.summary.total); this.totalQuantity.updateValueAndValidity(); this.editingRow.set(row); }
  minimumFor(row: InventoryRow): number { return minimumSafeQuantity(row.summary); }
  setTotalQuantity(event: Event): void {
    const input = event.target as HTMLInputElement;
    const normalized = input.value
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0));
    input.value = normalized;
    this.totalQuantity.setValue(/^\d+$/.test(normalized) ? Number(normalized) : null);
    this.totalQuantity.markAsDirty();
    this.totalQuantity.updateValueAndValidity();
  }
  openUnits(product: Product): void { this.selectedProduct.set(product); }
  async saveTotal(): Promise<void> {
    const row = this.editingRow();
    if (!row || this.isSaving()) return;
    if (this.totalQuantity.invalid) { this.totalQuantity.markAsTouched(); return; }
    const requestedTotal = Number(this.totalQuantity.value);
    this.isSaving.set(true);
    this.actionError.set(null);
    this.message.set(null);
    try {
      const current = await firstValueFrom(this.productsRepository.get(row.product.id));
      const currentSummary = inventorySummary(current, this.rentals().filter((rental) => rental.productId === current.id), todayKey());
      const minimum = minimumSafeQuantity(currentSummary);
      if (requestedTotal < minimum) {
        this.actionError.set(`Stock has changed. Enter a total of at least ${minimum} units.`);
        return;
      }
      const updatedProduct = await firstValueFrom(this.productsRepository.update(current.id, {
        quantity: { ...current.quantity, total: requestedTotal },
      }));
      this.products.update((all) => all.map((product) => product.id === updatedProduct.id ? updatedProduct : product));
      this.editingRow.set(null);
      this.message.set(`${updatedProduct.name} now has ${updatedProduct.quantity.total} total units.`);
    } catch {
      this.actionError.set('The quantity could not be saved. Please try again.');
    } finally {
      this.isSaving.set(false);
    }
  }
}
