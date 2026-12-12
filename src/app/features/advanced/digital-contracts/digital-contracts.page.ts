// Module #24   |   Owner: Alaa   |   URL: /modules/digital-contracts
// The list of the user's contracts with their status, and a way to start a contract for a rental that has none.
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { Contract } from '@data/models/contract.model';
import type { Rental } from '@data/models/rental.model';
import { ContractsRepository } from '@data/repositories/contracts.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { DataStateComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { ContractNotifier } from './contract-notifier.service';
import { buildContract, rentalsWithoutContract, sideOf, signedSides } from './digital-contracts.logic';

const LOAD_ERROR = 'We could not load your contracts. Please try again.';
const CREATE_ERROR = 'We could not create the contract. Please try again.';

@Component({
  selector: 'app-digital-contracts-page',
  imports: [RouterLink, DataStateComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Digital contracts" subtitle="Sign rental contracts, record the condition of the equipment and manage deposits." />

      @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="contracts().length === 0 && newRentals().length === 0"
        emptyTitle="No contracts yet"
        emptyMessage="A contract appears here when a rental needs one."
        (retry)="load()"
      >
        @if (newRentals().length > 0) {
          <div class="panel">
            <h2>Rentals without a contract</h2>
            <ul>
              @for (rental of newRentals(); track rental.id) {
                <li>
                  {{ rental.rentalNo }} — {{ rental.product.name }}
                  <button type="button" [disabled]="creatingId() === rental.id" (click)="createContract(rental)">Create contract</button>
                </li>
              }
            </ul>
          </div>
        }

        @if (contracts().length > 0) {
          <div class="panel">
            <h2>My contracts</h2>
            <ul>
              @for (contract of contracts(); track contract.id) {
                <li>
                  <a [routerLink]="['/modules/digital-contracts', contract.id]">Contract {{ contract.id.slice(-6) }}</a>
                  <app-status-badge [status]="contract.status" />
                  <span class="muted">{{ signedCount(contract) }}/2 signed · deposit {{ contract.deposit.amount }} ({{ contract.deposit.status }})</span>
                </li>
              }
            </ul>
          </div>
        }
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 54rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .panel { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-4); margin-block-end: var(--space-4); }
    .panel h2 { margin: 0 0 var(--space-2); font-size: var(--fs-xl); }
    button { border-radius: var(--radius-pill); font-weight: 600; padding: 0.45rem 1.1rem; }
    li { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; margin-block-end: var(--space-2); }
    /* each list row looks like a small card */
    li { padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-bg); }
    ul { list-style: none; padding: 0; }
    .muted { color: var(--c-muted); font-size: var(--fs-md); }
    .problem { color: var(--c-danger); }
  `,
})
export class DigitalContractsPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly contractsRepository = inject(ContractsRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly productsRepository = inject(ProductsRepository);
  private readonly notifier = inject(ContractNotifier);

  readonly contracts = signal<Contract[]>([]);
  readonly newRentals = signal<Rental[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly problem = signal<string | null>(null);
  readonly creatingId = signal<string | null>(null);

  constructor() {
    void this.load();
  }

  signedCount(contract: Contract): number {
    return signedSides(contract).length;
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const user = this.auth.profile();
      if (!user) {
        this.contracts.set([]);
        this.newRentals.set([]);
        return;
      }
      // A company user sees the contracts of the company; everybody else sees their own.
      const companyId = user.companyId;
      const contracts = companyId ? this.contractsRepository.list({ companyId }) : this.contractsRepository.list({ customerId: user.id });
      const rentals = companyId ? this.rentalsRepository.list({ companyId }) : this.rentalsRepository.list({ userId: user.id });
      this.contracts.set((await firstValueFrom(contracts)) ?? []);
      this.newRentals.set(rentalsWithoutContract((await firstValueFrom(rentals)) ?? []));
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  async createContract(rental: Rental): Promise<void> {
    this.problem.set(null);
    this.creatingId.set(rental.id);
    try {
      const product = await firstValueFrom(this.productsRepository.get(rental.productId)).catch(() => null);
      const created = await firstValueFrom(this.contractsRepository.create(buildContract(rental, product)));
      await firstValueFrom(this.rentalsRepository.update(rental.id, { contractId: created.id }));
      const user = this.auth.profile();
      if (user) await this.notifier.contractCreated(created, sideOf(created, user), user.id);
      await this.router.navigate(['/modules/digital-contracts', created.id]);
    } catch {
      this.problem.set(CREATE_ERROR);
    } finally {
      this.creatingId.set(null);
    }
  }
}
