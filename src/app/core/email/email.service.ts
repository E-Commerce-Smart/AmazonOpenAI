// OWNER: Alaa (alaa) — the ONLY way the app sends an email.
//
// HOW TO USE (everyone):
//   private email = inject(EmailService);
//   await this.email.send({ to: user.email, template: 'order-confirmation', data: { orderNo: order.number } });
//
// HOW IT WORKS: send() posts to the server function in `functions/` (nodemailer + SMTP) with the user's Firebase ID token.
// The SMTP password must NEVER be in the Angular app: only the server function knows it.
// Until environment.emailApiUrl is filled in (it still says REPLACE_ME), send() only logs to the console, so pages keep working.
import { Injectable, inject } from '@angular/core';
import { FirebaseService } from '@core/firebase';
import { environment } from '@env/environment';

/** The email types the platform sends. Alaa owns the wording of each one (in `functions/`). */
export type EmailTemplate =
  | 'welcome'
  | 'account-approved'
  | 'account-rejected'
  | 'order-confirmation'
  | 'rental-update'
  | 'booking-update'
  | 'quote-received'
  | 'contact-reply';

export interface EmailRequest {
  to: string;
  template: EmailTemplate;
  /** Simple values the template needs, e.g. { orderNo: 'ORD-2026-0001', total: 120 }. */
  data: Record<string, string | number>;
}

export interface EmailResult {
  ok: boolean;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class EmailService {
  private readonly firebase = inject(FirebaseService);

  async send(request: EmailRequest): Promise<EmailResult> {
    if (environment.emailApiUrl.includes('REPLACE_ME')) {
      console.info('[EmailService] emailApiUrl is not set yet, would send', request.template, 'to', request.to);
      return { ok: true };
    }

    const user = this.firebase.auth.currentUser;
    if (!user) return { ok: false, error: 'Login required.' };

    try {
      const idToken = await user.getIdToken();
      const response = await fetch(environment.emailApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify(request),
      });
      if (response.ok) return { ok: true };
      return { ok: false, error: await readErrorText(response) };
    } catch {
      return { ok: false, error: 'The e-mail service is not reachable.' };
    }
  }
}

async function readErrorText(response: Response): Promise<string> {
  try {
    const answer = (await response.json()) as { error?: string };
    return answer.error ?? `Error ${response.status}`;
  } catch {
    return `Error ${response.status}`;
  }
}
