// OWNER: Wadea (wadea) — "Pay the deposit by card" box of a rental. Used on the rental confirmation and the rental details.
// The card is typed on Stripe's own page. The deposit counts as paid only when Stripe's webhook saves the payment on the rental,
// so after the customer is back the box asks the database again every 2 seconds (at most 10 times).
import { DecimalPipe } from '@angular/common';
import { Component, OnDestroy, computed, effect, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { StripeService, readSessionId } from '@core/stripe';
import type { Rental } from '@data/models/rental.model';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { DEPOSIT_MAX_POLLS, DEPOSIT_POLL_INTERVAL_MS, needsDeposit } from '../services/rental-deposit.logic';

const PAY_ERROR = 'The payment page could not be opened. Please try again.';

@Component({
  selector: 'app-rental-deposit',
  imports: [DecimalPipe],
  template: `
    @if (isWaiting()) {
      <p class="box" role="status">We are waiting for the payment confirmation from Stripe…</p>
    } @else if (hasTimedOut()) {
      <p class="box" role="status">The payment confirmation is taking longer than usual. Reload this page in a minute: if the deposit was paid, it shows as paid.</p>
    } @else if (isDue() && isStripeOn()) {
      <div class="box">
        <p>The deposit of <strong>{{ rental().depositAmount | number: '1.2-3' }} {{ rental().currency }}</strong> is not paid yet. It is paid back after the return.</p>
        @if (payError()) {
          <p class="problem" role="alert">{{ payError() }}</p>
        }
        <button type="button" class="primary" [disabled]="isStarting()" (click)="pay()">{{ isStarting() ? 'Opening…' : 'Pay the deposit by card' }}</button>
      </div>
    }
  `,
  styles: `
    .box { margin-block: var(--space-3); padding: var(--space-3); border: 1px solid var(--c-accent); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    p { margin: 0 0 var(--space-2); }
    .problem { color: var(--c-danger); }
  `,
})
export class RentalDepositComponent implements OnDestroy {
  private readonly stripe = inject(StripeService);
  private readonly rentals = inject(RentalsRepository);

  readonly rental = input.required<Rental>();
  /** The rental after a fresh read, so the page can show the new payment. */
  readonly rentalChange = output<Rental>();

  readonly isStarting = signal(false);
  readonly payError = signal<string | null>(null);
  readonly isWaiting = signal(false);
  readonly hasTimedOut = signal(false);
  readonly isDue = computed(() => needsDeposit(this.rental()));

  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private pollCount = 0;

  constructor() {
    // When the page shows an unpaid rental right after Stripe, wait for the webhook.
    effect(() => {
      const isUnpaid = needsDeposit(this.rental());
      if (!isUnpaid) {
        this.isWaiting.set(false);
        this.stopPolling();
        return;
      }
      if (readSessionId(location.search) !== '' && this.pollTimer === null && !this.hasTimedOut()) {
        this.isWaiting.set(true);
        this.scheduleNextPoll();
      }
    });
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  protected isStripeOn(): boolean {
    return this.stripe.isEnabled();
  }

  async pay(): Promise<void> {
    if (this.isStarting()) return;
    this.isStarting.set(true);
    this.payError.set(null);
    const page = `/rentals/confirmation/${this.rental().id}`;
    const result = await this.stripe.startCheckout({
      targets: [{ type: 'rental', id: this.rental().id }],
      successPath: page,
      cancelPath: page,
    });
    // When it works the browser has already left for Stripe. We only get here when something went wrong.
    if (!result.ok) this.payError.set(result.error ?? PAY_ERROR);
    this.isStarting.set(false);
  }

  private scheduleNextPoll(): void {
    if (this.pollCount >= DEPOSIT_MAX_POLLS) {
      this.isWaiting.set(false);
      this.hasTimedOut.set(true);
      this.pollTimer = null;
      return;
    }
    this.pollCount += 1;
    this.pollTimer = setTimeout(() => void this.refresh(), DEPOSIT_POLL_INTERVAL_MS);
  }

  /** A poll that fails is not an error: the rental is already on the screen, so we simply try again. */
  private async refresh(): Promise<void> {
    this.pollTimer = null;
    try {
      const fresh = await firstValueFrom(this.rentals.get(this.rental().id));
      if (fresh) this.rentalChange.emit(fresh);
      if (fresh && !needsDeposit(fresh)) return;
    } catch {
      // try again below
    }
    this.scheduleNextPoll();
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) clearTimeout(this.pollTimer);
    this.pollTimer = null;
  }
}
