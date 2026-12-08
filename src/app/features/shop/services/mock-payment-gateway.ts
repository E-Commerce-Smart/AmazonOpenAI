// OWNER: Wadea (wadea) — the pretend payment company. There is NO real gateway in this project.
import { Injectable } from '@angular/core';

export const PAYMENT_DELAY_MS = 1500;
/** About one payment in ten fails, so the "try again" path is easy to see. */
export const FAILURE_RATE = 0.1;

export class PaymentFailedError extends Error {}

@Injectable({ providedIn: 'root' })
export class MockPaymentGateway {
  /** Waits like a real payment would, then succeeds or fails. `forceFail` makes it fail (for tests and demos). */
  async charge(input: { forceFail: boolean }): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, PAYMENT_DELAY_MS));
    if (input.forceFail || Math.random() < FAILURE_RATE) {
      throw new PaymentFailedError('The payment was declined. Nothing was charged.');
    }
  }
}
