// Page #13   |   Owner: Wadea   |   URL: /rentals/confirmation/:id
// Success page after a rental request: number, period, cost, status and what happens next.
import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Rental } from '@data/models/rental.model';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { DataStateComponent, PageHeaderComponent, StatusBadgeComponent, StepperComponent } from '@shared/ui';
import { RentalDepositComponent } from '../../components/rental-deposit.component';
import { RENTAL_STEPS } from '../../rental-steps';

const LOAD_ERROR = 'We could not load your rental. Please try again.';

@Component({
  selector: 'app-rental-confirmation-page',
  imports: [DecimalPipe, RouterLink, DataStateComponent, PageHeaderComponent, RentalDepositComponent, StatusBadgeComponent, StepperComponent],
  template: `
    <section class="page">
      <app-page-header title="Rental request sent" subtitle="Thank you! The seller will answer your request soon." />
      <app-stepper [steps]="steps" [current]="4" />

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="!rental()"
        emptyTitle="Rental not found"
        emptyMessage="We could not find this rental in your account."
        (retry)="load()"
      >
        @if (rental(); as item) {
          <dl class="details">
            <dt>Rental number</dt>
            <dd>{{ item.rentalNo }}</dd>
            <dt>Status</dt>
            <dd><app-status-badge [status]="item.status" /></dd>
            <dt>Product</dt>
            <dd>{{ item.quantity }} × {{ item.product.name }}</dd>
            @if (companyName()) {
              <dt>Seller</dt>
              <dd>{{ companyName() }}</dd>
            }
            <dt>Period</dt>
            <dd>{{ item.startDate }} to {{ item.endDate }} ({{ item.days }} day(s))</dd>
            <dt>Rent</dt>
            <dd>{{ item.rentCost | number: '1.2-3' }} {{ item.currency }}</dd>
            <dt>Delivery fee</dt>
            <dd>{{ item.deliveryFee | number: '1.2-3' }} {{ item.currency }}</dd>
            <dt>Deposit</dt>
            <dd>{{ item.depositAmount | number: '1.2-3' }} {{ item.currency }}</dd>
            <dt class="total">Total</dt>
            <dd class="total">{{ item.totalDue | number: '1.2-3' }} {{ item.currency }}</dd>
          </dl>

          <app-rental-deposit [rental]="item" (rentalChange)="rental.set($event)" />

          <h2>What happens next</h2>
          <ol>
            <li>The seller checks your request and approves or rejects it.</li>
            <li>After approval the equipment is delivered to {{ item.delivery.address.line1 }}, {{ item.delivery.address.city }}.</li>
            <li>Return it on {{ item.return.dueDate }}. The deposit is paid back after the return.</li>
          </ol>

          <nav class="buttons">
            <a class="primary" routerLink="/rentals">My rentals</a>
            <a routerLink="/products">Continue shopping</a>
          </nav>
        }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 40rem; margin: var(--space-4) auto; padding-inline: var(--gutter); }
    .details { display: grid; grid-template-columns: auto 1fr; gap: var(--space-2) var(--space-4); padding: var(--space-4); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    dt { color: var(--c-muted); }
    dd { margin: 0; }
    .total { color: var(--c-accent); font-weight: 700; }
    .buttons { display: flex; gap: var(--space-3); flex-wrap: wrap; margin-block-start: var(--space-4); }
  `,
})
export class RentalConfirmationPage {
  protected readonly steps = RENTAL_STEPS;
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly rentals = inject(RentalsRepository);
  private readonly companies = inject(CompaniesRepository);

  readonly rental = signal<Rental | null>(null);
  readonly companyName = signal('');
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const rentalId = this.route.snapshot.paramMap.get('id') ?? '';
      const foundRental = await firstValueFrom(this.rentals.get(rentalId));
      // Only the owner may see a rental; for anybody else it looks like it does not exist.
      const isOwner = !!foundRental && foundRental.userId === this.auth.profile()?.id;
      this.rental.set(isOwner ? foundRental : null);
      if (isOwner) await this.loadCompanyName(foundRental.companyId);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  /** The seller name is nice to have; the page works without it. */
  private async loadCompanyName(companyId: string): Promise<void> {
    try {
      const company = await firstValueFrom(this.companies.get(companyId));
      this.companyName.set(company?.name ?? '');
    } catch {
      this.companyName.set('');
    }
  }
}
