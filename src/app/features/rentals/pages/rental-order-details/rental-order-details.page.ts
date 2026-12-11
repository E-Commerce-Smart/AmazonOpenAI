// Page #15   |   Owner: Wadea   |   URL: /rentals/:id
// Everything about one rental: seller, equipment, period, costs, payment, delivery, return, contract and timeline.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Contract } from '@data/models/contract.model';
import type { Payment } from '@data/models/payment.model';
import type { Rental } from '@data/models/rental.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { ContractsRepository } from '@data/repositories/contracts.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { RentalDepositComponent } from '../../components/rental-deposit.component';
import { canCancel, cancelChanges } from '../../services/my-rentals.logic';

const LOAD_ERROR = 'We could not load this rental. Please try again.';
const EXTRA_INFO_ERROR = 'Some details (seller, payment or contract) could not be loaded.';
const CANCEL_ERROR = 'We could not cancel the rental. Please try again.';

@Component({
  selector: 'app-rental-order-details-page',
  imports: [DecimalPipe, RouterLink, ConfirmDialogComponent, DataStateComponent, PageHeaderComponent, RentalDepositComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Rental details" />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="!rental()"
        emptyTitle="Rental not found"
        emptyMessage="We could not find this rental in your account."
        (retry)="load()"
      >
        @if (rental(); as item) {
          <h2>{{ item.product.name }} × {{ item.quantity }} <app-status-badge [status]="item.status" /></h2>
          <p class="small">{{ item.rentalNo }}@if (companyName()) { · Seller: {{ companyName() }} }</p>
          @if (extraInfoError()) { <p class="problem" role="alert">{{ extraInfoError() }}</p> }
          @if (actionError()) { <p class="problem" role="alert">{{ actionError() }}</p> }

          <h3>Period and cost</h3>
          <dl>
            <dt>Pick-up</dt><dd>{{ item.startDate }}</dd>
            <dt>Return</dt><dd>{{ item.endDate }} ({{ item.days }} day(s))</dd>
            <dt>Rent</dt><dd>{{ item.unitPriceDaily | number: '1.2-3' }} × {{ item.quantity }} × {{ item.days }} = {{ item.rentCost | number: '1.2-3' }} {{ item.currency }}</dd>
            <dt>Delivery fee</dt><dd>{{ item.deliveryFee | number: '1.2-3' }} {{ item.currency }}</dd>
            <dt>Deposit</dt><dd>{{ item.depositAmount | number: '1.2-3' }} {{ item.currency }}</dd>
            <dt class="total">Total</dt><dd class="total">{{ item.totalDue | number: '1.2-3' }} {{ item.currency }}</dd>
          </dl>

          <h3>Payment</h3>
          @if (payment(); as paid) {
            <p>{{ paid.amount | number: '1.2-3' }} {{ paid.currency }} <app-status-badge [status]="paid.status" /> · reference {{ paid.reference }} (mock payment)</p>
          } @else {
            <p class="small">No payment is recorded for this rental.</p>
          }

          <h3>Delivery</h3>
          <p>
            {{ item.delivery.address.recipientName }}, {{ item.delivery.address.phone }}<br />
            {{ item.delivery.address.line1 }}, {{ item.delivery.address.city }}
          </p>
          @if (item.delivery.deliveredAt) { <p class="small">Delivered on {{ item.delivery.deliveredAt }}</p> }

          <h3>Return</h3>
          <p>Due on {{ item.return.dueDate }}.</p>
          @if (item.return.returnedAt) {
            <p>Returned on {{ item.return.returnedAt }}@if (item.return.earlyReturn) { (early) }.</p>
          }
          @if (item.return.refundAmount) { <p>Refund: {{ item.return.refundAmount | number: '1.2-3' }} {{ item.currency }}</p> }

          <h3>Contract</h3>
          @if (contract(); as agreement) {
            <p>
              <app-status-badge [status]="agreement.status" /> · deposit {{ agreement.deposit.status }}
              @if (agreement.status === 'awaiting-signature') {
                · <a [routerLink]="['/modules/digital-contracts']" [queryParams]="{ rentalId: item.id }">Sign the contract</a>
              }
            </p>
          } @else {
            <p class="small">No contract yet.</p>
          }

          <h3>Timeline</h3>
          <ol class="timeline">
            @for (step of timeline(); track $index) {
              <li><app-status-badge [status]="step.status" /> <span class="small">{{ step.at }}</span></li>
            }
          </ol>

          <app-rental-deposit [rental]="item" (rentalChange)="rental.set($event)" />

          <nav class="buttons">
            @if (canCancel(item)) { <button type="button" (click)="isAskingCancel.set(true)">Cancel request</button> }
            <a routerLink="/rentals">Back to my rentals</a>
          </nav>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="isAskingCancel()"
        title="Cancel this rental request?"
        message="The seller will not see it any more. You can send a new request later."
        confirmLabel="Cancel request"
        cancelLabel="Keep it"
        [danger]="true"
        (confirmed)="cancelRental()"
        (cancelled)="isAskingCancel.set(false)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 48rem; margin: var(--space-4) auto; padding-inline: var(--gutter); }
    h2 { font-family: var(--font-heading); font-weight: 400; display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; margin-block-end: var(--space-1); }
    h3 { margin-block: var(--space-4) var(--space-1); color: var(--c-eyebrow); font-size: 0.75rem; font-weight: 800; letter-spacing: 0.15em; text-transform: uppercase; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: var(--space-1) var(--space-4); margin: 0; }
    dt { color: var(--c-muted); }
    dd { margin: 0; }
    .total { font-weight: 700; }
    .small { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
    .timeline { list-style: none; padding: 0; display: grid; gap: var(--space-1); }
    .buttons { display: flex; gap: var(--space-3); align-items: center; margin-block-start: var(--space-4); }
  `,
})
export class RentalOrderDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly companiesRepository = inject(CompaniesRepository);
  private readonly paymentsRepository = inject(PaymentsRepository);
  private readonly contractsRepository = inject(ContractsRepository);

  // The template calls this plain function directly.
  readonly canCancel = canCancel;

  readonly rental = signal<Rental | null>(null);
  readonly companyName = signal('');
  readonly payment = signal<Payment | null>(null);
  readonly contract = signal<Contract | null>(null);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly extraInfoError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly isAskingCancel = signal(false);

  /** Every status change, oldest first. */
  readonly timeline = computed(() => this.rental()?.statusHistory ?? []);

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const rentalId = this.route.snapshot.paramMap.get('id') ?? '';
      const foundRental = await firstValueFrom(this.rentalsRepository.get(rentalId));
      // Only the owner may see a rental; for anybody else it looks like it does not exist.
      const isOwner = !!foundRental && foundRental.userId === this.auth.profile()?.id;
      this.rental.set(isOwner ? foundRental : null);
      if (isOwner) await this.loadExtraInfo(foundRental);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Seller, payment and contract are extra: if one of them fails, the rental itself is still shown. */
  private async loadExtraInfo(rental: Rental): Promise<void> {
    this.extraInfoError.set(null);
    try {
      const [company, payment, contracts] = await Promise.all([
        firstValueFrom(this.companiesRepository.get(rental.companyId)),
        rental.paymentId ? firstValueFrom(this.paymentsRepository.get(rental.paymentId)) : Promise.resolve(null),
        firstValueFrom(this.contractsRepository.list({ rentalId: rental.id })),
      ]);
      this.companyName.set(company?.name ?? '');
      this.payment.set(payment ?? null);
      this.contract.set((contracts ?? [])[0] ?? null);
    } catch {
      this.extraInfoError.set(EXTRA_INFO_ERROR);
    }
  }

  async cancelRental(): Promise<void> {
    this.isAskingCancel.set(false);
    const rental = this.rental();
    if (!rental) return;
    this.actionError.set(null);
    try {
      const changes = cancelChanges(rental, this.auth.profile()?.id ?? '', new Date().toISOString());
      const updated = await firstValueFrom(this.rentalsRepository.update(rental.id, changes));
      this.rental.set({ ...rental, ...updated });
    } catch {
      this.actionError.set(CANCEL_ERROR);
    }
  }
}
