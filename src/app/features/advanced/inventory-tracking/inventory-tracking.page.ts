// Module #23   |   Owner: Sara Alrjoub   |   URL: /modules/inventory-tracking
import { DatePipe } from '@angular/common';
import { Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import QRCode from 'qrcode';
import { AuthService } from '@core/auth/auth.service';
import { quantity } from '@core/validation/validators';
import type { InventoryItem } from '@data/models/inventory-item.model';
import type { Product } from '@data/models/product.model';
import { InventoryItemsRepository } from '@data/repositories/inventory-items.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';

type UnitAction = 'handover' | 'return';

@Component({
  selector: 'app-inventory-tracking-page',
  styleUrls: ['../../seller/seller-theme.scss', '../../seller/seller-success-dialog.scss', '../../seller/seller-compact-forms.scss', '../../seller/seller-unit-dialog.scss'],
  imports: [DatePipe, ReactiveFormsModule, AiSlot, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page"><app-page-header title="Smart inventory tracking" subtitle="Identify, hand over, and return every physical unit with a unique QR code."><button class="primary" type="button" (click)="showAddForm.set(true)">Add units</button></app-page-header>
      <div class="toolbar"><label>Find by code<input type="search" placeholder="Type or paste a unit code" [value]="search()" (input)="setSearch($event)" /></label><label>Product<select [value]="productFilter()" (change)="setProductFilter($event)"><option value="all">All products</option>@for (product of products(); track product.id) { <option [value]="product.id">{{ product.name }}</option> }</select></label><span>{{ filteredItems().length }} tracked units</span></div>
      <dialog #successDialog class="seller-success-dialog" aria-label="Success"
        (click)="$event.target === successDialog && successDialog.close()" (close)="message.set(null)">
        <div class="seller-success-panel"><span class="seller-success-icon" aria-hidden="true">✓</span>
          <p role="status">{{ message() }}</p><button type="button" autofocus (click)="successDialog.close()">OK</button>
        </div>
      </dialog> @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="items().length === 0" emptyTitle="No tracked units" emptyMessage="Add physical units in bulk to create unique QR codes." (retry)="load()">
        @if (filteredItems().length === 0) { <p class="empty-filter">No unit matches this code or product.</p> } @else { <div class="table-wrap"><table><thead><tr><th>Unit code</th><th>Product</th><th>Location</th><th>Condition</th><th>Status</th><th>Actions</th></tr></thead><tbody>@for (item of filteredItems(); track item.id) { <tr><td><button class="code" type="button" (click)="openUnit(item)">{{ item.code }}</button><small>{{ item.serialNumber ?? 'No serial number' }}</small></td><td>{{ productName(item.productId) }}</td><td>{{ item.location }}</td><td><select aria-label="Unit condition" [value]="item.condition" (change)="changeCondition(item, $event)">@for (condition of conditions; track condition) { <option [value]="condition">{{ condition }}</option> }</select></td><td><app-status-badge [status]="item.status" /></td><td class="action-cell"><div class="row-actions">@if (item.status === 'available' || item.status === 'reserved') { <button class="primary" type="button" (click)="openAction(item, 'handover')">Hand over</button> } @if (item.status === 'rented') { <button type="button" (click)="openAction(item, 'return')">Return</button> }<button type="button" (click)="openUnit(item)">QR & history</button></div></td></tr> }</tbody></table></div> }
      </app-data-state>
      @if (showAddForm()) { <div class="backdrop"><form class="modal" [formGroup]="addForm" (ngSubmit)="addUnits()" novalidate><div class="head"><div><p class="eyebrow">Bulk create</p><h2>Add physical units</h2></div><button type="button" (click)="showAddForm.set(false)">×</button></div><app-form-field label="Product" [control]="addForm.controls.productId" [required]="true"><select [formControl]="addForm.controls.productId"><option value="">Choose product</option>@for (product of products(); track product.id) { <option [value]="product.id">{{ product.name }}</option> }</select></app-form-field><div class="two"><app-form-field label="Number of units" [control]="addForm.controls.count" [required]="true"><input type="number" min="1" max="100" [formControl]="addForm.controls.count" /></app-form-field><app-form-field label="Starting location" [control]="addForm.controls.location" [required]="true"><input type="text" [formControl]="addForm.controls.location" /></app-form-field></div><app-form-field label="Initial condition" [control]="addForm.controls.condition" [required]="true"><select [formControl]="addForm.controls.condition">@for (condition of conditions; track condition) { <option [value]="condition">{{ condition }}</option> }</select></app-form-field><p class="muted">Codes are generated automatically in the form PRD-&lt;product&gt;-001 and remain unique.</p>@if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }<div class="modal-actions"><button type="button" (click)="showAddForm.set(false)">Cancel</button><button class="primary" type="submit" [disabled]="isSaving()">{{ isSaving() ? 'Creating…' : 'Create units' }}</button></div></form></div> }
      @if (actionUnit(); as item) { <div class="backdrop"><form class="modal" [formGroup]="unitActionForm" (ngSubmit)="confirmAction()" novalidate><div class="head"><div><p class="eyebrow">{{ unitAction() === 'handover' ? 'Hand over' : 'Return' }}</p><h2>{{ item.code }}</h2></div><button type="button" (click)="closeAction()">×</button></div><app-form-field label="History note" [control]="actionNote" [required]="true"><textarea rows="4" [formControl]="actionNote" placeholder="Customer, destination, condition, or other useful details"></textarea></app-form-field>@if (unitAction() === 'return') { <app-ai-slot feature="condition-checker" label="Check condition from a photo" /> }<div class="modal-actions"><button type="button" (click)="closeAction()">Cancel</button><button class="primary" type="submit" [disabled]="isSaving()">Confirm {{ unitAction() }}</button></div></form></div> }
      <dialog #unitDialog class="unit-dialog" aria-label="QR and unit history"
        (click)="$event.target === unitDialog && unitDialog.close()" (close)="selectedItem.set(null)">
        @if (selectedItem(); as item) { <div class="unit-dialog-content"><div class="head"><div><p class="eyebrow">Tracked unit</p><h2>{{ item.code }}</h2></div><button type="button" class="unit-close" autofocus aria-label="Close" (click)="unitDialog.close()">×</button></div><div class="qr-box">@if (qrDataUrl()) { <img [src]="qrDataUrl()" [alt]="'QR code for ' + item.code" /> } @else { <div class="qr-loading">{{ qrError() || 'Generating QR…' }}</div> }<code>{{ item.code }}</code><div class="qr-actions"><button type="button" (click)="copyCode(item.code)">Copy code</button><button type="button" [disabled]="!qrDataUrl()" (click)="printQr()">Print QR</button></div></div><dl><div><dt>Product</dt><dd>{{ productName(item.productId) }}</dd></div><div><dt>Location</dt><dd>{{ item.location }}</dd></div><div><dt>Condition</dt><dd>{{ item.condition }}</dd></div><div><dt>Status</dt><dd><app-status-badge [status]="item.status" /></dd></div></dl><h3>Unit history</h3>@if ((item.history ?? []).length === 0) { <p class="muted">No handovers or returns yet.</p> }<ol>@for (entry of item.history ?? []; track entry.at) { <li><div><strong>{{ entry.action }}</strong><small>{{ entry.notes ?? 'No note' }}</small></div><time>{{ entry.at | date:'medium' }}</time></li> }</ol></div> }
      </dialog>
    </section>
  `,
  styles: `
    .page { max-width: 80rem; margin: var(--space-4) auto; padding-inline: var(--space-3); } .primary { color: var(--c-on-accent); background: var(--c-accent); border-color: transparent; } .toolbar, .head, .modal-actions { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); } .toolbar { flex-wrap: wrap; padding: var(--space-3); margin-block-end: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } .toolbar label { display: grid; gap: var(--space-1); min-width: 14rem; font-weight: 600; }
    .notice, .error { padding: var(--space-2) var(--space-3); border-radius: var(--radius); background: var(--c-accent-soft); } .notice { color: var(--c-success); } .error { color: var(--c-danger); } .empty-filter { padding: var(--space-4); text-align: center; color: var(--c-muted); } .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); } table { width: 100%; border-collapse: collapse; } th, td { padding: .85rem; border-block-end: 1px solid var(--c-border); text-align: start; vertical-align: middle; } th { color: var(--c-muted); font-size: .72rem; text-transform: uppercase; } .code { padding: 0; border: 0; background: transparent; color: var(--c-accent); font-family: ui-monospace, monospace; font-weight: 800; } td small { display: block; margin-block-start: .2rem; color: var(--c-muted); } .actions { display: flex; flex-wrap: wrap; gap: var(--space-1); min-width: 15rem; }
    .backdrop { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; padding: var(--space-3); background: rgb(0 0 0 / .5); } .modal { width: min(36rem, 100%); padding: var(--space-4); border-radius: var(--radius); background: var(--c-surface); box-shadow: var(--shadow); } .head h2, .head p { margin: 0; } .eyebrow, .muted { color: var(--c-muted); } .eyebrow { font-size: .72rem; letter-spacing: .08em; text-transform: uppercase; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 var(--space-3); } input, select, textarea { width: 100%; box-sizing: border-box; } .modal-actions { justify-content: flex-end; }
    .drawer { position: fixed; inset-block: 0; inset-inline-end: 0; z-index: 20; width: min(34rem, 94vw); padding: var(--space-4); overflow: auto; border-inline-start: 1px solid var(--c-border); background: var(--c-surface); box-shadow: var(--shadow); } .qr-box { display: grid; justify-items: center; gap: var(--space-2); padding: var(--space-4); margin-block: var(--space-3); border-radius: var(--radius); background: var(--c-bg); } .qr-box img, .qr-loading { width: 13rem; height: 13rem; } .qr-loading { display: grid; place-items: center; color: var(--c-muted); background: var(--c-surface); } .qr-box code { font-size: 1rem; font-weight: 800; } dl { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); } dl div { padding: var(--space-2); border-radius: var(--radius); background: var(--c-bg); } dt { color: var(--c-muted); font-size: .75rem; } dd { margin: .25rem 0 0; } ol { display: grid; gap: var(--space-2); padding: 0; list-style: none; } ol li { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); padding-block: var(--space-2); border-block-end: 1px solid var(--c-border); } ol small { display: block; margin-block-start: .25rem; color: var(--c-muted); } time { color: var(--c-muted); font-size: .8rem; }
    @media (max-width: 40rem) { .toolbar { align-items: stretch; flex-direction: column; } .two, dl { grid-template-columns: 1fr; } }
  `,
})
export class InventoryTrackingPage {
  private readonly auth = inject(AuthService); private readonly inventoryRepository = inject(InventoryItemsRepository); private readonly productsRepository = inject(ProductsRepository);
  readonly items = signal<InventoryItem[]>([]); readonly products = signal<Product[]>([]); readonly isLoading = signal(true); readonly loadError = signal<string | null>(null); readonly actionError = signal<string | null>(null); readonly message = signal<string | null>(null); readonly isSaving = signal(false); readonly search = signal(''); readonly productFilter = signal('all'); readonly showAddForm = signal(false); readonly selectedItem = signal<InventoryItem | null>(null); readonly qrDataUrl = signal(''); readonly actionUnit = signal<InventoryItem | null>(null); readonly unitAction = signal<UnitAction>('handover'); readonly conditions: InventoryItem['condition'][] = ['new', 'good', 'fair', 'damaged', 'needs-repair'];
  readonly addForm = new FormGroup({ productId: new FormControl('', { nonNullable: true, validators: [Validators.required] }), count: new FormControl(1, { nonNullable: true, validators: [Validators.required, quantity(1, 100)] }), location: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(120)] }), condition: new FormControl<InventoryItem['condition']>('new', { nonNullable: true, validators: [Validators.required] }) }); readonly actionNote = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(500)] });
  readonly unitActionForm = new FormGroup({ actionNote: this.actionNote });
  readonly filteredItems = computed(() => { const search = this.search().trim().toLowerCase(); return this.items().filter((item) => (this.productFilter() === 'all' || item.productId === this.productFilter()) && (!search || item.code.toLowerCase().includes(search) || (item.serialNumber ?? '').toLowerCase().includes(search))); });
  private readonly successDialog = viewChild<ElementRef<HTMLDialogElement>>('successDialog');

  readonly qrError = signal('');
  private readonly unitDialog = viewChild<ElementRef<HTMLDialogElement>>('unitDialog');

  constructor() {
    effect(() => {
      const item = this.selectedItem();
      const dialog = this.unitDialog()?.nativeElement;
      if (item && dialog && !dialog.open) dialog.showModal();
    });
    effect(() => {
      const message = this.message();
      const dialog = this.successDialog()?.nativeElement;
      if (message && dialog && !dialog.open) dialog.showModal();
    });
    void this.load();
  }
  async load(): Promise<void> { this.isLoading.set(true); this.loadError.set(null); try { await this.auth.whenReady(); const companyId = this.auth.profile()?.companyId; if (!companyId) throw new Error('Missing company'); const newestFirst = { companyId, sortBy: 'createdAt', order: 'desc' }; const [items, products] = await Promise.all([firstValueFrom(this.inventoryRepository.list(newestFirst)), firstValueFrom(this.productsRepository.list(newestFirst))]); this.items.set(items); this.products.set(products); const requestedProduct = new URLSearchParams(globalThis.location?.search ?? '').get('product'); if (requestedProduct) this.productFilter.set(requestedProduct); } catch { this.loadError.set('We could not load tracked inventory. Please try again.'); } finally { this.isLoading.set(false); } }
  setSearch(event: Event): void { this.search.set((event.target as HTMLInputElement).value); } setProductFilter(event: Event): void { this.productFilter.set((event.target as HTMLSelectElement).value); } productName(id: string): string { return this.products().find((product) => product.id === id)?.name ?? 'Unknown product'; }
  async addUnits(): Promise<void> { this.actionError.set(null); if (this.addForm.invalid) { this.addForm.markAllAsTouched(); this.actionError.set('Complete every required field marked * and correct the highlighted values.'); return; } const profile = this.auth.profile(); if (!profile?.companyId) { this.actionError.set('Your company account is missing a company id. Sign in again and retry.'); return; } this.isSaving.set(true); try { const value = this.addForm.getRawValue(); const existing = this.items().filter((item) => item.productId === value.productId); const usedCodes = new Set(this.items().map((item) => item.code)); const productToken = value.productId.replace(/[^a-z0-9]/gi, '').slice(-8).toUpperCase() || 'ITEM'; let next = this.nextSequence(existing, productToken); const created: InventoryItem[] = []; for (let index = 0; index < value.count; index++) { let code = ''; do { code = `PRD-${productToken}-${String(next++).padStart(3, '0')}`; } while (usedCodes.has(code)); usedCodes.add(code); const result = await firstValueFrom(this.inventoryRepository.create({ companyId: profile.companyId, productId: value.productId, code, location: value.location.trim(), condition: value.condition, status: 'available', history: [{ at: new Date().toISOString(), action: 'inspection', byUserId: profile.id, notes: 'Unit created and added to inventory.' }] })); created.push(await firstValueFrom(this.inventoryRepository.get(result.id))); } this.items.update((rows) => [...created, ...rows]); this.showAddForm.set(false); this.addForm.reset({ productId: '', count: 1, location: '', condition: 'new' }); this.message.set(`${created.length} unique units were created.`); } catch { this.actionError.set('The units could not be created. Please try again.'); } finally { this.isSaving.set(false); } }
  openAction(item: InventoryItem, action: UnitAction): void { this.actionUnit.set(item); this.unitAction.set(action); this.actionNote.reset(); } closeAction(): void { this.actionUnit.set(null); this.actionNote.reset(); }
  async confirmAction(): Promise<void> { const item = this.actionUnit(); if (!item) return; if (this.actionNote.invalid) { this.actionNote.markAsTouched(); return; } const status = this.unitAction() === 'handover' ? 'rented' : 'available'; await this.updateItem(item, { status, history: [...(item.history ?? []), { at: new Date().toISOString(), action: this.unitAction(), byUserId: this.auth.profile()?.id ?? 'seller', notes: this.actionNote.value.trim() }] }); if (!this.actionError()) { this.message.set(`${item.code} was marked ${status}.`); this.closeAction(); } }
  async changeCondition(item: InventoryItem, event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const condition = this.conditions.find((option) => option === select.value);
    if (!condition || condition === item.condition || this.isSaving()) {
      select.value = item.condition;
      return;
    }
    await this.updateItem(item, {
      condition,
      history: [...(item.history ?? []), {
        at: new Date().toISOString(),
        action: 'inspection',
        byUserId: this.auth.profile()?.id ?? 'seller',
        notes: `Condition changed to ${condition}.`,
      }],
    });
    if (this.actionError()) select.value = item.condition;
    else this.message.set(`Condition saved for ${item.code}.`);
  }
  async openUnit(item: InventoryItem): Promise<void> {
    this.selectedItem.set(item);
    this.qrDataUrl.set('');
    this.qrError.set('');
    try {
      const url = await QRCode.toDataURL(item.code, { width: 360, margin: 4, errorCorrectionLevel: 'M' });
      if (this.selectedItem()?.id === item.id) this.qrDataUrl.set(url);
    } catch {
      if (this.selectedItem()?.id === item.id) this.qrError.set('QR preview unavailable. You can still copy the code.');
    }
  }
  async copyCode(code: string): Promise<void> { try { await navigator.clipboard.writeText(code); this.message.set('Unit code copied.'); } catch { this.actionError.set('Copy is not available in this browser. Select the code manually.'); } }
  printQr(): void { globalThis.print(); }
  private async updateItem(item: InventoryItem, changes: Partial<InventoryItem>): Promise<void> { this.isSaving.set(true); this.actionError.set(null); try { const result = await firstValueFrom(this.inventoryRepository.update(item.id, changes)); const updated = await firstValueFrom(this.inventoryRepository.get(result.id)); this.items.update((rows) => rows.map((row) => row.id === item.id ? updated : row)); if (this.selectedItem()?.id === item.id) this.selectedItem.set(updated); } catch { this.actionError.set('The unit could not be updated. Please try again.'); } finally { this.isSaving.set(false); } }
  private nextSequence(items: InventoryItem[], token: string): number { const pattern = new RegExp(`^PRD-${token}-(\\d+)$`); return items.reduce((highest, item) => { const match = item.code.match(pattern); return match ? Math.max(highest, Number(match[1])) : highest; }, 0) + 1; }
}
