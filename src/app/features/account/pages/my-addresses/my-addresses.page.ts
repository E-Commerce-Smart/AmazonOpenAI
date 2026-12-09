// Page #39   |   Owner: Alaa   |   URL: /account/addresses
// Delivery addresses and event locations. One default address per user.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { phone } from '@core/validation/validators';
import type { Address } from '@data/models/address.model';
import { AddressesRepository } from '@data/repositories/addresses.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { AccountTabsComponent } from '../../components/account-tabs.component';
import {
  addressText,
  addressesToUnsetDefault,
  buildAddressData,
  decideDefault,
  nextDefaultAfterDelete,
  sortAddresses,
} from '../../services/my-addresses.logic';

const LOAD_ERROR = 'We could not load your addresses. Please try again.';
const ACTION_ERROR = 'We could not save the change. Please try again.';
const MAX_TEXT_LENGTH = 100;

@Component({
  selector: 'app-my-addresses-page',
  imports: [ReactiveFormsModule, AccountTabsComponent, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-account-tabs />
      <app-page-header title="My addresses" subtitle="Delivery addresses and event locations.">
        <button type="button" class="primary" (click)="startNew()">Add address</button>
      </app-page-header>

      @if (actionMessage()) { <p class="ok" role="status">{{ actionMessage() }}</p> }
      @if (actionError()) { <p class="problem" role="alert">{{ actionError() }}</p> }

      @if (isFormOpen()) {
        <form class="panel" [formGroup]="form" (ngSubmit)="save()" novalidate>
          <h2>{{ editingAddress() ? 'Edit address' : 'New address' }}</h2>
          <app-form-field label="Label" [control]="form.controls.label" [required]="true" hint="Home, Office, Venue…">
            <input type="text" [formControl]="form.controls.label" />
          </app-form-field>
          <app-form-field label="Type" [control]="form.controls.kind">
            <select [formControl]="form.controls.kind">
              <option value="delivery">Delivery</option>
              <option value="event">Event location</option>
            </select>
          </app-form-field>
          <app-form-field label="Recipient name" [control]="form.controls.recipientName" [required]="true">
            <input type="text" autocomplete="name" [formControl]="form.controls.recipientName" />
          </app-form-field>
          <app-form-field label="Phone" [control]="form.controls.phone" [required]="true">
            <input type="tel" autocomplete="tel" [formControl]="form.controls.phone" />
          </app-form-field>
          <app-form-field label="Address line 1" [control]="form.controls.line1" [required]="true">
            <input type="text" [formControl]="form.controls.line1" />
          </app-form-field>
          <app-form-field label="Address line 2" [control]="form.controls.line2">
            <input type="text" [formControl]="form.controls.line2" />
          </app-form-field>
          <app-form-field label="City" [control]="form.controls.city" [required]="true">
            <input type="text" [formControl]="form.controls.city" />
          </app-form-field>
          <app-form-field label="Country" [control]="form.controls.country" [required]="true">
            <input type="text" [formControl]="form.controls.country" />
          </app-form-field>
          <label class="check">
            <input type="checkbox" [formControl]="form.controls.isDefault" />
            Make this my default address
          </label>
          <div class="buttons">
            <button type="button" (click)="closeForm()">Cancel</button>
            <button type="submit" class="primary" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Save address' }}</button>
          </div>
        </form>
      }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="addresses().length === 0 && !isFormOpen()"
        emptyTitle="No addresses yet"
        emptyMessage="Add an address to use it at checkout."
        (retry)="load()"
      >
        @for (address of sortedAddresses(); track address.id) {
          <article class="panel address">
            <div>
              <h3>
                {{ address.label }}
                @if (address.isDefault) { <app-status-badge status="default" /> }
              </h3>
              <p>{{ address.recipientName }} · {{ address.phone }}</p>
              <p class="muted">{{ describe(address) }}</p>
            </div>
            <div class="buttons">
              @if (!address.isDefault) {
                <button type="button" (click)="makeDefault(address)">Set as default</button>
              }
              <button type="button" (click)="startEdit(address)">Edit</button>
              <button type="button" class="danger" (click)="addressToDelete.set(address)">Delete</button>
            </div>
          </article>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="addressToDelete() !== null"
        title="Delete this address?"
        message="This cannot be undone."
        confirmLabel="Delete"
        [danger]="true"
        (confirmed)="confirmDelete()"
        (cancelled)="addressToDelete.set(null)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .panel { border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); padding: var(--space-3); margin-block-end: var(--space-3); }
    .address { display: flex; justify-content: space-between; flex-wrap: wrap; gap: var(--space-2); }
    .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; }
    .check { display: flex; gap: var(--space-2); margin-block-end: var(--space-3); }
    .muted { color: var(--c-muted); font-size: 0.9rem; }
    .ok { color: var(--c-success); }
    .problem { color: var(--c-danger); }
    .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
    .danger { color: var(--c-danger); }
  `,
})
export class MyAddressesPage {
  private readonly auth = inject(AuthService);
  private readonly addressesRepository = inject(AddressesRepository);

  readonly addresses = signal<Address[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isFormOpen = signal(false);
  readonly isSaving = signal(false);
  readonly editingAddress = signal<Address | null>(null);
  readonly addressToDelete = signal<Address | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  readonly sortedAddresses = computed(() => sortAddresses(this.addresses()));

  readonly form = new FormGroup({
    label: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(30)] }),
    kind: new FormControl<'delivery' | 'event'>('delivery', { nonNullable: true }),
    recipientName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(MAX_TEXT_LENGTH)] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required, phone] }),
    line1: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(MAX_TEXT_LENGTH)] }),
    line2: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(MAX_TEXT_LENGTH)] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(MAX_TEXT_LENGTH)] }),
    country: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(MAX_TEXT_LENGTH)] }),
    isDefault: new FormControl(false, { nonNullable: true }),
  });

  constructor() {
    void this.load();
  }

  describe(address: Address): string {
    return addressText(address);
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id;
      if (!userId) {
        this.loadError.set('Please log in to see your addresses.');
        return;
      }
      this.addresses.set((await firstValueFrom(this.addressesRepository.list({ userId }))) ?? []);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  startNew(): void {
    this.editingAddress.set(null);
    this.form.reset({ kind: 'delivery', isDefault: this.addresses().length === 0 });
    this.isFormOpen.set(true);
  }

  startEdit(address: Address): void {
    this.editingAddress.set(address);
    this.form.setValue({
      label: address.label,
      kind: address.kind,
      recipientName: address.recipientName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2 ?? '',
      city: address.city,
      country: address.country,
      isDefault: address.isDefault,
    });
    this.isFormOpen.set(true);
  }

  closeForm(): void {
    this.isFormOpen.set(false);
    this.editingAddress.set(null);
  }

  async save(): Promise<void> {
    const userId = this.auth.profile()?.id;
    if (!userId) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.clearMessages();
    try {
      const values = this.form.getRawValue();
      const editing = this.editingAddress();
      const isDefault = decideDefault(this.addresses(), editing, values.isDefault);
      const data = buildAddressData(userId, values, isDefault);
      const saved = editing
        ? await firstValueFrom(this.addressesRepository.update(editing.id, data))
        : await firstValueFrom(this.addressesRepository.create(data));
      if (isDefault) await this.unsetOtherDefaults(saved.id);
      this.closeForm();
      this.actionMessage.set('The address was saved.');
      await this.reloadAddresses();
    } catch {
      this.actionError.set(ACTION_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }

  async makeDefault(address: Address): Promise<void> {
    this.clearMessages();
    try {
      await firstValueFrom(this.addressesRepository.update(address.id, { isDefault: true }));
      await this.unsetOtherDefaults(address.id);
      this.actionMessage.set(`"${address.label}" is now your default address.`);
      await this.reloadAddresses();
    } catch {
      this.actionError.set(ACTION_ERROR);
    }
  }

  async confirmDelete(): Promise<void> {
    const address = this.addressToDelete();
    this.addressToDelete.set(null);
    if (!address) return;

    this.clearMessages();
    try {
      await firstValueFrom(this.addressesRepository.delete(address.id));
      const remaining = this.addresses().filter((item) => item.id !== address.id);
      const newDefault = nextDefaultAfterDelete(remaining, address);
      if (newDefault) await firstValueFrom(this.addressesRepository.update(newDefault.id, { isDefault: true }));
      this.actionMessage.set('The address was deleted.');
      await this.reloadAddresses();
    } catch {
      this.actionError.set(ACTION_ERROR);
    }
  }

  private async unsetOtherDefaults(newDefaultId: string): Promise<void> {
    const toUnset = addressesToUnsetDefault(this.addresses(), newDefaultId);
    for (const address of toUnset) {
      await firstValueFrom(this.addressesRepository.update(address.id, { isDefault: false }));
    }
  }

  private async reloadAddresses(): Promise<void> {
    const userId = this.auth.profile()?.id ?? '';
    this.addresses.set((await firstValueFrom(this.addressesRepository.list({ userId }))) ?? []);
  }

  private clearMessages(): void {
    this.actionMessage.set(null);
    this.actionError.set(null);
  }
}
