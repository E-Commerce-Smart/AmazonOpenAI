// Module #18   |   Owner: Alaa   |   URL: /ai/quote-analyzer
// Choose the quotes of one of your requests (or paste a contract text): key terms, hidden costs, risks and a recommendation.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { Quote } from '@data/models/quote.model';
import type { Rfq } from '@data/models/rfq.model';
import { QuotesRepository } from '@data/repositories/quotes.repository';
import { RfqsRepository } from '@data/repositories/rfqs.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import {
  DISCLAIMER,
  MAX_QUOTES,
  PASTED_ID,
  buildQuoteFacts,
  canAcceptQuote,
  pastedTextProblem,
  toggleQuote,
  validRecommendation,
  type QuoteFacts,
} from './quote-analyzer.logic';
import { quoteAnalysisPrompt, quoteQuestionPrompt, type QuoteAnalysis } from './quote-analyzer.prompt';

const LOAD_ERROR = 'We could not load your requests and quotes. Please try again.';
const ACCEPT_ERROR = 'We could not accept the quote. Please try again.';
const QUESTION_MIN_LENGTH = 5;

function todayText(): string {
  return new Date().toISOString().slice(0, 10);
}

@Component({
  selector: 'app-quote-analyzer-page',
  imports: [ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header title="AI contract and quote analyzer" subtitle="Find the key terms, hidden costs and risks, and compare quotes." />
      <p class="disclaimer" role="note">{{ disclaimer }}</p>

      @if (notice()) { <p class="ok" role="status">{{ notice() }}</p> }
      @if (noticeError()) { <p class="problem" role="alert">{{ noticeError() }}</p> }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="false"
        (retry)="load()"
      >
        <div class="panel">
          <div class="tabs">
            <button type="button" [class.selected]="mode() === 'quotes'" (click)="chooseMode('quotes')">My quotes</button>
            <button type="button" [class.selected]="mode() === 'text'" (click)="chooseMode('text')">Paste text</button>
          </div>

          @if (mode() === 'quotes') {
            @if (rfqs().length === 0) {
              <p class="muted">You have no requests yet. Paste a contract text instead.</p>
            } @else {
              <label>Request
                <select [value]="selectedRfqId()" (change)="chooseRfq($any($event.target).value)">
                  <option value="">Choose a request…</option>
                  @for (rfq of rfqs(); track rfq.id) { <option [value]="rfq.id">{{ rfq.title }}</option> }
                </select>
              </label>
              @if (selectedRfqId()) {
                <ul class="picker">
                  @for (quote of quotes(); track quote.id) {
                    <li>
                      <label>
                        <input type="checkbox" [checked]="selectedQuoteIds().includes(quote.id)" (change)="toggle(quote.id)" />
                        {{ quote.company.name }} — {{ quote.total }} {{ quote.currency }} <span class="muted">({{ quote.status }})</span>
                      </label>
                    </li>
                  } @empty {
                    <li class="muted">This request has no quotes yet.</li>
                  }
                </ul>
                <p class="muted">Choose up to {{ maxQuotes }} quotes.</p>
              }
            }
          } @else {
            <app-form-field label="Contract or quote text" [control]="pastedControl" [required]="true">
              <textarea rows="8" [formControl]="pastedControl"></textarea>
            </app-form-field>
            @if (pastedError()) { <p class="problem" role="alert">{{ pastedError() }}</p> }
          }

          <button type="button" class="primary" [disabled]="isAnalyzing()" (click)="analyze()">{{ isAnalyzing() ? 'Analyzing…' : 'Analyze' }}</button>
        </div>

        @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }

        @if (analysis(); as report) {
          @if (facts().length > 0) {
            <div class="panel">
              <h2>Numbers from the quotes</h2>
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Company</th><th>Total</th><th>Fees</th><th>Valid until</th><th></th></tr></thead>
                  <tbody>
                    @for (fact of facts(); track fact.id) {
                      <tr [class.best]="fact.id === recommendedId()">
                        <td>{{ fact.company }}@if (fact.id === recommendedId()) { <strong> ★ Recommended</strong> }</td>
                        <td>{{ fact.total }} {{ fact.currency }}</td>
                        <td>{{ fact.feesTotal }} {{ fact.currency }}</td>
                        <td>{{ fact.validUntil.slice(0, 10) }}@if (fact.isExpired) { <span class="problem"> (expired)</span> }</td>
                        <td>@if (canAccept(fact.id)) { <button type="button" (click)="quoteToAccept.set(fact.id)">Accept quote</button> }</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }

          @for (review of report.perQuote; track review.quoteId) {
            <div class="panel">
              <h3>{{ companyOf(review.quoteId) }}</h3>
              <h4>Key terms</h4>
              <ul>@for (item of review.terms; track $index) { <li>{{ item }}</li> } @empty { <li class="muted">None found.</li> }</ul>
              <h4>Hidden costs</h4>
              <ul>@for (item of review.hiddenCosts; track $index) { <li>{{ item }}</li> } @empty { <li class="muted">None found.</li> }</ul>
              <h4>Risks</h4>
              <ul>@for (item of review.risks; track $index) { <li>{{ item }}</li> } @empty { <li class="muted">None found.</li> }</ul>
            </div>
          }

          <div class="panel">
            <h2>Recommendation</h2>
            @if (recommendedId() !== null) {
              <p><strong>{{ companyOf(recommendedId()!) }}</strong>: {{ report.recommendation.reason }}</p>
            } @else {
              <p class="muted">The AI did not recommend one of the analyzed quotes. {{ report.recommendation.reason }}</p>
            }
            <p class="muted">AI suggestion — check before you rely on it.</p>
          </div>

          <div class="panel">
            <h2>Ask a question</h2>
            <app-form-field label="Your question" [control]="questionControl">
              <input type="text" [formControl]="questionControl" />
            </app-form-field>
            <button type="button" [disabled]="isAsking()" (click)="ask()">{{ isAsking() ? 'Thinking…' : 'Ask' }}</button>
            @if (answerText()) { <p>{{ answerText() }}</p> }
            @if (questionError()) { <p class="problem" role="alert">{{ questionError() }}</p> }
          </div>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="quoteToAccept() !== null"
        title="Accept this quote?"
        [message]="'You accept the quote of ' + companyOf(quoteToAccept() ?? '') + '. The request is marked as awarded.'"
        confirmLabel="Accept"
        (confirmed)="confirmAccept()"
        (cancelled)="quoteToAccept.set(null)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 64rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .panel { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-4); margin-block-end: var(--space-4); }
    .panel h2 { margin: 0 0 var(--space-2); font-size: var(--fs-xl); }
    button { border-radius: var(--radius-pill); font-weight: 600; padding: 0.45rem 1.1rem; }
    .disclaimer { padding: var(--space-3); border-radius: var(--radius); background: color-mix(in srgb, var(--c-accent) 10%, transparent); }
    /* tabs as a pill switch, like the filter tabs of the design system */
    .tabs { display: inline-flex; gap: var(--space-1); padding: var(--space-1); margin-block-end: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius-pill); background: var(--c-surface); }
    .tabs button { border: none; background: transparent; color: var(--c-muted); }
    .tabs button:hover:not(:disabled) { color: var(--c-text); background: var(--c-accent-soft); box-shadow: none; transform: none; }
    .tabs .selected, .tabs .selected:hover:not(:disabled) { background: var(--c-accent); color: var(--c-on-accent); }
    .picker { list-style: none; padding: 0; display: grid; gap: var(--space-1); }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius-lg); }
    table { inline-size: 100%; border-collapse: collapse; }
    th { background: var(--c-accent-soft); color: var(--c-muted); font-size: var(--fs-xs); text-transform: uppercase; letter-spacing: 0.05em; }
    th, td { text-align: start; padding: var(--space-3); border-block-end: 1px solid var(--c-border); }
    tr.best { background: color-mix(in srgb, var(--c-accent) 12%, transparent); }
    .muted { color: var(--c-muted); font-size: var(--fs-md); }
    .ok { color: var(--c-success); }
    .problem { color: var(--c-danger); }
    .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
  `,
})
export class QuoteAnalyzerPage {
  private readonly ai = inject(AiGateway);
  private readonly auth = inject(AuthService);
  private readonly rfqsRepository = inject(RfqsRepository);
  private readonly quotesRepository = inject(QuotesRepository);

  readonly disclaimer = DISCLAIMER;
  readonly maxQuotes = MAX_QUOTES;
  readonly mode = signal<'quotes' | 'text'>('quotes');
  readonly rfqs = signal<Rfq[]>([]);
  readonly quotes = signal<Quote[]>([]);
  readonly selectedRfqId = signal('');
  readonly selectedQuoteIds = signal<string[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isAnalyzing = signal(false);
  readonly aiError = signal<string | null>(null);
  readonly pastedError = signal<string | null>(null);
  readonly analysis = signal<QuoteAnalysis | null>(null);
  /** The quotes that were analyzed (a copy, so the table does not change when the user picks other quotes). */
  readonly facts = signal<QuoteFacts[]>([]);
  readonly quoteToAccept = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly noticeError = signal<string | null>(null);
  readonly isAsking = signal(false);
  readonly answerText = signal('');
  readonly questionError = signal('');

  readonly pastedControl = new FormControl('', { nonNullable: true });
  readonly questionControl = new FormControl('', { nonNullable: true });

  private analyzedText = '';

  readonly recommendedId = computed(() =>
    validRecommendation(this.analysis()?.recommendation.quoteId ?? null, this.analysis()?.perQuote.map((review) => review.quoteId) ?? []),
  );

  constructor() {
    void this.load();
  }

  chooseMode(mode: 'quotes' | 'text'): void {
    this.mode.set(mode);
    this.aiError.set(null);
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id;
      this.rfqs.set(userId ? ((await firstValueFrom(this.rfqsRepository.list({ userId }))) ?? []) : []);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  async chooseRfq(rfqId: string): Promise<void> {
    this.selectedRfqId.set(rfqId);
    this.selectedQuoteIds.set([]);
    this.quotes.set([]);
    if (!rfqId) return;
    try {
      this.quotes.set((await firstValueFrom(this.quotesRepository.list({ rfqId }))) ?? []);
    } catch {
      this.noticeError.set(LOAD_ERROR);
    }
  }

  toggle(quoteId: string): void {
    this.selectedQuoteIds.update((ids) => toggleQuote(ids, quoteId));
  }

  companyOf(quoteId: string): string {
    if (quoteId === PASTED_ID) return 'Your text';
    return this.facts().find((fact) => fact.id === quoteId)?.company ?? this.quotes().find((quote) => quote.id === quoteId)?.company.name ?? 'Quote';
  }

  canAccept(quoteId: string): boolean {
    const quote = this.quotes().find((item) => item.id === quoteId);
    const rfq = this.rfqs().find((item) => item.id === quote?.rfqId) ?? null;
    return quote !== undefined && canAcceptQuote(quote, rfq, todayText());
  }

  async analyze(): Promise<void> {
    this.aiError.set(null);
    this.pastedError.set(null);
    this.notice.set(null);
    const pastedText = this.mode() === 'text' ? this.pastedControl.value : '';
    const chosen = this.mode() === 'quotes' ? this.quotes().filter((quote) => this.selectedQuoteIds().includes(quote.id)) : [];

    if (this.mode() === 'text') {
      const problem = pastedTextProblem(pastedText);
      if (problem) {
        this.pastedError.set(problem);
        return;
      }
    } else if (chosen.length === 0) {
      this.aiError.set('Choose at least one quote to analyze.');
      return;
    }

    const facts = chosen.map((quote) => buildQuoteFacts(quote, todayText()));
    this.isAnalyzing.set(true);
    this.analysis.set(null);
    this.answerText.set('');
    try {
      const answer = await this.ai.runJson(quoteAnalysisPrompt, { quotes: facts, pastedText });
      this.facts.set(facts);
      this.analyzedText = pastedText;
      this.analysis.set(answer.data);
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Could not analyze the quotes.');
    } finally {
      this.isAnalyzing.set(false);
    }
  }

  async ask(): Promise<void> {
    const question = this.questionControl.value.trim();
    this.questionError.set('');
    if (question.length < QUESTION_MIN_LENGTH) {
      this.questionError.set(`Write a question of at least ${QUESTION_MIN_LENGTH} characters.`);
      return;
    }
    this.isAsking.set(true);
    try {
      const answer = await this.ai.runJson(quoteQuestionPrompt, { question, quotes: this.facts(), pastedText: this.analyzedText });
      this.answerText.set(answer.data.answer);
    } catch (error) {
      this.questionError.set(error instanceof AiError ? error.message : 'Could not answer the question.');
    } finally {
      this.isAsking.set(false);
    }
  }

  async confirmAccept(): Promise<void> {
    const quoteId = this.quoteToAccept();
    this.quoteToAccept.set(null);
    const quote = this.quotes().find((item) => item.id === quoteId);
    if (!quote || !this.canAccept(quote.id)) return;

    this.notice.set(null);
    this.noticeError.set(null);
    try {
      await firstValueFrom(this.quotesRepository.update(quote.id, { status: 'accepted' }));
      await firstValueFrom(this.rfqsRepository.update(quote.rfqId, { status: 'awarded', awardedQuoteId: quote.id }));
      this.quotes.update((list) => list.map((item) => (item.id === quote.id ? { ...item, status: 'accepted' as const } : item)));
      this.rfqs.update((list) => list.map((item) => (item.id === quote.rfqId ? { ...item, status: 'awarded' as const, awardedQuoteId: quote.id } : item)));
      this.notice.set(`You accepted the quote of ${quote.company.name}.`);
    } catch {
      this.noticeError.set(ACCEPT_ERROR);
    }
  }
}
