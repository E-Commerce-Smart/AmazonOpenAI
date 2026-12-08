// OWNER: Alaa (alaa) — the ONLY way the app sends an email.
//
// HOW TO USE (everyone):
//   private email = inject(EmailService);
//   await this.email.send({ to: user.email, template: 'order-confirmation', data: { orderNo: order.number } });
//
// STARTING POINT: this is a MOCK that only logs to the console, so every page can call it today.
// Alaa replaces `send()` with a call to the server-side function in `functions/` (nodemailer + SMTP).
// The SMTP password must NEVER be in the Angular app: only the server function knows it.
import { Injectable } from '@angular/core';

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
  async send(request: EmailRequest): Promise<EmailResult> {
    // MOCK: replace with a POST to environment.emailApiUrl (with the user's Firebase ID token) when `functions/` is ready.
    console.info('[EmailService mock] would send', request.template, 'to', request.to, request.data);
    return { ok: true };
  }
}
