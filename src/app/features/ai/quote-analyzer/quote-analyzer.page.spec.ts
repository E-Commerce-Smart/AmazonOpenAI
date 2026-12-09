// Tests of AI #18 Contract & Quote Analyzer.
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { Quote } from '@data/models/quote.model';
import type { Rfq } from '@data/models/rfq.model';
import { QuotesRepository } from '@data/repositories/quotes.repository';
import { RfqsRepository } from '@data/repositories/rfqs.repository';
import { buildQuoteFacts, canAcceptQuote, pastedTextProblem, toggleQuote, validRecommendation } from './quote-analyzer.logic';
import { QuoteAnalyzerPage } from './quote-analyzer.page';
import { quoteAnalysisPrompt, quoteQuestionPrompt } from './quote-analyzer.prompt';

const FUTURE = '2999-01-01';

function makeQuote(changes: Partial<Quote> = {}): Quote {
  return {
    id: 'q1',
    createdAt: '',
    updatedAt: '',
    rfqId: 'r1',
    companyId: 'c1',
    company: { name: 'Gold Events', logoUrl: '' },
    lines: [{ description: 'Chairs', quantity: 10, unitPrice: 5, total: 50 }],
    fees: [{ label: 'Delivery', amount: 20 }, { label: 'Setup', amount: 10 }],
    total: 80,
    currency: 'JOD',
    validUntil: FUTURE,
    terms: '50% deposit',
    thread: [],
    status: 'submitted',
    ...changes,
  };
}

const RFQ = { id: 'r1', userId: 'u1', title: 'Wedding chairs', status: 'open' } as unknown as Rfq;
const QUOTE_A = makeQuote();
const QUOTE_B = makeQuote({ id: 'q2', company: { name: 'Silver Rentals', logoUrl: '' }, total: 120 });

const AI_ANSWER = {
  data: {
    perQuote: [
      { quoteId: 'q1', terms: ['Deposit 50%'], hiddenCosts: ['Setup fee'], risks: [] },
      { quoteId: 'q2', terms: [], hiddenCosts: [], risks: ['Late delivery'] },
    ],
    recommendation: { quoteId: 'q1', reason: 'Cheaper' },
  },
  suggestedItems: [],
};

async function createPage(options: { aiAnswer?: () => Promise<unknown>; rfqsResult?: unknown; updateFails?: boolean } = {}) {
  const runJson = vi.fn().mockImplementation(options.aiAnswer ?? (() => Promise.resolve(AI_ANSWER)));
  const quoteUpdate = vi.fn().mockImplementation(() => (options.updateFails ? throwError(() => new Error('offline')) : of({})));
  const rfqUpdate = vi.fn().mockReturnValue(of({}));
  TestBed.configureTestingModule({
    providers: [
      { provide: AiGateway, useValue: { runJson } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: 'u1' }) } },
      { provide: RfqsRepository, useValue: { list: () => options.rfqsResult ?? of([RFQ]), update: rfqUpdate } },
      { provide: QuotesRepository, useValue: { list: () => of([QUOTE_A, QUOTE_B]), update: quoteUpdate } },
    ],
  });
  const fixture = TestBed.createComponent(QuoteAnalyzerPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, runJson, quoteUpdate, rfqUpdate, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

async function analyzeBothQuotes(page: QuoteAnalyzerPage) {
  await page.chooseRfq('r1');
  page.toggle('q1');
  page.toggle('q2');
  await page.analyze();
}

describe('quote-analyzer logic', () => {
  it('adds the fees in code', () => {
    const facts = buildQuoteFacts(QUOTE_A, '2026-12-09');
    expect(facts.feesTotal).toBe(30);
    expect(facts.isExpired).toBe(false);
    expect(buildQuoteFacts(makeQuote({ validUntil: '2020-01-01' }), '2026-12-09').isExpired).toBe(true);
  });

  it('allows 5 quotes at most', () => {
    const five = ['a', 'b', 'c', 'd', 'e'];
    expect(toggleQuote(five, 'f')).toEqual(five);
    expect(toggleQuote(['a'], 'a')).toEqual([]);
  });

  it('checks the length of a pasted text', () => {
    expect(pastedTextProblem('short')).toContain('at least');
    expect(pastedTextProblem('x'.repeat(6000))).toContain('too long');
    expect(pastedTextProblem('x'.repeat(100))).toBeNull();
  });

  it('accepts only a recommendation that was analyzed', () => {
    expect(validRecommendation('q1', ['q1', 'q2'])).toBe('q1');
    expect(validRecommendation('invented', ['q1', 'q2'])).toBeNull();
    expect(validRecommendation(null, ['q1'])).toBeNull();
  });

  it('lets a quote be accepted only while everything is open', () => {
    expect(canAcceptQuote(QUOTE_A, RFQ, '2026-12-09')).toBe(true);
    expect(canAcceptQuote(makeQuote({ status: 'rejected' }), RFQ, '2026-12-09')).toBe(false);
    expect(canAcceptQuote(makeQuote({ validUntil: '2020-01-01' }), RFQ, '2026-12-09')).toBe(false);
    expect(canAcceptQuote(QUOTE_A, { ...RFQ, status: 'awarded' }, '2026-12-09')).toBe(false);
    expect(canAcceptQuote(QUOTE_A, null, '2026-12-09')).toBe(false);
  });
});

describe('quote prompts', () => {
  it('reads a good analysis and rejects a bad one', () => {
    expect(quoteAnalysisPrompt.parse(AI_ANSWER.data).perQuote).toHaveLength(2);
    expect(() => quoteAnalysisPrompt.parse({})).toThrow();
    expect(() => quoteAnalysisPrompt.parse({ perQuote: [{ nothing: 1 }] })).toThrow();
  });

  it('reads an answer to a question', () => {
    expect(quoteQuestionPrompt.parse({ answer: ' Yes ' })).toEqual({ answer: 'Yes' });
    expect(() => quoteQuestionPrompt.parse({})).toThrow();
  });

  it('has a demo recommendation that is one of the given quotes', () => {
    const quotes = [buildQuoteFacts(QUOTE_A, '2026-12-09'), buildQuoteFacts(QUOTE_B, '2026-12-09')];
    expect(quotes.map((quote) => quote.id)).toContain(quoteAnalysisPrompt.mockAnswer?.({ quotes, pastedText: '' })?.recommendation.quoteId);
  });
});

describe('QuoteAnalyzerPage', () => {
  it('always shows the disclaimer', async () => {
    const { text } = await createPage();
    expect(text()).toContain('AI assistance, check the contract yourself');
  });

  it('shows the error state when the requests cannot be loaded', async () => {
    const { text } = await createPage({ rfqsResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('We could not load your requests and quotes.');
  });

  it('needs at least one selected quote', async () => {
    const { page, runJson } = await createPage();
    await page.analyze();
    expect(runJson).not.toHaveBeenCalled();
    expect(page.aiError()).toContain('Choose at least one quote');
  });

  it('shows terms, hidden costs, risks and a recommendation that is one of the selected quotes', async () => {
    const { page, fixture, text } = await createPage();
    await analyzeBothQuotes(page);
    fixture.detectChanges();
    expect(page.recommendedId()).toBe('q1');
    expect(text()).toContain('Setup fee');
    expect(text()).toContain('Late delivery');
    expect(text()).toContain('Recommended');
  });

  it('ignores a recommendation of a quote that was not selected', async () => {
    const invented = { data: { ...AI_ANSWER.data, recommendation: { quoteId: 'invented', reason: 'x' } }, suggestedItems: [] };
    const { page, fixture, text } = await createPage({ aiAnswer: () => Promise.resolve(invented) });
    await analyzeBothQuotes(page);
    fixture.detectChanges();
    expect(page.recommendedId()).toBeNull();
    expect(text()).toContain('did not recommend one of the analyzed quotes');
  });

  it('analyzes a pasted text only when it is long enough', async () => {
    const { page, runJson } = await createPage();
    page.chooseMode('text');
    page.pastedControl.setValue('too short');
    await page.analyze();
    expect(runJson).not.toHaveBeenCalled();
    expect(page.pastedError()).toContain('at least');

    page.pastedControl.setValue('The company may add a penalty of 20% if the date changes. '.repeat(2));
    await page.analyze();
    expect(runJson).toHaveBeenCalledTimes(1);
    expect(runJson.mock.calls[0][1].pastedText).toContain('penalty');
  });

  it('shows an error when the AI fails', async () => {
    const { page, fixture, text } = await createPage({ aiAnswer: () => Promise.reject(new Error('boom')) });
    await analyzeBothQuotes(page);
    fixture.detectChanges();
    expect(text()).toContain('Could not analyze the quotes.');
  });

  it('accepts a quote only after the confirmation and marks the request as awarded', async () => {
    const { page, quoteUpdate, rfqUpdate } = await createPage();
    await analyzeBothQuotes(page);
    page.quoteToAccept.set('q1');
    expect(quoteUpdate).not.toHaveBeenCalled();
    await page.confirmAccept();
    expect(quoteUpdate).toHaveBeenCalledWith('q1', { status: 'accepted' });
    expect(rfqUpdate).toHaveBeenCalledWith('r1', { status: 'awarded', awardedQuoteId: 'q1' });
    expect(page.notice()).toContain('You accepted the quote of Gold Events');
  });

  it('shows an error when accepting fails', async () => {
    const { page } = await createPage({ updateFails: true });
    await analyzeBothQuotes(page);
    page.quoteToAccept.set('q1');
    await page.confirmAccept();
    expect(page.noticeError()).toContain('We could not accept the quote.');
  });

  it('answers a question about the quotes and refuses a very short one', async () => {
    const { page, runJson } = await createPage();
    await analyzeBothQuotes(page);
    runJson.mockResolvedValueOnce({ data: { answer: 'The deposit is 50%.' }, suggestedItems: [] });
    page.questionControl.setValue('?');
    await page.ask();
    expect(page.questionError()).toContain('at least');
    page.questionControl.setValue('How much is the deposit?');
    await page.ask();
    expect(page.answerText()).toBe('The deposit is 50%.');
  });
});
