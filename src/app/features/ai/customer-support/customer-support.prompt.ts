// OWNER: Alaa (alaa) — AI prompt and parser for #14 AI Customer Support.
import type { AiPrompt } from '@core/ai';
import { KNOWN_ROUTES, SUPPORT_RULES, type FaqEntry, type StatusLine } from './customer-support.logic';

export interface SupportInput {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  faq: FaqEntry[];
  statuses: StatusLine[];
}

export interface SupportAnswer {
  answer: string;
  /** A route, not checked yet: the page keeps it only when it is a known page (cleanLink). */
  link: string | null;
}

const MAX_HISTORY = 6;

function demoRoute(question: string): string {
  const text = question.toLowerCase();
  if (text.includes('order') || text.includes('deliver')) return '/shop/orders';
  if (text.includes('rent')) return '/rentals';
  if (text.includes('book')) return '/bookings';
  return '/contact';
}

export const customerSupportPrompt: AiPrompt<SupportInput, SupportAnswer> = {
  feature: 'customer-support',
  system: `You are the customer support of an event equipment platform. ${SUPPORT_RULES} Answer in the language of the customer, in 1 to 4 short sentences. Allowed links: ${KNOWN_ROUTES.map((item) => item.route).join(', ')} or a page of the customer's own records that is listed. Answer ONLY with JSON: {"answer":"string","link":"a route or null"}.`,
  buildPrompt: (input) => {
    const faq = input.faq.map((entry) => `- ${entry.title}: ${entry.body}`).join('\n') || '- (no FAQ)';
    const statuses = input.statuses.map((line) => `- ${line.text} (page ${line.route})`).join('\n') || '- (no records or not logged in)';
    const history = input.history.slice(-MAX_HISTORY).map((message) => `${message.role}: ${message.text}`).join('\n');
    return `FAQ:\n${faq}\n\nThe customer's latest records:\n${statuses}\n\nConversation so far:\n${history}\n\nCustomer question: ${input.question}`;
  },
  parse(raw) {
    const answer = raw as Partial<SupportAnswer> | null;
    if (!answer || typeof answer.answer !== 'string' || answer.answer.trim().length === 0) throw new Error('answer is missing');
    const link = typeof answer.link === 'string' && answer.link.trim().length > 0 ? answer.link.trim() : null;
    return { answer: answer.answer.trim(), link };
  },
  mockAnswer: (input) => {
    const route = demoRoute(input.question);
    const status = route === '/contact' ? undefined : input.statuses[0];
    return {
      answer: status ? `${status.text}. You can see all the details on the next page.` : 'You can find this on the page below. If it does not help, please contact us.',
      link: route,
    };
  },
};
