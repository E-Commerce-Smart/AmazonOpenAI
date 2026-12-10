// OWNER: Eyad (eyad) — the ONLY way the app starts a Stripe (TEST mode) card payment.
//
// HOW TO USE (Wadea wires it into the payment pages):
//   private stripe = inject(StripeService);
//   if (this.stripe.isEnabled()) {
//     const result = await this.stripe.startCheckout({
//       targets: orders.map((order) => ({ type: 'order', id: order.id })),
//       successPath: '/shop/confirmation', cancelPath: '/shop/payment',
//     });
//     if (!result.ok) this.errorMessage.set(result.error);   // on success the browser leaves for the Stripe page
//   } else { /* the mock payment, as today */ }
//
// HOW IT WORKS: it asks the server function (functions/src/stripe-checkout.ts) for a Stripe-hosted Checkout page and
// goes there. The card is typed on stripe.com, never in our app. The order is marked "paid" ONLY by the Stripe webhook
// on the server, so the return page just reads the result.
import { DOCUMENT } from '@angular/common';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { FirebaseService } from '@core/firebase';
import { environment } from '@env/environment';
import { isStripeEnabled, readCheckoutAnswer, readStripeSettings, type StartCheckoutInput, type StripeSettings } from './stripe.logic';

/** The Stripe settings. Tests give their own value. */
export const STRIPE_SETTINGS = new InjectionToken<StripeSettings>('STRIPE_SETTINGS', {
  providedIn: 'root',
  factory: () => readStripeSettings(environment),
});

export interface StartCheckoutResult {
  ok: boolean;
  /** A text that can be shown to the customer. */
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class StripeService {
  private readonly firebase = inject(FirebaseService);
  private readonly settings = inject(STRIPE_SETTINGS);
  private readonly document = inject(DOCUMENT);

  /** False until the function address is set in the environment: then the mock payment keeps working. */
  isEnabled(): boolean {
    return isStripeEnabled(this.settings);
  }

  async startCheckout(input: StartCheckoutInput): Promise<StartCheckoutResult> {
    if (!this.isEnabled()) return { ok: false, error: 'Card payment is not available right now.' };

    const user = this.firebase.auth.currentUser;
    if (!user) return { ok: false, error: 'Login required.' };

    try {
      const idToken = await user.getIdToken();
      const response = await fetch(this.settings.checkoutApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify(input),
      });
      const answer = readCheckoutAnswer(await readJson(response));
      if (!response.ok || !answer.url) return { ok: false, error: answer.error ?? 'The payment page could not be opened.' };

      this.document.location.assign(answer.url);
      return { ok: true };
    } catch {
      return { ok: false, error: 'The payment service is not reachable.' };
    }
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}
