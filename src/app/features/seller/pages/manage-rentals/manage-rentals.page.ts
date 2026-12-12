// Page #43   |   Owner: Sara Alrjoub   |   URL: /seller/rentals
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { Rental } from '@data/models/rental.model';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { RENTAL_STATUS_TRANSITIONS, canTransition, type RentalStatus, todayKey } from '../../seller.logic';

const LOAD_ERROR = 'We could not load rental requests. Please try again.';
const NOTIFIABLE_STATUSES: RentalStatus[] = ['approved', 'rejected', 'delivered', 'returned'];

import { SellerSuccessDialogComponent } from '../../seller-success-dialog.component';

@Component({
  selector: 'app-manage-rentals-page',
  styleUrls: ['../../seller-theme.scss', '../../seller-theme-polish.scss', '../../seller-live-filters.scss', '../../seller-compact-forms.scss'],
  imports: [SellerSuccessDialogComponent, CurrencyPipe, DatePipe, ReactiveFormsModule, AiSlot, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Manage rentals" subtitle="Approve requests, follow delivery, and record every return." />
      <div class="toolbar live-filter-bar" role="group" aria-label="Rental filters">
        <label class="live-search">Search
          <input #searchBox type="search" placeholder="Rental number, equipment, or customer" [value]="search()" (input)="search.set(searchBox.value)" />
        </label>
        <label>Status
          <select [value]="statusFilter()" (change)="setStatusFilter($event)">
            <option value="all">All statuses</option>
            @for (status of statuses; track status) { <option [value]="status">{{ status }}</option> }
          </select>
        </label>
        <button class="clear-search" type="button" aria-label="Clear rental search" [disabled]="!search()"
          (click)="search.set(''); searchBox.focus()">Clear</button>
        <span class="filter-count">{{ filteredRentals().length }} requests</span>
      </div>
      <app-seller-success-dialog [message]="actionMessage()" (dismissed)="actionMessage.set(null)" />
      @if (actionError() && !returningRental()) { <p class="error" role="alert">{{ actionError() }}</p> }
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="filteredRentals().length === 0"
        [emptyTitle]="rentals().length ? 'No matching rentals' : 'No rental requests'"
        [emptyMessage]="rentals().length ? 'Try another search or status.' : 'Requests for your equipment will appear here.'" (retry)="load()">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Rental</th><th>Equipment</th><th>Period</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              @for (rental of filteredRentals(); track rental.id) {
                <tr>
                  <td><button class="link" type="button" (click)="selectedRental.set(rental)">{{ rental.rentalNo }}</button></td>
                  <td><strong>{{ rental.product.name }}</strong><small>{{ rental.quantity }} units</small></td>
                  <td>{{ rental.startDate | date:'mediumDate' }} – {{ rental.endDate | date:'mediumDate' }}</td>
                  <td>{{ rental.totalDue | currency:rental.currency:'symbol':'1.3-3' }}</td>
                  <td><app-status-badge [status]="rental.status" /></td>
                  <td class="action-cell"><div class="row-actions">
                    @if (canMove(rental, 'approved')) { <button type="button" class="primary" (click)="changeStatus(rental, 'approved')">Accept</button> }
                    @if (canMove(rental, 'rejected')) { <button type="button" class="danger-text" (click)="askReject(rental)">Reject</button> }
                    @if (canMove(rental, 'delivered')) { <button type="button" (click)="changeStatus(rental, 'delivered')">Delivered</button> }
                    @if (canMove(rental, 'active')) { <button type="button" (click)="changeStatus(rental, 'active')">Start rental</button> }
                    @if (canMarkLate(rental)) { <button type="button" class="warning" (click)="changeStatus(rental, 'late')">Mark late</button> }
                    @if (canMove(rental, 'returned')) { <button type="button" (click)="openReturn(rental)">Record return</button> }
                    @if (canMove(rental, 'completed')) { <button type="button" (click)="changeStatus(rental, 'completed')">Complete</button> }
                    <button type="button" (click)="selectedRental.set(rental)">Details</button>
                  </div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </app-data-state>
      @if (selectedRental(); as rental) {
        <aside class="drawer" aria-label="Rental details">
          <div class="drawer-head"><div><p class="eyebrow">{{ rental.rentalNo }}</p><h2>{{ rental.product.name }}</h2></div><button type="button" aria-label="Close details" (click)="selectedRental.set(null)">×</button></div>
          <dl>
            <div><dt>Customer</dt><dd>{{ rental.delivery.address.recipientName }}</dd></div>
            <div><dt>Phone</dt><dd>{{ rental.delivery.address.phone }}</dd></div>
            <div><dt>Address</dt><dd>{{ rental.delivery.address.line1 }}, {{ rental.delivery.address.city }}</dd></div>
            <div><dt>Rental period</dt><dd>{{ rental.startDate }} → {{ rental.endDate }} ({{ rental.days }} days)</dd></div>
            <div><dt>Rental cost</dt><dd>{{ rental.rentCost | currency:rental.currency:'symbol':'1.3-3' }}</dd></div>
            <div><dt>Deposit</dt><dd>{{ rental.depositAmount | currency:rental.currency:'symbol':'1.3-3' }}</dd></div>
          </dl>
          <h3>Status history</h3>
          <ol class="timeline">
            @for (entry of rental.statusHistory ?? []; track entry.at) { <li><app-status-badge [status]="entry.status" /><small>{{ entry.at | date:'medium' }}</small></li> }
          </ol>
        </aside>
      }
      @if (returningRental(); as rental) {
        <div class="modal-backdrop">
          <form class="modal" [formGroup]="returnForm" (ngSubmit)="confirmReturn()" novalidate>
            <div class="drawer-head"><div><p class="eyebrow">Return inspection</p><h2>{{ rental.product.name }}</h2></div><button type="button" aria-label="Close" (click)="closeReturn()">×</button></div>
            <app-form-field label="Condition note" [control]="conditionNote" [required]="true" hint="Describe damage, missing parts, or confirm that the item is in good condition.">
              <textarea rows="4" [formControl]="conditionNote"></textarea>
            </app-form-field>
            <app-ai-slot feature="condition-checker" label="Check condition from a photo" />
            @if (actionError()) { <p class="error" role="alert">{{ actionError() }}</p> }
            <div class="modal-actions"><button type="button" (click)="closeReturn()">Cancel</button><button class="primary" type="submit" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Confirm return' }}</button></div>
          </form>
        </div>
      }
      <app-confirm-dialog [open]="rentalToReject() !== null" title="Reject this rental request?" message="The customer will see the request as rejected." confirmLabel="Reject request" [danger]="true" (confirmed)="confirmReject()" (cancelled)="rentalToReject.set(null)" />
    </section>
  `,
  styles: `
    .page { max-width: 78rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .toolbar, .drawer-head, .modal-actions { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
    .toolbar { padding: var(--space-3); margin-block-end: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    label { display: grid; gap: var(--space-1); font-weight: 600; } select, textarea { min-width: 12rem; }
    .count, small, .eyebrow { color: var(--c-muted); } small { display: block; margin-block-start: .2rem; }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); }
    table { width: 100%; border-collapse: collapse; } th, td { padding: .85rem; border-block-end: 1px solid var(--c-border); text-align: start; vertical-align: top; } th { color: var(--c-muted); font-size: .78rem; text-transform: uppercase; letter-spacing: .05em; }
    .actions { display: flex; flex-wrap: wrap; gap: var(--space-1); min-width: 16rem; } button { cursor: pointer; } .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; } .danger-text { color: var(--c-danger); } .warning { color: var(--c-warning); }
    .link { padding: 0; border: 0; background: transparent; color: var(--c-accent); font-weight: 700; }
    .drawer { position: fixed; inset-block: 0; inset-inline-end: 0; width: min(30rem, 94vw); z-index: 20; overflow: auto; padding: var(--space-4); background: var(--c-surface); box-shadow: var(--shadow); border-inline-start: 1px solid var(--c-border); }
    h2, .eyebrow { margin: 0; } .eyebrow { font-size: .75rem; text-transform: uppercase; letter-spacing: .08em; } dl { display: grid; gap: var(--space-2); } dl div { padding: var(--space-2); background: var(--c-bg); border-radius: var(--radius); } dt { color: var(--c-muted); font-size: .8rem; } dd { margin: .2rem 0 0; font-weight: 600; }
    .timeline { display: grid; gap: var(--space-2); padding-inline-start: 1.5rem; } .timeline li { display: flex; justify-content: space-between; align-items: center; gap: var(--space-2); }
    .modal-backdrop { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; padding: var(--space-3); background: rgb(0 0 0 / .48); }
    .modal { width: min(34rem, 100%); padding: var(--space-4); border-radius: var(--radius); background: var(--c-surface); box-shadow: var(--shadow); } .modal-actions { justify-content: flex-end; margin-block-start: var(--space-3); }
    .error { color: var(--c-danger); }
    @media (max-width: 48rem) { .toolbar { align-items: stretch; flex-direction: column; } .actions { min-width: 12rem; } }
  `,
})
export class ManageRentalsPage {
  private readonly auth = inject(AuthService);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly notifications = inject(NotificationService);
  readonly rentals = signal<Rental[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly isSaving = signal(false);
  readonly statusFilter = signal<'all' | RentalStatus>('all');
  readonly search = signal('');
  readonly selectedRental = signal<Rental | null>(null);
  readonly returningRental = signal<Rental | null>(null);
  readonly rentalToReject = signal<Rental | null>(null);
  readonly statuses: RentalStatus[] = ['requested', 'approved', 'delivered', 'active', 'late', 'returned', 'completed', 'rejected', 'cancelled'];
  readonly conditionNote = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(500)] });
  readonly returnForm = new FormGroup({ conditionNote: this.conditionNote });
  readonly filteredRentals = computed(() => {
    const filter = this.statusFilter();
    const query = this.search().trim().toLowerCase();
    return this.rentals().filter((rental) => {
      if (filter !== 'all' && rental.status !== filter) return false;
      return !query || [rental.rentalNo, rental.product?.name, rental.delivery?.address?.recipientName]
        .some((field) => field?.toLowerCase().includes(query));
    });
  });

  constructor() { void this.load(); }

  async load(): Promise<void> {
    this.isLoading.set(true); this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const companyId = this.auth.profile()?.companyId;
      if (!companyId) throw new Error('No company is linked to this account.');
      this.rentals.set(await firstValueFrom(this.rentalsRepository.list({ companyId, sortBy: 'createdAt', order: 'desc' })));
    } catch { this.loadError.set(LOAD_ERROR); }
    finally { this.isLoading.set(false); }
  }

  setStatusFilter(event: Event): void { this.statusFilter.set((event.target as HTMLSelectElement).value as 'all' | RentalStatus); }
  canMove(rental: Rental, status: RentalStatus): boolean { return canTransition(RENTAL_STATUS_TRANSITIONS, rental.status, status); }
  canMarkLate(rental: Rental): boolean { return this.canMove(rental, 'late') && rental.endDate < todayKey(); }
  askReject(rental: Rental): void { this.rentalToReject.set(rental); }

  async confirmReject(): Promise<void> {
    const rental = this.rentalToReject(); this.rentalToReject.set(null);
    if (rental) await this.changeStatus(rental, 'rejected');
  }

  openReturn(rental: Rental): void { this.actionError.set(null); this.conditionNote.setValue(rental.return.conditionNotes ?? ''); this.returningRental.set(rental); }
  closeReturn(): void { this.returningRental.set(null); this.conditionNote.reset(); }

  async confirmReturn(): Promise<void> {
    const rental = this.returningRental();
    if (!rental) return;
    if (this.conditionNote.invalid) { this.conditionNote.markAsTouched(); return; }
    await this.changeStatus(rental, 'returned', this.conditionNote.value.trim());
    if (!this.actionError()) this.closeReturn();
  }

  async changeStatus(rental: Rental, nextStatus: RentalStatus, conditionNotes?: string): Promise<void> {
    if (this.isSaving() || this.rentals().find((item) => item.id === rental.id)?.status !== rental.status) return;
    if (!this.canMove(rental, nextStatus)) return;
    this.isSaving.set(true); this.actionError.set(null);
    try {
      const userId = this.auth.profile()?.id ?? 'seller';
      const now = new Date().toISOString();
      const changes: Partial<Rental> = { status: nextStatus, statusHistory: [...(rental.statusHistory ?? []), { status: nextStatus, at: now, byUserId: userId }] };
      if (nextStatus === 'delivered') changes.delivery = { ...rental.delivery, deliveredAt: now };
      if (nextStatus === 'returned') changes.return = { ...rental.return, returnedAt: now, conditionNotes: conditionNotes ?? rental.return.conditionNotes };
      const updated = await firstValueFrom(this.rentalsRepository.update(rental.id, changes));
      this.rentals.update((all) => all.map((item) => item.id === rental.id ? updated : item));
      if (this.selectedRental()?.id === rental.id) this.selectedRental.set(updated);
      this.actionMessage.set(`Rental ${rental.rentalNo} is now ${updated.status}.`);
      if (NOTIFIABLE_STATUSES.includes(nextStatus) && updated.status === nextStatus && rental.userId && rental.userId !== userId) {
        await this.notifications.notify(rental.userId, 'rental', 'Rental update',
          `Your rental ${rental.rentalNo} is now ${nextStatus}.`, `/rentals/${encodeURIComponent(rental.id)}`);
      }
    } catch { this.actionError.set('The rental status could not be updated. Please try again.'); }
    finally { this.isSaving.set(false); }
  }
}
