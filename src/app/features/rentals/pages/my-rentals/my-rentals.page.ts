// Page #14   |   Owner: Wadea   |   URL: /rentals
// All rentals of the user: filter by active / upcoming / past, cancel a requested rental, return early.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import {
  rentalCancelledForSellerText,
  rentalReturnedEarlyForSellerText,
  type NotificationText,
} from '@core/notifications/notification-messages';
import type { EarlyReturnPolicy } from '@core/rental-engine';
import type { Rental } from '@data/models/rental.model';
import { ProductsRepository } from '@data/repositories/products.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import {
  ConfirmDialogComponent,
  DataStateComponent,
  PaginationComponent,
  StatusBadgeComponent,
  pageSlice,
  statusTone,
} from '@shared/ui';
import {
  RENTAL_FILTERS,
  canCancel,
  canReturnEarly,
  cancelChanges,
  earlyReturnChanges,
  earlyReturnPreview,
  filterRentals,
  type RentalFilter,
} from '../../services/my-rentals.logic';
import { todayAsText } from '../../services/rental-checkout.service';

const PAGE_SIZE = 10;
const LOAD_ERROR = 'We could not load your rentals. Please try again.';
const ACTION_ERROR = 'We could not save the change. Please try again.';
const DEFAULT_POLICY: EarlyReturnPolicy = 'no-refund';

interface EarlyReturnRequest {
  rental: Rental;
  policy: EarlyReturnPolicy;
  refund: number;
}

@Component({
  selector: 'app-my-rentals-page',
  imports: [DecimalPipe, RouterLink, ConfirmDialogComponent, DataStateComponent, PaginationComponent, StatusBadgeComponent],
  styleUrl: './my-rentals.page.scss',
  template: `
    <section class="page">
      <header class="head">
        <div>
          <p class="v-eyebrow">Equipment</p>
          <h1 class="v-title">My rentals</h1>
          <p class="v-subtitle">Your rental requests, dates and status.</p>
        </div>
        <p class="summary">
          <strong>{{ rentals().length }}</strong>
          <span>{{ rentals().length === 1 ? 'rental' : 'rentals' }} in total</span>
        </p>
      </header>

      <nav class="filters" aria-label="Filter rentals">
        @for (option of filters; track option) {
          <button type="button" class="v-chip" [class.is-active]="filter() === option" [attr.aria-pressed]="filter() === option" (click)="chooseFilter(option)">
            {{ option }}
            <span class="count">{{ countFor(option) }}</span>
          </button>
        }
      </nav>

      @if (actionMessage()) { <p class="notice ok" role="status">{{ actionMessage() }}</p> }
      @if (actionError()) { <p class="notice problem" role="alert">{{ actionError() }}</p> }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="visibleRentals().length === 0"
        emptyTitle="No rentals here"
        emptyMessage="Rentals that match this filter will appear here."
        (retry)="load()"
      >
        <ul class="list">
          @for (rental of pageRentals(); track rental.id) {
            <li>
              <article class="rental" [class]="toneOf(rental.status)">
                <div class="picture" aria-hidden="true">
                  @if (rental.product.imageUrl) {
                    <img [src]="rental.product.imageUrl" alt="" loading="lazy" />
                  } @else {
                    <span class="placeholder">{{ (rental.product.name || '?').charAt(0) }}</span>
                  }
                </div>

                <div class="info">
                  <h2>
                    <a class="name" [routerLink]="['/rentals', rental.id]">{{ rental.product.name }}</a>
                    <span class="quantity">× {{ rental.quantity }}</span>
                  </h2>
                  <p class="number">{{ rental.rentalNo }}</p>
                  <p class="dates">
                    <span><small>Pick-up</small> {{ rental.startDate }}</span>
                    <span class="arrow" aria-hidden="true">→</span>
                    <span><small>Return</small> {{ rental.endDate }}</span>
                    <span class="days">{{ rental.days }} {{ rental.days === 1 ? 'day' : 'days' }}</span>
                  </p>
                </div>

                <p class="total">
                  <span class="label">Total</span>
                  <strong>{{ rental.totalDue | number: '1.2-3' }} <small>{{ rental.currency }}</small></strong>
                </p>

                <div class="side">
                  <app-status-badge [status]="rental.status" />
                  @if (canCancel(rental)) {
                    <button type="button" class="action danger-outline" (click)="askCancel(rental)">Cancel request</button>
                  }
                  @if (canReturnEarly(rental, today)) {
                    <button type="button" class="action" (click)="askEarlyReturn(rental)">Return early</button>
                  }
                </div>
              </article>
            </li>
          }
        </ul>
        <app-pagination [total]="visibleRentals().length" [pageSize]="pageSize" [(page)]="page" />
      </app-data-state>

      <app-confirm-dialog
        [open]="!!cancelTarget()"
        title="Cancel this rental request?"
        message="The seller will not see it any more. You can send a new request later."
        confirmLabel="Cancel request"
        cancelLabel="Keep it"
        [danger]="true"
        (confirmed)="cancelRental()"
        (cancelled)="cancelTarget.set(null)"
      />
      <app-confirm-dialog
        [open]="!!returnRequest()"
        title="Return the equipment early?"
        [message]="returnMessage()"
        confirmLabel="Return early"
        (confirmed)="returnEarly()"
        (cancelled)="returnRequest.set(null)"
      />
    </section>
  `,
})
export class MyRentalsPage {
  private readonly auth = inject(AuthService);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly notifications = inject(NotificationService);
  private readonly productsRepository = inject(ProductsRepository);

  readonly filters = RENTAL_FILTERS;
  readonly pageSize = PAGE_SIZE;
  readonly today = todayAsText();
  // The template calls these plain functions directly.
  readonly canCancel = canCancel;
  readonly canReturnEarly = canReturnEarly;
  readonly toneOf = statusTone;

  readonly rentals = signal<Rental[]>([]);
  readonly filter = signal<RentalFilter>('all');
  readonly page = signal(1);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly actionMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly cancelTarget = signal<Rental | null>(null);
  readonly returnRequest = signal<EarlyReturnRequest | null>(null);

  readonly visibleRentals = computed(() => filterRentals(this.rentals(), this.filter(), this.today));
  readonly pageRentals = computed(() => pageSlice(this.visibleRentals(), this.page(), PAGE_SIZE));
  readonly returnMessage = computed(() => {
    const request = this.returnRequest();
    if (!request) return '';
    const refund = `${request.refund.toFixed(3)} ${request.rental.currency}`;
    return `If you return it today, you get back ${refund} of the rent (policy: ${request.policy}).`;
  });

  /** How many rentals each tab would show (the number next to its name). */
  countFor(option: RentalFilter): number {
    return filterRentals(this.rentals(), option, this.today).length;
  }

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id ?? '';
      this.rentals.set((await firstValueFrom(this.rentalsRepository.list({ userId }))) ?? []);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  chooseFilter(option: RentalFilter): void {
    this.filter.set(option);
    this.page.set(1);
  }

  askCancel(rental: Rental): void {
    this.clearMessages();
    this.cancelTarget.set(rental);
  }

  async cancelRental(): Promise<void> {
    const rental = this.cancelTarget();
    this.cancelTarget.set(null);
    if (!rental) return;
    const isSaved = await this.saveChanges(rental, () => cancelChanges(rental, this.auth.profile()?.id ?? '', new Date().toISOString()), 'The rental request was cancelled.');
    if (isSaved) await this.tellTheCompany(rental, rentalCancelledForSellerText(rental));
  }

  /** Shows the refund first. The policy is a rule of the product, so we read it from the product. */
  async askEarlyReturn(rental: Rental): Promise<void> {
    this.clearMessages();
    try {
      const product = await firstValueFrom(this.productsRepository.get(rental.productId));
      const policy = product?.rentalTerms?.earlyReturnPolicy ?? DEFAULT_POLICY;
      this.returnRequest.set({ rental, policy, refund: earlyReturnPreview(rental, policy, this.today) });
    } catch {
      this.actionError.set(ACTION_ERROR);
    }
  }

  async returnEarly(): Promise<void> {
    const request = this.returnRequest();
    this.returnRequest.set(null);
    if (!request) return;
    const { rental, policy } = request;
    const userId = this.auth.profile()?.id ?? '';
    const isSaved = await this.saveChanges(
      rental,
      () => earlyReturnChanges(rental, { policy, today: this.today, userId, nowIso: new Date().toISOString() }),
      'Thank you! The equipment was marked as returned.',
    );
    if (isSaved) await this.tellTheCompany(rental, rentalReturnedEarlyForSellerText(rental));
  }

  /** The customer did this action, so the owner of the company is the one to hear about it. */
  private async tellTheCompany(rental: Rental, message: NotificationText): Promise<void> {
    await this.notifications.notifyCompanyOwner(rental.companyId, 'rental', message.title, message.body, '/seller/rentals');
  }

  /** Saves the changes and puts the updated rental back into the list. */
  private async saveChanges(rental: Rental, makeChanges: () => Partial<Rental>, successMessage: string): Promise<boolean> {
    try {
      const updated = await firstValueFrom(this.rentalsRepository.update(rental.id, makeChanges()));
      this.rentals.update((all) => all.map((item) => (item.id === rental.id ? { ...item, ...updated } : item)));
      this.actionMessage.set(successMessage);
      return true;
    } catch {
      this.actionError.set(ACTION_ERROR);
      return false;
    }
  }

  private clearMessages(): void {
    this.actionMessage.set(null);
    this.actionError.set(null);
  }
}
