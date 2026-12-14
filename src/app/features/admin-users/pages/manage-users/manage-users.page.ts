// URL: /admin/users
// View and manage customer accounts: search, filters, suspend / reactivate (only the `status` changes).
import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { User } from '@data/models/user.model';
import { NotificationService } from '@core/notifications';
import { UsersRepository } from '@data/repositories/users.repository';
import {
  ConfirmDialogComponent,
  DataStateComponent,
  DetailsDialogComponent,
  FormFieldComponent,
  PageHeaderComponent,
  PaginationComponent,
  StatusBadgeComponent,
  pageSlice,
} from '@shared/ui';
import {
  MAX_REASON_LENGTH,
  MIN_REASON_LENGTH,
  availableAction,
  filterUsers,
  statusAfter,
  statusMessage,
  type UserAction,
  type UserFilters,
} from '../../services/manage-users.logic';

const PAGE_SIZE = 10;
// How often the open page looks for new accounts.
const REFRESH_EVERY_MS = 15_000;
const LOAD_ERROR = 'We could not load the users. Please try again.';
const ACTION_ERROR = 'We could not save the change. Please try again.';

@Component({
  selector: 'app-manage-users-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    ConfirmDialogComponent,
    DataStateComponent,
    DetailsDialogComponent,
    FormFieldComponent,
    PageHeaderComponent,
    PaginationComponent,
    StatusBadgeComponent,
  ],
  template: `
    <section class="page">
      <app-page-header title="Manage users" subtitle="View customer and admin accounts, suspend or reactivate them." />

      <div class="filters">
        <input type="search" aria-label="Search by name or e-mail" placeholder="Search by name or e-mail" [value]="filters().search" (input)="setSearch($any($event.target).value)" />
        <select aria-label="Filter by role" [value]="filters().role" (change)="setRole($any($event.target).value)">
          <option value="">All roles</option>
          <option value="customer">Customer</option>
          <option value="admin">Admin</option>
        </select>
        <select aria-label="Filter by status" [value]="filters().status" (change)="setStatus($any($event.target).value)">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="suspended">Suspended</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      @if (actionMessage()) { <p class="ok" role="status">{{ actionMessage() }}</p> }
      @if (actionError()) { <p class="problem" role="alert">{{ actionError() }}</p> }

      @if (suspendTarget(); as target) {
        <form class="panel" (submit)="$event.preventDefault(); confirmSuspend()" novalidate>
          <h2>Suspend {{ target.displayName }}?</h2>
          <app-form-field label="Reason" [control]="reasonControl" [required]="true" hint="The user will see this reason.">
            <textarea rows="3" [formControl]="reasonControl"></textarea>
          </app-form-field>
          <div class="buttons">
            <button type="button" class="outline" (click)="cancelSuspend()">Cancel</button>
            <button type="submit" class="danger-button" [disabled]="isWorking()">Suspend account</button>
          </div>
        </form>
      }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="filteredUsers().length === 0"
        emptyTitle="No users found"
        emptyMessage="Try another search or filter."
        (retry)="load()"
      >
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Name</th><th>E-mail</th><th>Role</th><th>Status</th><th>Created</th><th>Actions</th></tr>
            </thead>
            <tbody>
              @for (user of visibleUsers(); track user.id) {
                <tr>
                  <td>{{ user.displayName }}</td>
                  <td>{{ user.email }}</td>
                  <td>{{ user.role }}</td>
                  <td><app-status-badge [status]="user.status" /></td>
                  <td>{{ user.createdAt | date: 'mediumDate' }}</td>
                  <td class="buttons">
                    <button type="button" class="outline" (click)="selectedUser.set(user)">Details</button>
                    @switch (actionFor(user)) {
                      @case ('suspend') { <button type="button" class="danger" (click)="startSuspend(user)">Suspend</button> }
                      @case ('reactivate') { <button type="button" class="outline" (click)="reactivateTarget.set(user)">Reactivate</button> }
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pagination [total]="filteredUsers().length" [pageSize]="pageSize" [(page)]="page" />
      </app-data-state>

      @if (selectedUser(); as details) {
        <app-details-dialog [title]="details.displayName" (closed)="selectedUser.set(null)">
          <dl>
            <dt>E-mail</dt><dd>{{ details.email }}</dd>
            <dt>Phone</dt><dd>{{ details.phone || '—' }}</dd>
            <dt>Role</dt><dd>{{ details.role }}</dd>
            <dt>Status</dt><dd>{{ details.status }}</dd>
            <dt>Language</dt><dd>{{ details.preferences.language }}</dd>
            <dt>Created</dt><dd>{{ details.createdAt | date: 'medium' }}</dd>
            <dt>Last login</dt><dd>{{ details.lastLoginAt ? (details.lastLoginAt | date: 'medium') : '—' }}</dd>
          </dl>
        </app-details-dialog>
      }

      <app-confirm-dialog
        [open]="reactivateTarget() !== null"
        title="Reactivate this account?"
        message="The user will be able to log in again."
        confirmLabel="Reactivate"
        (confirmed)="confirmReactivate()"
        (cancelled)="reactivateTarget.set(null)"
      />
    </section>
  `,
  styleUrl: '../../../../shared/ui/admin-list-polish.scss',
  styles: `
    /* Cards, table and buttons follow the design system (only design-token colours) */
    .page { max-width: 64rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: 1rem; background: var(--c-surface); box-shadow: var(--shadow); margin-block-end: var(--space-3); }
    table { inline-size: 100%; border-collapse: collapse; }
    th, td { text-align: start; padding: var(--space-3); border-block-end: 1px solid var(--c-border); }
    th { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--c-muted); background: var(--c-accent-soft); }
    tbody tr { transition: background-color var(--speed) var(--ease); }
    tbody tr:hover { background: var(--c-accent-soft); }
    tbody tr:last-child td { border-block-end: none; }
    td.buttons { display: table-cell; white-space: nowrap; }
    td.buttons button { margin-inline-end: var(--space-2); }
    .panel { border: 1px solid var(--c-border); border-radius: 1rem; background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-4); margin-block: var(--space-3); }
    .panel h2 { margin: 0 0 var(--space-2); font-size: 1.35rem; }
    .buttons { display: flex; gap: var(--space-2); flex-wrap: wrap; }
    button { border-radius: 999px; font-weight: 600; padding: 0.45rem 1.1rem; }
    .outline { background: transparent; color: var(--c-accent); border: 1.5px solid var(--c-accent); }
    .danger { background: transparent; color: var(--c-danger); border: 1.5px solid var(--c-danger); }
    .danger-button { background: var(--c-danger); color: var(--c-on-accent); border-color: transparent; }
    .ok { color: var(--c-success); font-weight: 600; }
    .problem { color: var(--c-danger); font-weight: 600; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: var(--space-2) var(--space-4); }
    dt { font-weight: 600; color: var(--c-muted); }
    dd { margin: 0; }
    .filters { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-block-end: var(--space-4); }
    .filters input[type='search'] { flex: 1 1 14rem; border-radius: 999px; padding-inline: 1.1rem; }
    .filters select { border-radius: 999px; padding-inline: 1rem; }
  `,
})
export class ManageUsersPage {
  private readonly auth = inject(AuthService);
  private readonly usersRepository = inject(UsersRepository);
  private readonly notifications = inject(NotificationService);

  readonly pageSize = PAGE_SIZE;
  readonly users = signal<User[]>([]);
  readonly filters = signal<UserFilters>({ search: '', role: '', status: '' });
  readonly page = signal(1);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isWorking = signal(false);
  readonly selectedUser = signal<User | null>(null);
  readonly suspendTarget = signal<User | null>(null);
  readonly reactivateTarget = signal<User | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  readonly reasonControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(MIN_REASON_LENGTH), Validators.maxLength(MAX_REASON_LENGTH)],
  });

  readonly filteredUsers = computed(() => filterUsers(this.users(), this.filters()));
  readonly visibleUsers = computed(() => pageSlice(this.filteredUsers(), this.page(), PAGE_SIZE));

  constructor() {
    void this.load();
    const timer = setInterval(() => void this.refresh(), REFRESH_EVERY_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  actionFor(user: User): UserAction | null {
    return availableAction(user, this.auth.profile()?.id ?? '');
  }

  setSearch(search: string): void {
    this.filters.update((current) => ({ ...current, search }));
    this.page.set(1);
  }

  setRole(role: string): void {
    this.filters.update((current) => ({ ...current, role: role as UserFilters['role'] }));
    this.page.set(1);
  }

  setStatus(status: string): void {
    this.filters.update((current) => ({ ...current, status: status as UserFilters['status'] }));
    this.page.set(1);
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      this.users.set((await firstValueFrom(this.usersRepository.list())) ?? []);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Reads the users again without the loading spinner, so a new account shows up at the top by itself. */
  async refresh(): Promise<void> {
    if (document.hidden || this.isLoading() || this.loadError()) return;
    const shownBefore = this.users();
    try {
      const fresh = (await firstValueFrom(this.usersRepository.list())) ?? [];
      // If a suspend / reactivate changed the list while we were reading, the answer is already old.
      if (this.users() === shownBefore) this.users.set(fresh);
    } catch {
      // Keep the list that is on screen; the next round tries again.
    }
  }

  startSuspend(user: User): void {
    this.reasonControl.reset('');
    this.suspendTarget.set(user);
  }

  cancelSuspend(): void {
    this.suspendTarget.set(null);
  }

  async confirmSuspend(): Promise<void> {
    const user = this.suspendTarget();
    if (!user) return;
    if (this.reasonControl.invalid) {
      this.reasonControl.markAsTouched();
      return;
    }
    await this.changeStatus(user, 'suspend', this.reasonControl.value);
    this.suspendTarget.set(null);
  }

  async confirmReactivate(): Promise<void> {
    const user = this.reactivateTarget();
    this.reactivateTarget.set(null);
    if (!user) return;
    await this.changeStatus(user, 'reactivate', '');
  }

  private async changeStatus(user: User, action: UserAction, reason: string): Promise<void> {
    // Second check on top of the hidden button: nobody can suspend themselves.
    if (this.actionFor(user) !== action) return;

    this.isWorking.set(true);
    this.actionMessage.set(null);
    this.actionError.set(null);
    try {
      const status = statusAfter(action);
      await firstValueFrom(this.usersRepository.update(user.id, { status }));
      this.users.update((list) => list.map((item) => (item.id === user.id ? { ...item, status } : item)));
      // notify() never throws: the status is already saved, so a missing notification is not an error here.
      const message = statusMessage(action, reason);
      await this.notifications.notify(user.id, 'system', message.title, message.body, '/account/profile');
      this.actionMessage.set(action === 'suspend' ? `${user.displayName} was suspended.` : `${user.displayName} is active again.`);
    } catch {
      this.actionError.set(ACTION_ERROR);
    } finally {
      this.isWorking.set(false);
    }
  }
}
