import type { Caller, EmailTemplate } from './email-types';

/** Only an admin may send these: they speak for the platform itself. */
const ADMIN_ONLY_TEMPLATES: readonly EmailTemplate[] = ['account-approved', 'account-rejected', 'contact-reply'];

/** An approved company or provider may send these to its customers. */
const SELLER_TEMPLATES: readonly EmailTemplate[] = ['order-confirmation', 'rental-update', 'booking-update', 'quote-received'];

function isSameAddress(first: string | undefined, second: string): boolean {
  return first !== undefined && first.toLowerCase() === second.toLowerCase();
}

/**
 * Who may send which e-mail to whom. Without this rule any logged-in user could use the platform to e-mail
 * anybody with any text (spam or phishing).
 *  - admin: everything
 *  - admin-only templates: nobody else
 *  - anybody: an e-mail to their own address
 *  - approved company / provider: order, rental, booking and quote e-mails to customers
 */
export function canSendEmail(caller: Caller, template: EmailTemplate, to: string): boolean {
  if (caller.role === 'admin') return true;
  if (ADMIN_ONLY_TEMPLATES.includes(template)) return false;
  if (isSameAddress(caller.email, to)) return true;

  const isApprovedSeller = (caller.role === 'company' || caller.role === 'provider') && caller.status === 'active';
  return isApprovedSeller && SELLER_TEMPLATES.includes(template);
}
