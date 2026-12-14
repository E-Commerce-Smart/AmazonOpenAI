// URL: /admin/companies
// Review company / provider accounts: approve, reject, suspend. The company and its owner change together.
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { EmailService } from '@core/email/email.service';
import type { Company } from '@data/models/company.model';
import type { User } from '@data/models/user.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { NotificationService } from '@core/notifications';
import { UsersRepository } from '@data/repositories/users.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import {
  COMPANY_TABS,
  MAX_REASON_LENGTH,
  MIN_REASON_LENGTH,
  actionLabel,
  availableActions,
  buildDecisionEmail,
  companiesInTab,
  decisionMessage,
  needsReason,
  statusesAfter,
  type CompanyAction,
  type CompanyStatus,
} from '../../services/manage-companies.logic';

const LOAD_ERROR = 'We could not load the companies. Please try again.';
const ACTION_ERROR = 'Could not save the company decision. Please retry; saved changes are shown after reloading.';

interface PendingDecision {
  company: Company;
  action: CompanyAction;
}

@Component({
  selector: 'app-manage-companies-page',
  imports: [DatePipe, ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Manage companies" subtitle="Approve or suspend company and provider accounts." />

      <nav class="tabs" aria-label="Company status">
        @for (tab of tabs; track tab.status) {
          <button type="button" [class.selected]="selectedTab() === tab.status" [attr.aria-pressed]="selectedTab() === tab.status" (click)="chooseTab(tab.status)">
            {{ tab.label }} ({{ countIn(tab.status) }})
          </button>
        }
      </nav>

      @if (actionMessage()) { <p class="ok" role="status">{{ actionMessage() }}</p> }
      @if (actionWarning()) { <p class="warning" role="status">{{ actionWarning() }}</p> }
      @if (actionError()) { <p class="problem" role="alert">{{ actionError() }}</p> }

      @if (reasonDecision(); as decision) {
        <form class="panel" (submit)="$event.preventDefault(); confirmWithReason()" novalidate>
          <h2>{{ label(decision.action) }} {{ decision.company.name }}?</h2>
          <app-form-field label="Reason" [control]="reasonControl" [required]="true" hint="The owner gets this reason by e-mail.">
            <textarea rows="3" [formControl]="reasonControl"></textarea>
          </app-form-field>
          <div class="buttons">
            <button type="button" class="outline" (click)="cancelReason()">Cancel</button>
            <button type="submit" class="danger-button" [disabled]="isWorking()">{{ label(decision.action) }}</button>
          </div>
        </form>
      }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="visibleCompanies().length === 0"
        emptyTitle="No companies here"
        emptyMessage="Nothing in this tab right now."
        (retry)="load()"
      >
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Company</th><th>Owner</th><th>City</th><th>Status</th><th>Created</th><th>Actions</th></tr>
            </thead>
            <tbody>
              @for (company of visibleCompanies(); track company.id) {
                <tr>
                  <td>{{ company.name }}</td>
                  <td>{{ ownerName(company) }}</td>
                  <td>{{ company.location.city }}</td>
                  <td><app-status-badge [status]="company.status" /></td>
                  <td>{{ company.createdAt | date: 'mediumDate' }}</td>
                  <td class="buttons">
                    <button type="button" class="outline" (click)="selectedCompany.set(company)">Details</button>
                    @for (action of actionsFor(company); track action) {
                      <button type="button" [class.danger]="needsReason(action)" [class.outline]="!needsReason(action)" (click)="startDecision(company, action)">{{ label(action) }}</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </app-data-state>

      @if (selectedCompany(); as details) {
        <aside class="panel" aria-label="Company details">
          <h2>{{ details.name }}</h2>
          <p>{{ details.description }}</p>
          <dl>
            <dt>Type</dt><dd>{{ details.businessType }}</dd>
            <dt>Address</dt><dd>{{ details.location.address }}, {{ details.location.city }}</dd>
            <dt>Phone</dt><dd>{{ details.contact.phone }}</dd>
            <dt>E-mail</dt><dd>{{ details.contact.email }}</dd>
            <dt>Website</dt><dd>{{ details.contact.website || '—' }}</dd>
          </dl>
          <button type="button" class="outline" (click)="selectedCompany.set(null)">Close</button>
        </aside>
      }

      <app-confirm-dialog
        [open]="confirmDecision() !== null"
        [title]="confirmTitle()"
        message="The owner will be told by e-mail and in the app."
        [confirmLabel]="confirmDecision() ? label(confirmDecision()!.action) : 'Confirm'"
        (confirmed)="confirmWithoutReason()"
        (cancelled)="confirmDecision.set(null)"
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
    .warning { color: var(--c-warning); font-weight: 600; }
    /* Status tabs as a pill switch, like the filter tabs of the design system */
    .tabs { display: inline-flex; flex-wrap: wrap; gap: var(--space-1); padding: var(--space-1); margin-block-end: var(--space-4); border: 1px solid var(--c-border); border-radius: 999px; background: var(--c-surface); }
    .tabs button { border: none; background: transparent; color: var(--c-muted); }
    .tabs button:hover:not(:disabled) { color: var(--c-text); background: var(--c-accent-soft); box-shadow: none; transform: none; }
    .tabs .selected, .tabs .selected:hover:not(:disabled) { background: var(--c-accent); color: var(--c-on-accent); }
  `,
})
export class ManageCompaniesPage {
  private readonly auth = inject(AuthService);
  private readonly companiesRepository = inject(CompaniesRepository);
  private readonly usersRepository = inject(UsersRepository);
  private readonly notifications = inject(NotificationService);
  private readonly emailService = inject(EmailService);

  readonly tabs = COMPANY_TABS;
  readonly companies = signal<Company[]>([]);
  readonly owners = signal<User[]>([]);
  readonly selectedTab = signal<CompanyStatus>('all');
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isWorking = signal(false);
  readonly selectedCompany = signal<Company | null>(null);
  readonly reasonDecision = signal<PendingDecision | null>(null);
  readonly confirmDecision = signal<PendingDecision | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly actionWarning = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);

  readonly reasonControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(MIN_REASON_LENGTH), Validators.pattern(/\S/), Validators.maxLength(MAX_REASON_LENGTH)],
  });

  readonly visibleCompanies = computed(() => companiesInTab(this.companies(), this.selectedTab()));
  readonly confirmTitle = computed(() => {
    const decision = this.confirmDecision();
    return decision ? `${actionLabel(decision.action)} ${decision.company.name}?` : '';
  });

  constructor() {
    void this.load();
  }

  needsReason = needsReason;

  label(action: CompanyAction): string {
    return actionLabel(action);
  }

  actionsFor(company: Company): CompanyAction[] {
    return availableActions(company);
  }

  countIn(status: CompanyStatus): number {
    return companiesInTab(this.companies(), status).length;
  }

  ownerName(company: Company): string {
    return this.owners().find((owner) => owner.id === company.ownerUserId || owner.uid === company.ownerUserId)?.displayName ?? '—';
  }

  chooseTab(status: CompanyStatus): void {
    this.selectedTab.set(status);
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const [companies, owners] = await Promise.all([firstValueFrom(this.companiesRepository.list()), firstValueFrom(this.usersRepository.list())]);
      this.companies.set(companies ?? []);
      this.owners.set(owners ?? []);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  startDecision(company: Company, action: CompanyAction): void {
    if (this.isWorking()) return;
    this.actionError.set(null);
    if (needsReason(action)) {
      this.reasonControl.reset('');
      this.reasonDecision.set({ company, action });
      return;
    }
    this.confirmDecision.set({ company, action });
  }

  cancelReason(): void {
    this.reasonDecision.set(null);
  }

  async confirmWithReason(): Promise<void> {
    const decision = this.reasonDecision();
    if (!decision) return;
    this.reasonControl.setValue(this.reasonControl.value.trim());
    if (this.reasonControl.invalid) {
      this.reasonControl.markAsTouched();
      return;
    }
    await this.decide(decision, this.reasonControl.value);
    if (!this.actionError()) this.reasonDecision.set(null);
  }

  async confirmWithoutReason(): Promise<void> {
    const decision = this.confirmDecision();
    this.confirmDecision.set(null);
    if (!decision) return;
    await this.decide(decision, '');
  }

  /** Order matters: the owner user first, then the company, then the messages. */
  private async decide(decision: PendingDecision, reason: string): Promise<void> {
    const { company, action } = decision;
    this.isWorking.set(true);
    this.actionMessage.set(null);
    this.actionWarning.set(null);
    this.actionError.set(null);
    try {
      const owners = this.owners().filter(user => user.id === company.ownerUserId || user.uid === company.ownerUserId);
      const owner = owners.length === 1 ? owners[0] : await firstValueFrom(this.usersRepository.get(company.ownerUserId).pipe(timeout({ first: 15000 })));
      const statuses = statusesAfter(action);
      await firstValueFrom(this.usersRepository.update(owner.id, { status: statuses.user }).pipe(timeout({ first: 15000 })));
      const companyChanges = statuses.company === 'approved' ? { status: statuses.company, approvedAt: new Date().toISOString() } : { status: statuses.company };
      try { await firstValueFrom(this.companiesRepository.update(company.id, companyChanges).pipe(timeout({ first: 15000 }))); }
      catch (error) {
        try { await firstValueFrom(this.usersRepository.update(owner.id, { status: owner.status }).pipe(timeout({ first: 15000 }))); }
        catch { this.actionWarning.set('The owner status may have changed. Reload and review both account and company status before retrying.'); }
        throw error;
      }
      this.companies.update((list) => list.map((item) => (item.id === company.id ? { ...item, ...companyChanges } : item)));
      this.owners.update((list) => list.map((item) => (item.id === owner.id ? { ...item, status: statuses.user } : item)));
      if (this.selectedCompany()?.id === company.id) this.selectedCompany.set({ ...company, ...companyChanges });
      try { await this.tellOwner(owner, company, action, reason); }
      catch { this.actionWarning.set('The decision was saved, but the owner notification could not be delivered.'); }
      this.actionMessage.set(`${company.name}: ${actionLabel(action).toLowerCase()} done.`);
    } catch {
      this.actionError.set(ACTION_ERROR);
    } finally {
      this.isWorking.set(false);
    }
  }

  /** The decision is already saved here; a failed message is a warning, not a reason to undo it. */
  private async tellOwner(owner: User, company: Company, action: CompanyAction, reason: string): Promise<void> {
    // notify() never throws, and an admin is not told about their own action.
    if (owner.id !== this.auth.profile()?.id) {
      const message = decisionMessage(company, action, reason);
      await this.notifications.notify(owner.id, 'system', message.title, message.body, message.link);
    }
    let emailResult;
    try { emailResult = await this.emailService.send(buildDecisionEmail(owner, action, reason)); }
    catch { this.actionWarning.set('The decision was saved, but the email could not be sent.'); return; }
    if (!emailResult.ok) {
      this.actionWarning.set(`The decision was saved, but the e-mail was not sent: ${emailResult.error ?? 'unknown error'}`);
    }
  }
}
