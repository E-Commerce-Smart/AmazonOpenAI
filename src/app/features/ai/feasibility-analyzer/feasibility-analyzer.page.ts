// Module #16   |   Owner: Alaa   |   URL: /ai/feasibility-analyzer
// Pick an event: get a feasibility score, challenges, budget gaps and missing resources. Suggestions can become requirements.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import type { EventRequirement } from '@data/models/event-requirement.model';
import type { Product } from '@data/models/product.model';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { EventsRepository } from '@data/repositories/events.repository';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { buildEventFacts, buildRequirement, keepRealProducts, scoreLabel, type FeasibilitySuggestion } from './feasibility-analyzer.logic';
import { feasibilityPrompt, type FeasibilityOutput } from './feasibility-analyzer.prompt';

const LOAD_ERROR = 'We could not load your events or the catalog. Please try again.';
const ADD_ERROR = 'We could not add the requirement. Please try again.';

@Component({
  selector: 'app-feasibility-analyzer-page',
  imports: [ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header title="AI event feasibility analyzer" subtitle="Find challenges, budget limits and missing resources before you book." />

      @if (notice()) { <p class="ok" role="status">{{ notice() }}</p> }
      @if (noticeError()) { <p class="problem" role="alert">{{ noticeError() }}</p> }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="events().length === 0"
        emptyTitle="No events yet"
        emptyMessage="Create an event first, then come back to check it."
        (retry)="load()"
      >
        <form class="panel" [formGroup]="form" (ngSubmit)="analyze()" novalidate>
          <app-form-field label="Event" [control]="form.controls.eventId" [required]="true">
            <select [formControl]="form.controls.eventId" (change)="resetResult()">
              <option value="">Choose an event…</option>
              @for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }
            </select>
          </app-form-field>
          <button type="submit" class="primary" [disabled]="isAnalyzing()">{{ isAnalyzing() ? 'Analyzing…' : 'Check feasibility' }}</button>
        </form>

        @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }

        @if (result(); as report) {
          <div class="panel">
            <h2>Feasibility score: {{ report.score }} / 100</h2>
            <p><strong>{{ label(report.score) }}</strong></p>
            <p class="muted">AI suggestion — check before you rely on it.</p>
          </div>
          <div class="panel">
            <h3>Challenges</h3>
            <ul>@for (item of report.challenges; track $index) { <li>{{ item }}</li> } @empty { <li class="muted">None found.</li> }</ul>
            <h3>Budget gaps</h3>
            <ul>@for (item of report.budgetGaps; track $index) { <li>{{ item }}</li> } @empty { <li class="muted">None found.</li> }</ul>
            <h3>Missing resources</h3>
            <ul>@for (item of report.missing; track $index) { <li>{{ item }}</li> } @empty { <li class="muted">None found.</li> }</ul>
          </div>
          <div class="panel">
            <h3>Suggested fixes</h3>
            @for (suggestion of report.suggestions; track $index) {
              <article class="suggestion">
                <div>
                  <p><strong>{{ suggestion.quantity }} × {{ suggestion.label }}</strong> <span class="muted">({{ suggestion.category }}, {{ suggestion.priority }} priority)</span></p>
                  <p class="muted">{{ suggestion.reason }}</p>
                </div>
                <button type="button" (click)="suggestionToAdd.set(suggestion)">Add to requirements</button>
              </article>
            } @empty {
              <p class="muted">No suggestions.</p>
            }
          </div>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="suggestionToAdd() !== null"
        title="Add to your event requirements?"
        [message]="suggestionToAdd() ? suggestionToAdd()!.quantity + ' × ' + suggestionToAdd()!.label : ''"
        confirmLabel="Add"
        (confirmed)="confirmAdd()"
        (cancelled)="suggestionToAdd.set(null)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 60rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .panel { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-4); margin-block-end: var(--space-4); }
    .panel h2 { margin: 0 0 var(--space-2); font-size: var(--fs-xl); }
    button { border-radius: var(--radius-pill); font-weight: 600; padding: 0.45rem 1.1rem; }
    .suggestion { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-2); padding-block: var(--space-2); border-block-end: 1px solid var(--c-border); }
    .muted { color: var(--c-muted); font-size: var(--fs-md); }
    .ok { color: var(--c-success); }
    .problem { color: var(--c-danger); }
    .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
  `,
})
export class FeasibilityAnalyzerPage {
  private readonly route = inject(ActivatedRoute);
  private readonly ai = inject(AiGateway);
  private readonly auth = inject(AuthService);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly requirementsRepository = inject(EventRequirementsRepository);
  private readonly productsRepository = inject(ProductsRepository);

  readonly events = signal<EventPlan[]>([]);
  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isAnalyzing = signal(false);
  readonly aiError = signal<string | null>(null);
  readonly result = signal<FeasibilityOutput | null>(null);
  readonly suggestionToAdd = signal<FeasibilitySuggestion | null>(null);
  readonly notice = signal<string | null>(null);
  readonly noticeError = signal<string | null>(null);

  readonly form = new FormGroup({
    eventId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  readonly selectedEvent = computed(() => this.events().find((event) => event.id === this.form.controls.eventId.value) ?? null);

  constructor() {
    const eventFromLink = this.route.snapshot.queryParamMap.get('event');
    if (eventFromLink) this.form.controls.eventId.setValue(eventFromLink);
    void this.load();
  }

  label(score: number): string {
    return scoreLabel(score);
  }

  resetResult(): void {
    this.result.set(null);
    this.aiError.set(null);
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id;
      const [events, products] = await Promise.all([
        userId ? firstValueFrom(this.eventsRepository.list({ userId })) : Promise.resolve([] as EventPlan[]),
        firstValueFrom(this.productsRepository.list({ status: 'published' })),
      ]);
      this.events.set(events ?? []);
      this.products.set(products ?? []);
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  async analyze(): Promise<void> {
    const event = this.selectedEvent();
    if (this.form.invalid || !event) {
      this.form.markAllAsTouched();
      return;
    }

    this.isAnalyzing.set(true);
    this.aiError.set(null);
    this.result.set(null);
    try {
      const requirements = (await firstValueFrom(this.requirementsRepository.list({ eventId: event.id }))) ?? [];
      const catalog = this.products().map((product) => ({ id: product.id, name: product.name }));
      const answer = await this.ai.runJson(feasibilityPrompt, { event: buildEventFacts(event, requirements as EventRequirement[]), catalog });
      const productIds = new Set(this.products().map((product) => product.id));
      this.result.set({ ...answer.data, suggestions: keepRealProducts(answer.data.suggestions, productIds) });
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Could not check the event.');
    } finally {
      this.isAnalyzing.set(false);
    }
  }

  async confirmAdd(): Promise<void> {
    const suggestion = this.suggestionToAdd();
    const event = this.selectedEvent();
    this.suggestionToAdd.set(null);
    if (!suggestion || !event) return;

    this.notice.set(null);
    this.noticeError.set(null);
    const product = this.products().find((item) => item.id === suggestion.productId) ?? null;
    try {
      await firstValueFrom(this.requirementsRepository.create(buildRequirement(event.id, suggestion, product)));
      this.notice.set(`"${suggestion.label}" was added to the requirements of ${event.name}.`);
    } catch {
      this.noticeError.set(ADD_ERROR);
    }
  }
}
