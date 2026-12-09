// The e-mail types the platform sends. Keep this list the same as EmailTemplate in src/app/core/email/email.service.ts.
export const EMAIL_TEMPLATES = [
  'welcome',
  'account-approved',
  'account-rejected',
  'order-confirmation',
  'rental-update',
  'booking-update',
  'quote-received',
  'contact-reply',
] as const;

export type EmailTemplate = (typeof EMAIL_TEMPLATES)[number];

export type EmailData = Record<string, string | number>;

export interface EmailRequest {
  to: string;
  template: EmailTemplate;
  data: EmailData;
}

/** The logged-in user who calls the function (the role and status come from the `users` collection, not from the browser). */
export interface Caller {
  uid: string;
  email?: string;
  role?: string;
  status?: string;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}
