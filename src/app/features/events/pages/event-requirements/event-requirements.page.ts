// Page #29   |   Owner: Raghad   |   URL: /events/:id/requirements
// Needs checklist; search items and link them to the event.
// Data used: eventRequirements, products, services
// YOUR PROMPT: run  npm run task -- 29  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { quantity } from '@core/validation/validators';
import type { EventRequirement } from '@data/models/event-requirement.model';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-event-requirements-page',
  imports: [AiSlot, ReactiveFormsModule, RouterLink, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  styleUrl: '../../raghad-palette.scss',
  styles: `
    .requirements-page { width:min(100% - 2rem, 76rem); margin:2rem auto 4rem; }
    .requirement-form { padding:1.5rem; border:1px solid var(--c-border); border-radius:1rem; background:var(--c-surface); }
    .requirement-form h2 { margin:0 0 1rem; font-family:var(--font-heading); }
    .requirement-form form { display:grid; grid-template-columns:minmax(0,4fr) minmax(0,2fr) minmax(0,3fr) minmax(0,3fr); gap:1rem; align-items:end; }
    .requirement-form app-form-field { min-width:0; margin:0; }
    .requirement-form app-form-field input, .requirement-form app-form-field select { display:block; width:100%; min-width:0; height:2.8rem; box-sizing:border-box; }
    .form-actions { display:flex; align-items:end; gap:.5rem; min-width:0; }
    .form-actions button { min-height:2.8rem; white-space:nowrap; }
    .form-actions button[type=submit] { flex:1; }
    .requirement-form button[type=submit] { background:var(--c-accent); color:#fff; }
    .requirements-page button { padding:.5rem .85rem; border:1px solid var(--c-heading); border-radius:.65rem; cursor:pointer; font:inherit; }
    .requirements-page button:hover:not(:disabled) { box-shadow:0 0 0 2px var(--c-accent-tint); }
    .requirements-page button:disabled { opacity:.5; cursor:wait; }
    .list-title { margin:1.75rem 0 1rem; font-family:var(--font-heading); }
    .requirements-table-wrap { border:1px solid var(--c-border); border-radius:1rem; overflow:hidden; margin-bottom:2rem; }
    .requirements-table-wrap th, .requirements-table-wrap td { padding:1rem; vertical-align:middle; }
    .requirements-table-wrap tbody th { background:var(--c-surface); overflow-wrap:anywhere; }
    .requirements-table-wrap small { display:block; margin-top:.35rem; font-size:.75rem; color:var(--c-muted); font-weight:400; }
    .requirement-actions { display:flex; gap:.5rem; flex-wrap:wrap; } .requirement-actions button { white-space:nowrap; font-size:.8rem; }
    .requirement-actions .remove { border-color:var(--c-danger); color:var(--c-danger); }
    @media(max-width:58rem) { .requirement-form form { grid-template-columns:repeat(2,minmax(0,1fr)); } .form-actions { grid-column:1/-1; } .requirements-table-wrap table, .requirements-table-wrap tbody, .requirements-table-wrap tr, .requirements-table-wrap td, .requirements-table-wrap th { display:block; } .requirements-table-wrap thead { display:none; } .requirements-table-wrap tr { padding:.75rem; border-bottom:1px solid var(--c-border); } .requirements-table-wrap td { display:flex; justify-content:space-between; gap:1rem; padding:.5rem; border:0; } .requirements-table-wrap td::before { content:attr(data-label); font-weight:600; } }
    @media(max-width:36rem) { .requirement-form { padding:1rem; } .requirement-form form { grid-template-columns:minmax(0,1fr); } .form-actions { grid-column:auto; flex-wrap:wrap; } }
  `,
  template: `
    <section class="requirements-page">
      <app-page-header title="Event requirements"><a [routerLink]="['/events', eventId]">Event details</a></app-page-header>
      <p>{{ completed() }} of {{ items().length }} complete</p>
      @for (total of costByCurrency(); track total.currency) { <p>Estimated cost {{ total.amount }} {{ total.currency }}</p> }
      <section class="requirement-form"><h2>{{ editingId() ? 'Edit requirement' : 'Add requirement' }}</h2><form [formGroup]="form" (ngSubmit)="add()" novalidate>
        <app-form-field class="requirement-field" label="Requirement" [control]="form.controls.label"><input [formControl]="form.controls.label" placeholder="e.g., Tables, Chairs…" /></app-form-field>
        <app-form-field class="quantity-field" label="Quantity" [control]="form.controls.quantity"><input type="number" [formControl]="form.controls.quantity" /></app-form-field>
        <app-form-field class="category-field" label="Category" [control]="form.controls.category">
          <select [formControl]="form.controls.category">@for (category of categories; track category) { <option [value]="category">{{ category }}</option> }</select>
        </app-form-field>
        <div class="form-actions"><button type="submit" [disabled]="isSaving()">{{ editingId() ? 'Save requirement' : 'Add requirement' }}</button>
        <button type="button" (click)="editingId.set(''); form.reset()">Reset</button></div>
      </form></section>
      @if (saveError()) { <p role="alert">{{ saveError() }}</p> }
      <h2 class="list-title">Requirements list</h2><app-data-state [loading]="isLoading()" [error]="error()" [empty]="items().length === 0" emptyTitle="No requirements yet" (retry)="load()">
        <div class="requirements-table-wrap"><table><thead><tr><th>#</th><th>Requirement</th><th>Quantity</th><th>Category</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        @for (item of items(); track item.id) {
          <tr><td data-label="#">{{ $index + 1 }}</td><th scope="row">{{ item.label }}@if (item.linkedItem; as linked) { <small>{{ linked.name }} · {{ linked.unitPrice }} {{ linked.currency }} per unit</small> }</th><td data-label="Quantity">{{ item.quantity }}</td><td data-label="Category">{{ item.category }}</td><td data-label="Status"><app-status-badge [status]="item.status" /></td><td data-label="Actions"><div class="requirement-actions">
            <button type="button" (click)="edit(item)" [disabled]="isSaving()">Edit</button><button type="button" (click)="linking.set(item)" [disabled]="isSaving()">Link item</button><button type="button" (click)="toggleDone(item)" [disabled]="isSaving()">{{ item.status === 'done' ? 'Mark open' : 'Mark done' }}</button><button class="remove" type="button" (click)="pendingDelete.set(item)" [disabled]="isSaving()">Remove</button>
          </div></td></tr>
        }</tbody></table></div>
      </app-data-state>
      @if (linking(); as requirement) {
        <section aria-label="Link catalog item">
          <h2>Link to {{ requirement.label }}</h2>
          <label>Search products and services <input #searchInput (input)="search.set(searchInput.value)" /></label>
          <button type="button" (click)="searchCatalog()" [disabled]="isSearching()">Search</button>
          <button type="button" (click)="linking.set(null)">Close</button>
          <app-data-state [loading]="isSearching()" [error]="searchError()" [empty]="results().length === 0" emptyTitle="No catalog matches" (retry)="searchCatalog()">
            @for (result of results(); track result.type + result.id) {
              <p>{{ result.name }} · {{ result.unitPrice }} {{ result.currency }} <button type="button" (click)="link(result)" [disabled]="isSaving()">Link</button></p>
            }
          </app-data-state>
        </section>
      }
      <app-confirm-dialog [open]="pendingDelete() !== null" title="Remove requirement?" confirmLabel="Remove" [danger]="true" (confirmed)="remove()" (cancelled)="pendingDelete.set(null)" />
      <!-- AI SLOT: Button at the top of the list. Keep this tag; the AI owner builds /ai/equipment-recommendation. -->
      <app-ai-slot feature="equipment-recommendation" label="Suggest equipment for this event" />
    </section>
  `,
})
export class EventRequirementsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly repository = inject(EventRequirementsRepository);
  private readonly products = inject(ProductsRepository);
  private readonly services = inject(ServicesRepository);
  readonly editingId = signal('');
  readonly linking = signal<EventRequirement | null>(null);
  readonly search = signal('');
  readonly isSearching = signal(false);
  readonly searchError = signal('');
  readonly results = signal<NonNullable<EventRequirement['linkedItem']>[]>([]);
  readonly eventId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly items = signal<EventRequirement[]>([]);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly saveError = signal('');
  readonly pendingDelete = signal<EventRequirement | null>(null);
  readonly completed = computed(() => this.items().filter(item => item.status === 'done').length);
  readonly estimatedCost = computed(() => this.items().reduce((sum, item) => sum + (item.estimatedCost ?? 0), 0));
  readonly costByCurrency = computed(() => {
    const totals = new Map<string, number>();
    for (const item of this.items()) {
      if (item.estimatedCost === undefined) continue;
      const currency = item.linkedItem?.currency ?? 'Currency not specified';
      totals.set(currency, (totals.get(currency) ?? 0) + item.estimatedCost);
    }
    return Array.from(totals, ([currency, amount]) => ({ currency, amount }));
  });
  readonly categories: EventRequirement['category'][] = ['furniture', 'sound-lighting', 'screens', 'stage', 'decor', 'photography', 'catering', 'venue', 'other'];
  readonly form = new FormGroup({
    label: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120), Validators.pattern(/\S/)] }),
    quantity: new FormControl(1, { nonNullable: true, validators: [Validators.required, quantity(1, 100000)] }),
    category: new FormControl<EventRequirement['category']>('other', { nonNullable: true, validators: [Validators.required] }),
  });
  constructor() { void this.load(); }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.error.set('');
    try { this.items.set(await firstValueFrom(this.repository.list({ eventId: this.eventId }))); }
    catch { this.error.set('Could not load requirements. Please try again.'); }
    finally { this.isLoading.set(false); }
  }

  async add(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.isSaving()) return;
    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const values = this.form.getRawValue();
      const previous = this.items().find(item => item.id === this.editingId());
      if (previous) {
        const changes = { ...values, label: values.label.trim(), estimatedCost: previous.linkedItem?.unitPrice === undefined ? previous.estimatedCost : previous.linkedItem.unitPrice * values.quantity };
        const updated = await firstValueFrom(this.repository.update(previous.id, changes));
        this.items.update(items => items.map(item => item.id === updated.id ? updated : item));
      } else {
        const item = await firstValueFrom(this.repository.create({ ...values, label: values.label.trim(), eventId: this.eventId, priority: 'medium', status: 'open' }));
        this.items.update(items => [...items, item]);
      }
      this.editingId.set('');
      this.form.reset();
    } catch { this.saveError.set('Could not add requirement. Please try again.'); }
    finally { this.isSaving.set(false); }
  }

  edit(item: EventRequirement): void {
    this.editingId.set(item.id);
    this.form.setValue({ label: item.label, category: item.category, quantity: item.quantity });
  }

  async searchCatalog(): Promise<void> {
    this.isSearching.set(true); this.searchError.set('');
    try {
      const [products, services] = await Promise.all([
        firstValueFrom(this.products.list({ status: 'published', search: this.search().trim() })),
        firstValueFrom(this.services.list({ status: 'published', search: this.search().trim() })),
      ]);
      this.results.set([
        ...products.map(product => ({ type: 'product' as const, id: product.id, name: product.name, unitPrice: product.salePrice ?? product.rentPriceDaily ?? 0, currency: product.currency, mode: product.salePrice === undefined ? 'rent' as const : 'buy' as const })),
        ...services.map(service => ({ type: 'service' as const, id: service.id, name: service.name, unitPrice: service.pricing.basePrice, currency: service.pricing.currency })),
      ]);
    } catch { this.searchError.set('Could not search the catalog. Please retry.'); }
    finally { this.isSearching.set(false); }
  }

  async link(linkedItem: NonNullable<EventRequirement['linkedItem']>): Promise<void> {
    const requirement = this.linking();
    if (!requirement || this.isSaving()) return;
    this.isSaving.set(true); this.saveError.set('');
    try {
      const updated = await firstValueFrom(this.repository.update(requirement.id, { linkedItem, status: 'linked', estimatedCost: (linkedItem.unitPrice ?? 0) * requirement.quantity }));
      this.items.update(items => items.map(item => item.id === updated.id ? updated : item));
      this.linking.set(null);
    } catch { this.saveError.set('Could not link this item. Please retry.'); }
    finally { this.isSaving.set(false); }
  }

  async toggleDone(item: EventRequirement): Promise<void> {
    if (this.isSaving()) return;
    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const updated = await firstValueFrom(this.repository.update(item.id, { status: item.status === 'done' ? 'open' : 'done' }));
      this.items.update(items => items.map(row => row.id === updated.id ? updated : row));
    } catch { this.saveError.set('Could not update requirement. Please try again.'); }
    finally { this.isSaving.set(false); }
  }

  async remove(): Promise<void> {
    const item = this.pendingDelete();
    if (!item || this.isSaving()) return;
    this.pendingDelete.set(null);
    this.isSaving.set(true);
    this.saveError.set('');
    try {
      await firstValueFrom(this.repository.delete(item.id));
      this.items.update(items => items.filter(row => row.id !== item.id));
    } catch { this.saveError.set('Could not remove requirement. Please try again.'); }
    finally { this.isSaving.set(false); }
  }
}
