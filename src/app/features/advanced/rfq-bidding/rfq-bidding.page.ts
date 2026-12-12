import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import { RfqsRepository } from '@data/repositories/rfqs.repository';
import { QuotesRepository } from '@data/repositories/quotes.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import type { Rfq } from '@data/models/rfq.model';
import type { Quote } from '@data/models/quote.model';
import type { Company } from '@data/models/company.model';
import { DataStateComponent } from '@shared/ui/data-state.component';
import { FormFieldComponent } from '@shared/ui/form-field.component';
import { PageHeaderComponent } from '@shared/ui/page-header.component';
import { StatusBadgeComponent } from '@shared/ui/status-badge.component';
import { notifyAwardedCompanies } from './rfq-notifications.logic';

@Component({
  selector: 'app-rfq-bidding-page',
  imports: [ReactiveFormsModule, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <main class="rfq-page">
      <app-page-header title="RFQ & vendor bids" subtitle="Request offers and compare supplier quotes." />
      <section class="role-panel">
        <label>View as
          <select [value]="view()" (change)="setView($event)"><option value="customer">Customer</option><option value="supplier">Supplier</option></select>
        </label>
        @if (view() === 'supplier') {
          <label>Supplier company
            <select [value]="companyId()" (change)="setCompany($event)"><option value="">Choose your company</option>@for (company of companies(); track company.id) { <option [value]="company.id">{{ company.name }}</option> }</select>
          </label>
        }
      </section>

      @if (view() === 'customer') {
        <form class="rfq-form" [formGroup]="form" (ngSubmit)="createRfq()" novalidate>
          <h2>New request</h2>
          <app-form-field label="Request title" [control]="form.controls.title" [required]="true"><input formControlName="title" maxlength="100" required /></app-form-field>
          <app-form-field label="Details" [control]="form.controls.description" [required]="true"><textarea formControlName="description" rows="3" maxlength="1000" required></textarea></app-form-field>
          <div class="form-row">
            <app-form-field label="Needed by" [control]="form.controls.neededBy" [required]="true"><input type="date" formControlName="neededBy" [min]="today" required /></app-form-field>
            <app-form-field label="Budget (optional)" [control]="form.controls.budget"><input type="number" formControlName="budget" min="0" /></app-form-field>
          </div>
          <app-form-field label="Invite suppliers" [control]="form.controls.companyIds" hint="Choose one or more approved suppliers.">
            <select multiple formControlName="companyIds">@for (company of companies(); track company.id) { <option [value]="company.id">{{ company.name }}</option> }</select>
          </app-form-field>
          @if (formError()) { <p class="error" role="alert">{{ formError() }}</p> }
          <button [disabled]="saving()">{{ saving() ? 'Creating…' : 'Create request' }}</button>
        </form>

        <app-data-state [loading]="loading()" [error]="error()" [empty]="myRfqs().length === 0" emptyTitle="No requests yet" (retry)="loadData()">
          <section class="request-list"><h2>My requests</h2>
            @for (rfq of myRfqs(); track rfq.id) {
              <article class="request-card" [class.selected]="selectedRfq()?.id === rfq.id">
                <button class="request-title" type="button" (click)="selectRfq(rfq)"><span><strong>{{ rfq.title }}</strong><small>Needed by {{ rfq.neededBy }}</small></span><app-status-badge [status]="rfq.status" /></button>
                <p>{{ rfq.description }}</p>
              </article>
            }
          </section>
        </app-data-state>
        @if (selectedRfq(); as rfq) {
          <section class="quotes-section"><h2>Supplier quotes for {{ rfq.title }}</h2>
            @if (quotes().length === 0) { <p>No quotes have arrived yet.</p> }
            @for (quote of quotes(); track quote.id) {
              <article class="quote-card"><div><strong>{{ quote.company.name }}</strong><app-status-badge [status]="quote.status" /></div><p>{{ quote.total }} {{ quote.currency }} · valid until {{ quote.validUntil }}</p><p>{{ quote.terms }}</p>
                @if (rfq.status === 'open' && quote.status === 'submitted') { <button type="button" (click)="award(quote)">Accept quote</button><button type="button" (click)="reject(quote)">Reject</button> }
              </article>
            }
          </section>
        }
      } @else {
        <app-data-state [loading]="loading()" [error]="error()" [empty]="supplierRfqs().length === 0" emptyTitle="No requests for this company" (retry)="loadData()">
          <section><h2>Open requests for your company</h2>
            @for (rfq of supplierRfqs(); track rfq.id) {
              <article class="request-card"><h3>{{ rfq.title }}</h3><p>{{ rfq.description }}</p><p>Needed by {{ rfq.neededBy }} · Budget {{ rfq.budget ?? 'Not specified' }}</p>
                <form [formGroup]="quoteForm" (ngSubmit)="submitQuote(rfq)">
                  <app-form-field label="Total price" [control]="quoteForm.controls.total" [required]="true"><input type="number" min="0.01" step="0.01" formControlName="total" required /></app-form-field>
                  <app-form-field label="Quote valid until" [control]="quoteForm.controls.validUntil" [required]="true"><input type="date" formControlName="validUntil" [min]="today" required /></app-form-field>
                  <app-form-field label="Terms and delivery details" [control]="quoteForm.controls.terms" [required]="true"><textarea formControlName="terms" rows="3" maxlength="1000" required></textarea></app-form-field>
                  <button>Submit quote</button>
                </form>
              </article>
            }
          </section>
        </app-data-state>
      }
    </main>
  `,
  styles: `
    :host :is(h1,h2,h3) { color:var(--c-text); font-family:var(--font-heading); }
    :host :is(input,select,textarea) { border-color:var(--c-border); border-radius:var(--radius); background:var(--c-surface); color:var(--c-text); }
    :host :is(.rfq-form,.request-card,.quote-card) { border-color:var(--c-border); border-radius:var(--radius-lg); background:var(--c-surface); box-shadow:0 5px 18px rgb(36 27 36 / .08); }
    :host .rfq-page button:not(.request-title) { background:var(--c-accent); color:#fffaf4; }
    :host :is(h1,h2,h3) { font-family:var(--font-heading); color:var(--c-text); }
    :host :is(.rfq-form,.request-card,.quote-card) { background:var(--c-surface); border-radius:var(--radius-lg); box-shadow:0 5px 18px rgb(38 27 35 / .1); }
    :host { --radius:1rem; --shadow:0 5px 18px rgb(38 27 35 / .08); }
    :host :is(h1,h2,h3) { color:var(--c-text); font-family:var(--font-heading); }
    .rfq-form,.request-card,.quote-card { border-radius:var(--radius-lg); box-shadow:0 5px 18px rgb(38 27 35 / .08); }
    :host { display:block; background:var(--c-bg); color:var(--c-text); --c-bg:#faf5ee; --c-surface:#fffaf4; --c-text:#261b23; --c-muted:#62525d; --c-border:#e3d8d0; --c-accent:#60344e; --c-accent-soft:#f3e6ee; --c-on-accent:#fff7ec; }
    :host { display:block; } .rfq-page { width:min(100% - 2rem, 70rem); margin-inline:auto; padding-block:var(--space-5); }
    .role-panel,.form-row,.request-title,.quote-card>div { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:var(--space-3); }
    .role-panel { padding:var(--space-3); background:var(--c-bg); border-radius:var(--radius); }
    label { display:grid; gap:var(--space-1); } input,textarea,select { width:100%; box-sizing:border-box; padding:var(--space-2); border:1px solid var(--c-border); border-radius:var(--radius); background:var(--c-surface); color:var(--c-text); font:inherit; }
    .rfq-form,.request-card,.quote-card { margin-block:var(--space-3); padding:var(--space-4); border:1px solid var(--c-border); border-radius:var(--radius); background:var(--c-surface); }
    .request-title { width:100%; padding:0; border:0; background:none; color:var(--c-text); text-align:start; font:inherit; cursor:pointer; } .request-title span { display:grid; gap:var(--space-1); } small { color:var(--c-muted); }
    .selected { border-color:var(--c-accent); } button { margin:var(--space-1); padding:var(--space-2) var(--space-3); border:0; border-radius:var(--radius); background:var(--c-accent); color:white; font:inherit; cursor:pointer; } .error { color:var(--c-danger); }
    @media print { .rfq-form,.role-panel,button { display:none; } }
  `,
})
export class RfqBiddingPage {
  private readonly auth = inject(AuthService);
  private readonly rfqRepository = inject(RfqsRepository);
  private readonly quoteRepository = inject(QuotesRepository);
  private readonly companyRepository = inject(CompaniesRepository);
  private readonly formBuilder = inject(FormBuilder);
  private readonly notifications = inject(NotificationService);

  readonly today = new Date().toISOString().slice(0, 10);
  readonly view = signal<'customer' | 'supplier'>('customer');
  readonly companyId = signal('');
  readonly companies = signal<Company[]>([]);
  readonly rfqs = signal<Rfq[]>([]);
  readonly myRfqs = computed(() => this.rfqs().filter((rfq) => rfq.userId === this.auth.profile()?.uid));
  readonly supplierRfqs = computed(() => this.rfqs().filter((rfq) => rfq.status === 'open' && rfq.invitedCompanyIds.includes(this.companyId())));
  readonly selectedRfq = signal<Rfq | null>(null);
  readonly quotes = signal<Quote[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>('');
  readonly formError = signal('');
  readonly form = this.formBuilder.nonNullable.group({ title: ['', [Validators.required, Validators.maxLength(100)]], description: ['', [Validators.required, Validators.maxLength(1000)]], neededBy: ['', Validators.required], budget: [0, Validators.min(0)], companyIds: [[] as string[]] });
  readonly quoteForm = this.formBuilder.nonNullable.group({ total: [0, [Validators.required, Validators.min(0.01)]], validUntil: ['', Validators.required], terms: ['', [Validators.required, Validators.maxLength(1000)]] });

  constructor() { void this.loadData(); }
  setView(event: Event): void { this.view.set((event.target as HTMLSelectElement).value as 'customer' | 'supplier'); }
  setCompany(event: Event): void { this.companyId.set((event.target as HTMLSelectElement).value); }

  async loadData(): Promise<void> {
    this.loading.set(true); this.error.set('');
    try {
      await this.auth.whenReady();
      const [rfqs, companies] = await Promise.all([firstValueFrom(this.rfqRepository.list()), firstValueFrom(this.companyRepository.list({ status: 'approved' }))]);
      this.rfqs.set(rfqs); this.companies.set(companies);
      const ownCompany = companies.find((company) => company.ownerUserId === this.auth.profile()?.uid);
      if (ownCompany) this.companyId.set(ownCompany.id);
    } catch { this.error.set('Could not load requests. Please try again.'); }
    finally { this.loading.set(false); }
  }

  async createRfq(): Promise<void> {
    this.formError.set(''); if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const userId = this.auth.profile()?.uid; if (!userId) return;
    this.saving.set(true);
    try {
      const value = this.form.getRawValue();
      const created = await firstValueFrom(this.rfqRepository.create({ userId, title: value.title.trim(), description: value.description.trim(), items: [{ description: value.description.trim(), quantity: 1, mode: 'buy' }], budget: value.budget || undefined, neededBy: value.neededBy, invitedCompanyIds: value.companyIds, status: 'open' }));
      this.rfqs.update((items) => [created, ...items]); this.form.reset();
    } catch { this.formError.set('Could not create the request. Please try again.'); }
    finally { this.saving.set(false); }
  }

  async selectRfq(rfq: Rfq): Promise<void> {
    this.selectedRfq.set(rfq);
    try { this.quotes.set(await firstValueFrom(this.quoteRepository.list({ rfqId: rfq.id }))); }
    catch { this.formError.set('Could not load supplier quotes.'); }
  }

  async submitQuote(rfq: Rfq): Promise<void> {
    if (this.quoteForm.invalid) { this.quoteForm.markAllAsTouched(); return; }
    const company = this.companies().find((item) => item.id === this.companyId()); const userId = this.auth.profile()?.uid;
    if (!company || !userId) return;
    const value = this.quoteForm.getRawValue(); const total = Number(value.total);
    try {
      const quote = await firstValueFrom(this.quoteRepository.create({ rfqId: rfq.id, companyId: company.id, company: { name: company.name, logoUrl: company.logoUrl }, lines: [{ description: rfq.title, quantity: 1, unitPrice: total, total }], fees: [], total, currency: 'JOD', validUntil: value.validUntil, terms: value.terms.trim(), thread: [], status: 'submitted' }));
      if (rfq.userId !== userId) {
        await this.notifications.notify(rfq.userId, 'quote', 'New quote received', `A supplier sent a quote for ${rfq.title}.`, '/modules/rfq-bidding');
      }
      if (this.selectedRfq()?.id === rfq.id) this.quotes.update((items) => [...items, quote]);
      this.quoteForm.reset();
    } catch { this.formError.set('Could not submit this quote. Please try again.'); }
  }

  async award(quote: Quote): Promise<void> {
    const rfq = this.selectedRfq(); if (!rfq || rfq.status !== 'open') return;
    try {
      const quotes = await firstValueFrom(this.quoteRepository.list({ rfqId: rfq.id }));
      await Promise.all(quotes.map((item) => firstValueFrom(this.quoteRepository.update(item.id, { status: item.id === quote.id ? 'accepted' : 'rejected' }))));
      const updatedRfq = await firstValueFrom(this.rfqRepository.update(rfq.id, { status: 'awarded', awardedQuoteId: quote.id }));
      await notifyAwardedCompanies(this.notifications, quotes, this.companies(), quote.companyId, this.auth.profile()?.uid, rfq.title);
      this.selectedRfq.set(updatedRfq); await this.selectRfq(updatedRfq); await this.loadData();
    } catch { this.formError.set('Could not award this quote. Please try again.'); }
  }

  async reject(quote: Quote): Promise<void> {
    if (quote.status === 'rejected') return;
    try {
      await firstValueFrom(this.quoteRepository.update(quote.id, { status: 'rejected' }));
      this.quotes.update((items) => items.map((item) => item.id === quote.id ? { ...item, status: 'rejected' } : item));
      const company = this.companies().find((item) => item.id === quote.companyId);
      const ownerId = company?.ownerUserId;
      if (ownerId && ownerId !== this.auth.profile()?.uid) {
        await this.notifications.notify(ownerId, 'quote', 'Quote rejected', `Your quote for ${this.selectedRfq()?.title ?? 'a request'} was rejected.`, '/modules/rfq-bidding');
      }
    }
    catch { this.formError.set('Could not reject this quote. Please try again.'); }
  }
}
