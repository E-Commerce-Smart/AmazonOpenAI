// Module #5   |   Owner: Eyad   |   URL: /ai/budget-planner[?event=<id>]
// The user gives a budget, the AI suggests how to split it. Percentages and amounts are calculated in code.
// The budget is saved on the event only after the user confirms.
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import { quantity } from '@core/validation/validators';
import type { EventPlan } from '@data/models/event-plan.model';
import { ConfirmDialogComponent, FormFieldComponent, } from '@shared/ui';
import { BUDGET_CATEGORIES, addAmounts, cleanSplit, overspendWarnings, type BudgetCategory, type BudgetLine } from './budget-planner.logic';
import { budgetPlannerPrompt } from './budget-planner.prompt';
import { BudgetPlannerService } from './budget-planner.service';

const MAX_BUDGET = 10_000_000;
const MAX_ATTENDEES = 100_000;
const EVENTS_ERROR = 'We could not load your events. You can still plan a budget, but you cannot save it yet.';
const SAVE_ERROR = 'We could not save the budget. Please try again.';

const EVENT_TYPES: Array<EventPlan['type']> = ['wedding', 'conference', 'exhibition', 'birthday', 'graduation', 'corporate', 'other'];
const CURRENCIES: Array<EventPlan['budget']['currency']> = ['JOD', 'USD', 'EUR', 'SAR', 'AED'];

interface BudgetPlan {
  lines: BudgetLine[];
  warnings: string[];
  savings: string[];
  totalBudget: number;
  currency: EventPlan['budget']['currency'];
}

@Component({
  selector: 'app-budget-planner-page',
  imports: [DecimalPipe, ReactiveFormsModule, ConfirmDialogComponent, FormFieldComponent],
  template: `
    <section class="page">
      <header class="hero">
        <span class="badge">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9l-5.6 1.9L12 16.5l-1.9-5.6L4.5 9l5.6-1.4L12 2zm7 11l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13z" fill="currentColor" /></svg>
          AI powered
        </span>
        <h1>AI Budget Planner</h1>
        <p class="lead">Split your budget between venue, equipment, food, decor and photo.</p>
        <ul class="perks">
          <li>Percentages and amounts calculated for you</li>
          <li>Warnings when a category is too low</li>
          <li>Saved only after you confirm</li>
        </ul>
      </header>

      @if (isLoadingEvents()) { <p class="banner working" role="status"><span class="spinner" aria-hidden="true"></span>Loading your events…</p> }
      @if (eventsError()) {
        <p class="banner problem" role="alert">{{ eventsError() }} <button type="button" class="link" (click)="loadEvents()">Try again</button></p>
      }
      @if (!isLoadingEvents() && !eventsError() && events().length === 0) {
        <p class="banner note" role="status">You have no events yet. You can plan a budget, but to save it you first need to create an event.</p>
      }

      <form class="card" [formGroup]="form" (ngSubmit)="onPlanClick()" novalidate>
        @if (events().length > 0) {
          <app-form-field label="Event (optional)" hint="Pick an event to fill in the form and to save the budget on it.">
            <select formControlName="eventId">
              <option value="">No event</option>
              @for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }
            </select>
          </app-form-field>
        }

        <div class="grid">
        <app-form-field label="Total budget" [control]="form.controls.totalBudget" [required]="true">
          <input type="number" formControlName="totalBudget" min="1" inputmode="decimal" />
        </app-form-field>

        <app-form-field label="Currency">
          <select formControlName="currency">
            @for (currency of currencies; track currency) { <option [value]="currency">{{ currency }}</option> }
          </select>
        </app-form-field>

        <app-form-field label="Event type">
          <select formControlName="eventType">
            @for (type of eventTypes; track type) { <option [value]="type">{{ type }}</option> }
          </select>
        </app-form-field>

        <app-form-field label="Guests" [control]="form.controls.attendees" [required]="true">
          <input type="number" formControlName="attendees" min="1" inputmode="numeric" />
        </app-form-field>
        </div>

        <fieldset class="chips">
          <legend>What matters most? (optional)</legend>
          @for (category of categories; track category) {
            <label class="chip">
              <input type="checkbox" [checked]="priorities().includes(category)" (change)="togglePriority(category)" /> {{ category }}
            </label>
          }
        </fieldset>

        <button type="submit" class="primary" [disabled]="isPlanning()">{{ isPlanning() ? 'The AI is thinking…' : plan() ? 'Regenerate' : 'Plan my budget' }}</button>
      </form>

      @if (aiError()) { <p class="banner problem" role="alert">{{ aiError() }}</p> }
      @if (saveError()) { <p class="banner problem" role="alert">{{ saveError() }}</p> }
      @if (savedMessage()) { <p class="banner saved" role="status">{{ savedMessage() }}</p> }

      @if (plan(); as result) {
        <section class="result" aria-live="polite">
          <h2>Suggested split of {{ result.totalBudget | number: '1.0-2' }} {{ result.currency }}</h2>
          @for (line of result.lines; track line.category) {
            <div class="line">
              <div class="line-text">
                <strong>{{ line.category }}</strong>
                <span>{{ line.percent }} % · {{ line.amount | number: '1.2-2' }} {{ result.currency }}</span>
              </div>
              <div class="bar" role="img" [attr.aria-label]="line.category + ' ' + line.percent + ' percent'">
                <div class="bar-fill" [style.inline-size.%]="line.percent"></div>
              </div>
              @if (line.reason) { <small>{{ line.reason }}</small> }
            </div>
          }

          @if (result.warnings.length > 0) {
            <h3>Warnings</h3>
            <ul class="warnings">@for (warning of result.warnings; track warning) { <li>{{ warning }}</li> }</ul>
          }
          @if (result.savings.length > 0) {
            <h3>Ways to spend less</h3>
            <ul>@for (saving of result.savings; track saving) { <li>{{ saving }}</li> }</ul>
          }

          <p class="small">AI suggestion — check before you rely on it. Nothing is saved until you confirm.</p>
          @if (selectedEvent()) {
            <button type="button" class="primary" (click)="isConfirmOpen.set(true)" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Save as event budget' }}</button>
          } @else {
            <p class="small">Choose an event above to save this budget on it.</p>
          }
        </section>
      }

      <app-confirm-dialog
        [open]="isConfirmOpen()"
        title="Save this budget?"
        message="The budget of the event will be replaced by this split. Money you already marked as spent stays."
        confirmLabel="Save budget"
        cancelLabel="Cancel"
        (confirmed)="saveBudget()"
        (cancelled)="isConfirmOpen.set(false)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .hero {
      position: relative; overflow: hidden; margin-block-end: var(--space-4); padding: var(--space-5) var(--space-4);
      border-radius: var(--radius-lg); color: #fff8f0; box-shadow: var(--shadow);
      background: radial-gradient(circle at 90% 0%, rgb(244 190 130 / .35), transparent 55%), linear-gradient(135deg, #3a2230, #60344e);
    }
    .badge {
      display: inline-flex; align-items: center; gap: var(--space-1); padding: .25rem .7rem; border-radius: var(--radius-pill);
      background: rgb(244 190 130 / .18); color: var(--c-gold); font-size: var(--fs-xs); font-weight: 700; letter-spacing: .04em; text-transform: uppercase;
    }
    h1 { margin: var(--space-3) 0 var(--space-1); font-family: var(--font-heading); font-size: clamp(1.7rem, 4vw, 2.3rem); color: #fff8f0; }
    .lead { margin: 0; max-inline-size: 36rem; color: #ead9e1; font-size: var(--fs-lg); }
    .perks { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-3) 0 0; padding: 0; list-style: none; }
    .perks li { padding: .3rem .8rem; border: 1px solid rgb(244 190 130 / .4); border-radius: var(--radius-pill); font-size: var(--fs-sm); color: #ffe7cc; }
    .card { display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }
    .card .primary { justify-self: start; }
    .banner { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-3) 0 0; padding: var(--space-2) var(--space-3); border-radius: var(--radius); border: 1px solid var(--c-border); background: var(--c-surface); }
    .banner.problem { border-color: var(--c-danger); }
    .banner.saved { border-color: var(--c-success); }
    .spinner { inline-size: 1rem; block-size: 1rem; border: 2px solid var(--c-border); border-top-color: var(--c-accent); border-radius: 50%; animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
    .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: 0; padding: 0; border: 0; }
    .chips legend { padding: 0; margin-block-end: var(--space-1); font-weight: 600; color: var(--c-heading); }
    .chip { position: relative; display: inline-flex; align-items: center; padding: .45rem 1rem; border: 1px solid var(--c-border); border-radius: var(--radius-pill); background: var(--c-surface); cursor: pointer; text-transform: capitalize; transition: all var(--speed) var(--ease); }
    .chip:hover { border-color: var(--c-accent); }
    .chip input { position: absolute; inline-size: 1px; block-size: 1px; opacity: 0; }
    .chip:has(input:checked) { background: var(--c-accent); border-color: var(--c-accent); color: #fff; }
    .chip:has(input:focus-visible) { outline: 2px solid var(--c-gold); outline-offset: 2px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: var(--space-3); }
    select, input[type='number'] { inline-size: 100%; max-inline-size: 22rem; }
    .result { margin-block-start: var(--space-4); padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }
    .result h2 { margin: 0 0 var(--space-3); font-family: var(--font-heading); font-size: var(--fs-lg); color: var(--c-heading); }
    .result h3 { margin: var(--space-4) 0 var(--space-1); font-family: var(--font-heading); font-size: var(--fs-lg); color: var(--c-heading); }
    .line { margin-block-end: var(--space-3); padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface-2); }
    .line-text { display: flex; justify-content: space-between; gap: var(--space-2); }
    .line-text span { color: var(--c-accent); font-weight: 600; }
    .bar { block-size: 0.6rem; border-radius: var(--radius-pill); background: var(--c-border); overflow: hidden; margin-block: var(--space-1); }
    .bar-fill { block-size: 100%; border-radius: var(--radius-pill); background: linear-gradient(90deg, var(--c-accent), var(--c-gold)); }
    .warnings { color: var(--c-danger); }
    .small { color: var(--c-muted); font-size: var(--fs-md); }
    .note { color: var(--c-muted); }
    .problem { color: var(--c-danger); }
    .saved { color: var(--c-success); }
    .link { background: none; border: 0; color: var(--c-accent); text-decoration: underline; cursor: pointer; padding: 0; }
  `,
})
export class BudgetPlannerPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly gateway = inject(AiGateway);
  private readonly planner = inject(BudgetPlannerService);

  readonly categories = BUDGET_CATEGORIES;
  readonly eventTypes = EVENT_TYPES;
  readonly currencies = CURRENCIES;

  readonly form = new FormGroup({
    eventId: new FormControl('', { nonNullable: true }),
    totalBudget: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(MAX_BUDGET)]),
    currency: new FormControl<EventPlan['budget']['currency']>('JOD', { nonNullable: true }),
    eventType: new FormControl<EventPlan['type']>('other', { nonNullable: true }),
    attendees: new FormControl<number | null>(null, [Validators.required, quantity(1, MAX_ATTENDEES)]),
  });
  readonly priorities = signal<BudgetCategory[]>([]);

  readonly events = signal<EventPlan[]>([]);
  readonly isLoadingEvents = signal(true);
  readonly eventsError = signal('');
  private readonly selectedEventId = signal('');
  readonly selectedEvent = computed(() => this.events().find((event) => event.id === this.selectedEventId()) ?? null);

  readonly plan = signal<BudgetPlan | null>(null);
  readonly isPlanning = signal(false);
  readonly aiError = signal('');

  readonly isConfirmOpen = signal(false);
  readonly isSaving = signal(false);
  readonly saveError = signal('');
  readonly savedMessage = signal('');

  constructor() {
    this.form.controls.eventId.valueChanges.pipe(takeUntilDestroyed()).subscribe((eventId) => this.chooseEvent(eventId));
    void this.loadEvents();
  }

  async loadEvents(): Promise<void> {
    this.isLoadingEvents.set(true);
    this.eventsError.set('');
    try {
      const userId = this.auth.profile()?.id;
      this.events.set(userId ? await this.planner.loadEvents(userId) : []);
      // Other pages link here with ?event=<id>.
      const linkedEventId = this.route.snapshot.queryParamMap.get('event');
      if (linkedEventId && this.events().some((event) => event.id === linkedEventId)) {
        this.form.controls.eventId.setValue(linkedEventId);
      }
    } catch {
      this.eventsError.set(EVENTS_ERROR);
    } finally {
      this.isLoadingEvents.set(false);
    }
  }

  togglePriority(category: BudgetCategory): void {
    this.priorities.update((chosen) => (chosen.includes(category) ? chosen.filter((item) => item !== category) : [...chosen, category]));
  }

  /** Fills the form from the chosen event, so the user does not type it twice. */
  private chooseEvent(eventId: string): void {
    this.selectedEventId.set(eventId);
    this.plan.set(null);
    this.savedMessage.set('');
    const event = this.events().find((item) => item.id === eventId);
    if (!event) return;
    this.form.patchValue({
      totalBudget: event.budget?.total > 0 ? event.budget.total : null,
      currency: event.budget?.currency ?? 'JOD',
      eventType: event.type,
      attendees: event.attendees > 0 ? event.attendees : null,
    });
  }

  async onPlanClick(): Promise<void> {
    this.form.markAllAsTouched();
    const { totalBudget, attendees, currency, eventType } = this.form.getRawValue();
    if (this.form.invalid || totalBudget === null || attendees === null || this.isPlanning()) return;

    this.isPlanning.set(true);
    this.aiError.set('');
    this.savedMessage.set('');
    try {
      const input = { totalBudget, currency, eventType, attendees, priorities: this.priorities() };
      const answer = await this.gateway.runJson(budgetPlannerPrompt, input);
      const lines = addAmounts(cleanSplit(answer.data.split), totalBudget);
      const alreadyPlanned = this.selectedEvent()?.budget?.allocations ?? [];
      const ownWarnings = overspendWarnings(lines, alreadyPlanned, totalBudget, currency);
      this.plan.set({ lines, warnings: [...ownWarnings, ...answer.data.warnings], savings: answer.data.savings, totalBudget, currency });
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.isPlanning.set(false);
    }
  }

  async saveBudget(): Promise<void> {
    this.isConfirmOpen.set(false);
    const event = this.selectedEvent();
    const result = this.plan();
    if (!event || !result || this.isSaving()) return;

    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const updated = await this.planner.saveBudget(event, result.lines, result.totalBudget, result.currency);
      this.events.update((all) => all.map((item) => (item.id === updated.id ? updated : item)));
      this.savedMessage.set('The budget is saved on your event.');
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }
}
