// Module #24   |   Owner: Alaa   |   URL: /modules/digital-contracts/:id
// One contract: terms, two signatures, condition reports and the deposit decision. Payments are MOCK.
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Contract } from '@data/models/contract.model';
import type { Rental } from '@data/models/rental.model';
import { ContractsRepository } from '@data/repositories/contracts.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { SignatureCanvasComponent } from './components/signature-canvas.component';
import { ContractNotifier } from './contract-notifier.service';
import {
  CHECKLIST_ITEMS,
  MIN_NOTES_LENGTH,
  PHASE_LABELS,
  buildDepositRefund,
  buildReportNotes,
  canDecideDeposit,
  canRecordCondition,
  canSign,
  depositStatusAfter,
  isSignatureDataUrl,
  notesWithDepositReason,
  parsePhotoLinks,
  reasonProblem,
  sideOf,
  statusAfterDeposit,
  statusAfterSigning,
  type Phase,
  type Side,
} from './digital-contracts.logic';

const LOAD_ERROR = 'We could not load the contract. Please try again.';
const ACTION_ERROR = 'We could not save the change. Please try again.';
const PHASES: Phase[] = ['before-delivery', 'after-return'];

@Component({
  selector: 'app-contract-details-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
    DataStateComponent,
    FormFieldComponent,
    PageHeaderComponent,
    SignatureCanvasComponent,
    StatusBadgeComponent,
  ],
  template: `
    <section class="page">
      <app-page-header title="Rental contract" subtitle="Terms, signatures, condition reports and deposit.">
        <a routerLink="/modules/digital-contracts">All contracts</a>
      </app-page-header>

      @if (notice()) { <p class="ok" role="status">{{ notice() }}</p> }
      @if (noticeError()) { <p class="problem" role="alert">{{ noticeError() }}</p> }

      <app-data-state [loading]="isLoading()" [error]="loadError()" (retry)="load()">
        @if (contract(); as current) {
          <div class="panel">
            <h2>Terms <app-status-badge [status]="current.status" /></h2>
            <p><strong>Cancellation:</strong> {{ current.terms.cancellationPolicy }}</p>
            <p><strong>Payment:</strong> {{ current.terms.paymentTerms }}</p>
            <p><strong>Late fee per day:</strong> {{ current.terms.lateFeePerDay }}</p>
            @if (current.terms.notes) { <p class="notes">{{ current.terms.notes }}</p> }
          </div>

          <div class="panel">
            <h2>Signatures</h2>
            @for (side of sides; track side) {
              <div class="signature-row">
                <strong>{{ side === 'customer' ? 'Customer' : 'Company' }}:</strong>
                @if (signatureOf(side); as signature) {
                  <span>signed {{ signature.signedAt | date: 'medium' }}</span>
                  <img [src]="signature.signatureDataUrl" alt="Signature" class="signature-image" />
                } @else {
                  <span class="muted">waiting for the signature</span>
                }
              </div>
            }
            @if (userCanSign()) {
              <h3>Sign here</h3>
              <app-signature-canvas (signed)="sign($event)" />
            }
          </div>

          <div class="panel">
            <h2>Condition reports</h2>
            @for (report of current.conditionReports; track report.phase) {
              <article>
                <h3>{{ phaseLabel(report.phase) }}</h3>
                <p class="notes">{{ report.notes }}</p>
                @for (photo of report.photos ?? []; track photo) { <p><a [href]="photo" target="_blank" rel="noopener">Photo</a></p> }
                <p class="muted">Checked {{ report.checkedAt | date: 'medium' }}</p>
              </article>
            } @empty {
              <p class="muted">No report yet.</p>
            }
            <div class="buttons">
              @for (phase of phases; track phase) {
                @if (canRecord(phase)) { <button type="button" (click)="startReport(phase)">Record {{ phaseLabel(phase).toLowerCase() }}</button> }
              }
            </div>

            @if (reportPhase(); as phase) {
              <form class="subform" (submit)="$event.preventDefault(); saveReport()" novalidate>
                <h3>{{ phaseLabel(phase) }}</h3>
                @for (item of checklist; track item) {
                  <label class="check"><input type="checkbox" [checked]="checkedItems().includes(item)" (change)="toggleItem(item)" /> {{ item }}</label>
                }
                <app-form-field label="Notes" [control]="notesControl" [required]="true">
                  <textarea rows="3" [formControl]="notesControl"></textarea>
                </app-form-field>
                <app-form-field label="Photo links (one per line)" [control]="photosControl" hint="Optional. Links must start with https://">
                  <textarea rows="3" [formControl]="photosControl"></textarea>
                </app-form-field>
                @if (photosError()) { <p class="problem" role="alert">{{ photosError() }}</p> }
                <div class="buttons">
                  <button type="button" (click)="reportPhase.set(null)">Cancel</button>
                  <button type="submit" class="primary" [disabled]="isWorking()">Save report</button>
                </div>
              </form>
            }
          </div>

          <div class="panel">
            <h2>Deposit</h2>
            <p>{{ current.deposit.amount }} — <app-status-badge [status]="current.deposit.status" /></p>
            @if (userCanDecideDeposit()) {
              <div class="buttons">
                <button type="button" (click)="askRelease.set(true)">Release deposit</button>
                <button type="button" class="danger" (click)="startKeep()">Keep deposit</button>
              </div>
            } @else if (current.deposit.status === 'held') {
              <p class="muted">The company decides about the deposit after the "after return" report.</p>
            }
            @if (isKeeping()) {
              <form class="subform" (submit)="$event.preventDefault(); confirmKeep()" novalidate>
                <app-form-field label="Reason for keeping the deposit" [control]="reasonControl" [required]="true">
                  <textarea rows="3" [formControl]="reasonControl"></textarea>
                </app-form-field>
                @if (reasonError()) { <p class="problem" role="alert">{{ reasonError() }}</p> }
                <div class="buttons">
                  <button type="button" (click)="isKeeping.set(false)">Cancel</button>
                  <button type="submit" class="danger-button" [disabled]="isWorking()">Keep deposit</button>
                </div>
              </form>
            }
          </div>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="askRelease()"
        title="Release the deposit?"
        message="The deposit goes back to the customer (a mock refund payment is created)."
        confirmLabel="Release"
        (confirmed)="confirmRelease()"
        (cancelled)="askRelease.set(false)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 54rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .panel { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-4); margin-block-end: var(--space-4); }
    .panel h2 { margin: 0 0 var(--space-2); font-size: var(--fs-xl); }
    button { border-radius: var(--radius-pill); font-weight: 600; padding: 0.45rem 1.1rem; }
    .subform { margin-block-start: var(--space-3); padding-block-start: var(--space-3); border-block-start: 1px solid var(--c-border); }
    .signature-row { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; margin-block-end: var(--space-2); }
    .signature-image { block-size: 3rem; background: #fff; border: 1px solid var(--c-border); border-radius: var(--radius-sm); }
    .notes { white-space: pre-wrap; }
    .check { display: flex; gap: var(--space-2); }
    .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .muted { color: var(--c-muted); font-size: var(--fs-md); }
    .ok { color: var(--c-success); }
    .problem { color: var(--c-danger); }
    .danger { background: transparent; color: var(--c-danger); border: 1.5px solid var(--c-danger); }
    .danger-button { background: var(--c-danger); color: var(--c-on-accent); border-color: transparent; }
    .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
  `,
})
export class ContractDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly contractsRepository = inject(ContractsRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly paymentsRepository = inject(PaymentsRepository);
  private readonly notifier = inject(ContractNotifier);

  readonly sides: Side[] = ['customer', 'company'];
  readonly phases = PHASES;
  readonly checklist = CHECKLIST_ITEMS;

  readonly contract = signal<Contract | null>(null);
  readonly rental = signal<Rental | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isWorking = signal(false);
  readonly notice = signal<string | null>(null);
  readonly noticeError = signal<string | null>(null);
  readonly reportPhase = signal<Phase | null>(null);
  readonly checkedItems = signal<string[]>([]);
  readonly photosError = signal<string | null>(null);
  readonly askRelease = signal(false);
  readonly isKeeping = signal(false);
  readonly reasonError = signal<string | null>(null);

  readonly notesControl = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(MIN_NOTES_LENGTH)] });
  readonly photosControl = new FormControl('', { nonNullable: true });
  readonly reasonControl = new FormControl('', { nonNullable: true });

  readonly userCanSign = computed(() => this.check((contract, user) => canSign(contract, user)));
  readonly userCanDecideDeposit = computed(() => this.check((contract, user) => canDecideDeposit(contract, user)));

  constructor() {
    void this.load();
  }

  phaseLabel(phase: Phase): string {
    return PHASE_LABELS[phase];
  }

  canRecord(phase: Phase): boolean {
    return this.check((contract, user) => canRecordCondition(contract, user, phase));
  }

  /** The stored signature of one side (or null while it is missing). */
  signatureOf(side: Side): Contract['signatures'][number] | null {
    const contract = this.contract();
    if (!contract) return null;
    const matches = contract.signatures.filter((signature) => (side === 'customer') === (signature.userId === contract.customerId));
    return matches[0] ?? null;
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const user = this.auth.profile();
      const contract = await firstValueFrom(this.contractsRepository.get(this.route.snapshot.paramMap.get('id') ?? ''));
      if (!user || (sideOf(contract, user) === null && user.role !== 'admin')) {
        this.loadError.set('You are not part of this contract.');
        return;
      }
      this.contract.set(contract);
      this.rental.set(contract.rentalId ? await this.loadRental(contract.rentalId) : null);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  // ---------------------------------------------------------------- signing

  async sign(dataUrl: string): Promise<void> {
    const contract = this.contract();
    const user = this.auth.profile();
    if (!contract || !user || !canSign(contract, user)) return;
    if (!isSignatureDataUrl(dataUrl)) {
      this.noticeError.set('The signature is not valid. Please draw it again.');
      return;
    }

    const signatures = [...contract.signatures, { userId: user.id, signedAt: new Date().toISOString(), signatureDataUrl: dataUrl }];
    const status = statusAfterSigning({ ...contract, signatures });
    await this.save({ signatures, status }, status === 'active' ? 'Both sides signed: the contract is active.' : 'Your signature was saved.');
    const saved = this.contract();
    if (saved && this.noticeError() === null) await this.notifier.contractSigned(saved, sideOf(contract, user), user.id);
  }

  // ---------------------------------------------------------------- condition reports

  startReport(phase: Phase): void {
    this.notesControl.reset('');
    this.photosControl.reset('');
    this.checkedItems.set([]);
    this.photosError.set(null);
    this.reportPhase.set(phase);
  }

  toggleItem(item: string): void {
    this.checkedItems.update((items) => (items.includes(item) ? items.filter((name) => name !== item) : [...items, item]));
  }

  async saveReport(): Promise<void> {
    const contract = this.contract();
    const user = this.auth.profile();
    const phase = this.reportPhase();
    if (!contract || !user || !phase || !canRecordCondition(contract, user, phase)) return;
    if (this.notesControl.invalid) {
      this.notesControl.markAsTouched();
      return;
    }
    const photos = parsePhotoLinks(this.photosControl.value);
    this.photosError.set(photos.error);
    if (photos.error) return;

    const report = {
      phase,
      notes: buildReportNotes(this.checkedItems(), this.notesControl.value),
      photos: photos.links,
      checkedByUserId: user.id,
      checkedAt: new Date().toISOString(),
    };
    await this.save({ conditionReports: [...contract.conditionReports, report] }, `${PHASE_LABELS[phase]} report saved.`);
    this.reportPhase.set(null);
  }

  // ---------------------------------------------------------------- deposit

  async confirmRelease(): Promise<void> {
    const contract = this.contract();
    const user = this.auth.profile();
    this.askRelease.set(false);
    if (!contract || !user || !canDecideDeposit(contract, user)) return;

    this.isWorking.set(true);
    this.notice.set(null);
    this.noticeError.set(null);
    try {
      // The refund payment is created first: if it fails, the deposit still says "held".
      await firstValueFrom(this.paymentsRepository.create(buildDepositRefund(contract, this.rental(), new Date().toISOString())));
      await this.saveChanges(contract, {
        deposit: { ...contract.deposit, status: depositStatusAfter('release') },
        terms: { ...contract.terms, notes: notesWithDepositReason(contract, 'release', '') },
        status: statusAfterDeposit(contract),
      });
      this.notice.set('The deposit was released and a refund payment was created.');
      await this.notifier.depositDecided(this.contract() ?? contract, 'release', '', user.id);
    } catch {
      this.noticeError.set(ACTION_ERROR);
    } finally {
      this.isWorking.set(false);
    }
  }

  startKeep(): void {
    this.reasonControl.reset('');
    this.reasonError.set(null);
    this.isKeeping.set(true);
  }

  async confirmKeep(): Promise<void> {
    const contract = this.contract();
    const user = this.auth.profile();
    if (!contract || !user || !canDecideDeposit(contract, user)) return;
    const problem = reasonProblem(this.reasonControl.value);
    this.reasonError.set(problem);
    if (problem) return;

    await this.save(
      {
        deposit: { ...contract.deposit, status: depositStatusAfter('keep') },
        terms: { ...contract.terms, notes: notesWithDepositReason(contract, 'keep', this.reasonControl.value) },
        status: statusAfterDeposit(contract),
      },
      'The deposit was kept. The reason is written in the contract notes.',
    );
    const saved = this.contract();
    if (saved && this.noticeError() === null) await this.notifier.depositDecided(saved, 'keep', this.reasonControl.value, user.id);
    this.isKeeping.set(false);
  }

  // ---------------------------------------------------------------- helpers

  private check(rule: (contract: Contract, user: NonNullable<ReturnType<AuthService['profile']>>) => boolean): boolean {
    const contract = this.contract();
    const user = this.auth.profile();
    return contract !== null && user !== null && rule(contract, user);
  }

  private async loadRental(rentalId: string): Promise<Rental | null> {
    try {
      return await firstValueFrom(this.rentalsRepository.get(rentalId));
    } catch {
      return null; // the contract still works: the refund then uses the default currency
    }
  }

  private async save(changes: Partial<Contract>, message: string): Promise<void> {
    const contract = this.contract();
    if (!contract) return;
    this.isWorking.set(true);
    this.notice.set(null);
    this.noticeError.set(null);
    try {
      await this.saveChanges(contract, changes);
      this.notice.set(message);
    } catch {
      this.noticeError.set(ACTION_ERROR);
    } finally {
      this.isWorking.set(false);
    }
  }

  private async saveChanges(contract: Contract, changes: Partial<Contract>): Promise<void> {
    await firstValueFrom(this.contractsRepository.update(contract.id, changes));
    this.contract.set({ ...contract, ...changes });
  }
}
