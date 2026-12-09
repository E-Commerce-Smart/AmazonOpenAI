// OWNER: Alaa (alaa) — AI prompts and parsers for #18 AI Contract & Quote Analyzer.
import type { AiPrompt } from '@core/ai';
import { PASTED_ID, type QuoteFacts } from './quote-analyzer.logic';

export interface QuoteReview {
  quoteId: string;
  terms: string[];
  hiddenCosts: string[];
  risks: string[];
}

export interface QuoteAnalysis {
  perQuote: QuoteReview[];
  recommendation: { quoteId: string | null; reason: string };
}

export interface QuoteAnalysisInput {
  quotes: QuoteFacts[];
  pastedText: string;
}

const MAX_LINES = 8;

function texts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, MAX_LINES);
}

function cleanReview(raw: unknown): QuoteReview | null {
  const item = raw as Record<string, unknown> | null;
  if (!item || typeof item['quoteId'] !== 'string') return null;
  return { quoteId: item['quoteId'].trim(), terms: texts(item['terms']), hiddenCosts: texts(item['hiddenCosts']), risks: texts(item['risks']) };
}

export const quoteAnalysisPrompt: AiPrompt<QuoteAnalysisInput, QuoteAnalysis> = {
  feature: 'quote-analyzer',
  system:
    'You read quotes and contracts for an event customer. Extract the key terms, the hidden costs (extra fees, deposits, penalties, auto-renewals) and the risks. Use only the given text and facts: totals are already calculated, do not recalculate them. This is not legal advice. Answer ONLY with JSON: {"perQuote":[{"quoteId":"string","terms":["string"],"hiddenCosts":["string"],"risks":["string"]}],"recommendation":{"quoteId":"one of the given ids or null","reason":"string"}}.',
  buildPrompt: (input) => {
    const quotes = input.quotes
      .map((quote) => `id=${quote.id} | ${quote.company} | total ${quote.total} ${quote.currency} | fees ${quote.feeLabels.join(', ') || 'none'} | valid until ${quote.validUntil}${quote.isExpired ? ' (EXPIRED)' : ''} | terms: ${quote.terms}`)
      .join('\n');
    return input.pastedText.trim().length > 0 ? `Analyze this text (use quoteId "${PASTED_ID}"):\n${input.pastedText.trim()}` : `Quotes:\n${quotes}`;
  },
  parse(raw) {
    const answer = raw as { perQuote?: unknown; recommendation?: { quoteId?: unknown; reason?: unknown } } | null;
    if (!answer || !Array.isArray(answer.perQuote)) throw new Error('perQuote is missing');
    const perQuote = answer.perQuote.map(cleanReview).filter((review): review is QuoteReview => review !== null);
    if (perQuote.length === 0) throw new Error('no usable review');
    const quoteId = typeof answer.recommendation?.quoteId === 'string' && answer.recommendation.quoteId.trim().length > 0 ? answer.recommendation.quoteId.trim() : null;
    const reason = typeof answer.recommendation?.reason === 'string' ? answer.recommendation.reason.trim() : '';
    return { perQuote, recommendation: { quoteId, reason } };
  },
  mockAnswer: (input) => {
    const quotes = input.quotes.length > 0 ? input.quotes : [{ id: PASTED_ID } as QuoteFacts];
    const cheapest = [...input.quotes].sort((first, second) => first.total - second.total)[0];
    return {
      perQuote: quotes.map((quote) => ({
        quoteId: quote.id,
        terms: ['Payment and cancellation terms are in the text.'],
        hiddenCosts: quote.feesTotal > 0 ? ['Extra fees are added to the price.'] : [],
        risks: quote.isExpired ? ['This quote has expired.'] : ['Check the delivery date in writing.'],
      })),
      recommendation: { quoteId: cheapest?.id ?? null, reason: cheapest ? 'It has the lowest total.' : '' },
    };
  },
};

export interface QuestionInput {
  question: string;
  quotes: QuoteFacts[];
  pastedText: string;
}

/** A follow-up question about the quotes that are on the screen. */
export const quoteQuestionPrompt: AiPrompt<QuestionInput, { answer: string }> = {
  feature: 'quote-analyzer',
  system: 'You answer a question about the given quotes or contract text. Use only the given facts and text. If the answer is not there, say so. This is not legal advice. Answer ONLY with JSON: {"answer":"string"}.',
  buildPrompt: (input) => `${quoteAnalysisPrompt.buildPrompt({ quotes: input.quotes, pastedText: input.pastedText })}\n\nQuestion: ${input.question}`,
  parse(raw) {
    const answer = (raw as { answer?: unknown } | null)?.answer;
    if (typeof answer !== 'string' || answer.trim().length === 0) throw new Error('answer is missing');
    return { answer: answer.trim() };
  },
  mockAnswer: () => ({ answer: 'Please check this point in the written quote or ask the company.' }),
};
