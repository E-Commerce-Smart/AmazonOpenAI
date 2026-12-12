// Module #20   |   Owner: Alaa   |   URL: /ai/risk-planner
// Pick an event: get a table of risks with probability, impact and a contingency plan. "Save as notes" appends it to the event description.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { appendRiskNotes, riskLabel, sortRisks, type Risk } from './risk-planner.logic';
import { riskPrompt } from './risk-planner.prompt';

const LOAD_ERROR = 'We could not load your events. Please try again.';
const SAVE_ERROR = 'We could not save the plan. Please try again.';

@Component({
  selector: 'app-risk-planner-page',
  imports: [ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="AI risk and contingency planner" subtitle="See what can go wrong at your event and how to be ready." />

      @if (notice()) { <p class="ok" role="status">{{ notice() }}</p> }
      @if (noticeError()) { <p class="problem" role="alert">{{ noticeError() }}</p> }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="events().length === 0"
        emptyTitle="No events yet"
        emptyMessage="Create an event first, then plan its risks."
        (retry)="load()"
      >
        <form class="panel" [formGroup]="form" (ngSubmit)="analyze()" novalidate>
          <app-form-field label="Event" [control]="form.controls.eventId" [required]="true">
            <select [formControl]="form.controls.eventId" (change)="resetResult()">
              <option value="">Choose an event…</option>
              @for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }
            </select>
          </app-form-field>
          <button type="submit" class="primary" [disabled]="isAnalyzing()">{{ isAnalyzing() ? 'Planning…' : 'Find the risks' }}</button>
        </form>

        @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }

        @if (risks().length > 0) {
          <div class="panel">
            <h2>Risks, highest first</h2>
            <p class="muted">AI suggestion — check before you rely on it.</p>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Risk</th><th>Level</th><th>Probability</th><th>Impact</th><th>Plan</th></tr></thead>
                <tbody>
                  @for (risk of risks(); track $index) {
                    <tr>
                      <td>{{ risk.title }}</td>
                      <td><app-status-badge [status]="levelText(risk)" /></td>
                      <td>{{ risk.probability }}</td>
                      <td>{{ risk.impact }}</td>
                      <td>{{ risk.plan }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <button type="button" class="primary" (click)="askToSave.set(true)">Save as notes</button>
          </div>
        }
      </app-data-state>

      <app-confirm-dialog
        [open]="askToSave()"
        title="Save the plan in the event notes?"
        message="The plan is added at the end of the event description. Your existing text stays."
        confirmLabel="Save"
        (confirmed)="confirmSave()"
        (cancelled)="askToSave.set(false)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 64rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .panel { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-4); margin-block-end: var(--space-4); }
    .panel h2 { margin: 0 0 var(--space-2); font-size: var(--fs-xl); }
    button { border-radius: var(--radius-pill); font-weight: 600; padding: 0.45rem 1.1rem; }
    .table-wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius-lg); }
    table { inline-size: 100%; border-collapse: collapse; }
    th { background: var(--c-accent-soft); color: var(--c-muted); font-size: var(--fs-xs); text-transform: uppercase; letter-spacing: 0.05em; }
    th, td { text-align: start; padding: var(--space-3); border-block-end: 1px solid var(--c-border); vertical-align: top; }
    .muted { color: var(--c-muted); font-size: var(--fs-md); }
    .ok { color: var(--c-success); }
    .problem { color: var(--c-danger); }
    .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
  `,
})
export class RiskPlannerPage {
  private readonly route = inject(ActivatedRoute);
  private readonly ai = inject(AiGateway);
  private readonly auth = inject(AuthService);
  private readonly eventsRepository = inject(EventsRepository);

  readonly events = signal<EventPlan[]>([]);
  readonly risks = signal<Risk[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isAnalyzing = signal(false);
  readonly aiError = signal<string | null>(null);
  readonly askToSave = signal(false);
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

  levelText(risk: Risk): string {
    return riskLabel(risk);
  }

  resetResult(): void {
    this.risks.set([]);
    this.aiError.set(null);
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.auth.profile()?.id;
      this.events.set(userId ? ((await firstValueFrom(this.eventsRepository.list({ userId }))) ?? []) : []);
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
    this.risks.set([]);
    this.notice.set(null);
    try {
      const answer = await this.ai.runJson(riskPrompt, {
        name: event.name,
        type: event.type,
        startDate: event.startDate,
        city: event.location.city,
        attendees: event.attendees,
      });
      this.risks.set(sortRisks(answer.data.risks));
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Could not plan the risks.');
    } finally {
      this.isAnalyzing.set(false);
    }
  }

  async confirmSave(): Promise<void> {
    const event = this.selectedEvent();
    this.askToSave.set(false);
    if (!event || this.risks().length === 0) return;

    this.notice.set(null);
    this.noticeError.set(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const description = appendRiskNotes(event.description ?? '', this.risks(), today);
      await firstValueFrom(this.eventsRepository.update(event.id, { description }));
      this.events.update((list) => list.map((item) => (item.id === event.id ? { ...item, description } : item)));
      this.notice.set(`The risk plan was added to the notes of ${event.name}.`);
    } catch {
      this.noticeError.set(SAVE_ERROR);
    }
  }
}
