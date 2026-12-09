// AI #18 Contract & Quote Analyzer — totals, fees and dates are calculated here. The AI only reads the terms and judges.
import type { Quote } from '@data/models/quote.model';
import type { Rfq } from '@data/models/rfq.model';

export const MIN_PASTED_LENGTH = 30;
export const MAX_PASTED_LENGTH = 5000;
export const MAX_QUOTES = 5;
/** The id used for a text that the user pasted instead of choosing a quote. */
export const PASTED_ID = 'pasted';

export interface QuoteFacts {
  id: string;
  company: string;
  total: number;
  currency: string;
  feesTotal: number;
  feeLabels: string[];
  lineCount: number;
  validUntil: string;
  isExpired: boolean;
  terms: string;
}

/** The numbers of a quote. The model never calculates a total. */
export function buildQuoteFacts(quote: Quote, todayText: string): QuoteFacts {
  const fees = quote.fees ?? [];
  return {
    id: quote.id,
    company: quote.company.name,
    total: quote.total,
    currency: quote.currency,
    feesTotal: fees.reduce((sum, fee) => sum + fee.amount, 0),
    feeLabels: fees.map((fee) => `${fee.label} ${fee.amount}`),
    lineCount: (quote.lines ?? []).length,
    validUntil: quote.validUntil,
    isExpired: quote.validUntil.slice(0, 10) < todayText,
    terms: quote.terms,
  };
}

export function toggleQuote(selectedIds: string[], id: string): string[] {
  if (selectedIds.includes(id)) return selectedIds.filter((selectedId) => selectedId !== id);
  return selectedIds.length >= MAX_QUOTES ? selectedIds : [...selectedIds, id];
}

/** Pasted text must have a real length, and nothing is sent when it is too short or too long. */
export function pastedTextProblem(text: string): string | null {
  const length = text.trim().length;
  if (length < MIN_PASTED_LENGTH) return `Paste at least ${MIN_PASTED_LENGTH} characters of the contract or quote.`;
  if (length > MAX_PASTED_LENGTH) return `The text is too long (the limit is ${MAX_PASTED_LENGTH} characters).`;
  return null;
}

/** The recommended quote must be one of the quotes that were analyzed. */
export function validRecommendation(quoteId: string | null, analyzedIds: string[]): string | null {
  return quoteId !== null && analyzedIds.includes(quoteId) ? quoteId : null;
}

/** A quote can be accepted only while it is open, not expired, and the request is still open. */
export function canAcceptQuote(quote: Quote, rfq: Rfq | null, todayText: string): boolean {
  const isOpenQuote = quote.status === 'submitted' || quote.status === 'shortlisted';
  return isOpenQuote && rfq?.status === 'open' && quote.validUntil.slice(0, 10) >= todayText;
}

export const DISCLAIMER = 'AI assistance, check the contract yourself. This is not legal advice.';
