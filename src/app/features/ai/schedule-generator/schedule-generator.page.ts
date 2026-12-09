// Module #13   |   Owner: Eyad   |   URL: /ai/schedule-generator[?event=<id>]
// The user gives the day, the sessions, the breaks and the speakers. The AI suggests the rows; the code puts them in
// order and removes overlaps. The user edits the table, and the schedule is saved on the event only after a confirmation.
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import { quantity } from '@core/validation/validators';
import type { EventPlan } from '@data/models/event-plan.model';
import { ConfirmDialogComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { ScheduleTableComponent, type RowChange } from './components/schedule-table.component';
import {
  MAX_ITEMS,
  capacityWarning,
  findProblems,
  fitToDay,
  newRow,
  speakersFrom,
  toMinutes,
  withIds,
  type DayWindow,
  type ScheduleItem,
} from './schedule-generator.logic';
import { scheduleGeneratorPrompt } from './schedule-generator.prompt';
import { ScheduleGeneratorService } from './schedule-generator.service';

const MIN_DAY_MINUTES = 30;
const EVENTS_ERROR = 'We could not load your events. You can still make a schedule, but you cannot save it yet.';
const SAVE_ERROR = 'We could not save the schedule. Please try again.';
const TIME_REQUIRED = Validators.required;

/** The day must end after it starts, with room for at least one short row. */
function dayWindowValidator(group: AbstractControl): ValidationErrors | null {
  const start = toMinutes(group.get('dayStart')?.value ?? '');
  const end = toMinutes(group.get('dayEnd')?.value ?? '');
  if (start === null || end === null) return null;
  return end - start >= MIN_DAY_MINUTES ? null : { dayTooShort: true };
}

@Component({
  selector: 'app-schedule-generator-page',
  imports: [ReactiveFormsModule, ConfirmDialogComponent, FormFieldComponent, PageHeaderComponent, ScheduleTableComponent],
  template: `
    <section class="page">
      <app-page-header title="AI Schedule Generator" subtitle="Plan the sessions, breaks and speakers of one day." />

      @if (isLoadingEvents()) { <p role="status">Loading your events…</p> }
      @if (eventsError()) {
        <p class="problem" role="alert">{{ eventsError() }} <button type="button" class="link" (click)="loadEvents()">Try again</button></p>
      }
      @if (!isLoadingEvents() && !eventsError() && events().length === 0) {
        <p class="note" role="status">You have no events yet. You can make a schedule, but to save it you first need to create an event.</p>
      }

      <form [formGroup]="form" (ngSubmit)="onGenerateClick()" novalidate>
        @if (events().length > 0) {
          <app-form-field label="Event" hint="Pick the event that gets this schedule.">
            <select formControlName="eventId">
              <option value="">No event</option>
              @for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }
            </select>
          </app-form-field>
        }

        <app-form-field label="Day starts" [control]="form.controls.dayStart" [required]="true"><input type="time" formControlName="dayStart" /></app-form-field>
        <app-form-field label="Day ends" [control]="form.controls.dayEnd" [required]="true"><input type="time" formControlName="dayEnd" /></app-form-field>
        @if (form.hasError('dayTooShort')) { <p class="problem" role="alert">The day must be at least 30 minutes long and end after it starts.</p> }

        <app-form-field label="Number of sessions" [control]="form.controls.sessionCount" [required]="true"><input type="number" formControlName="sessionCount" min="1" max="20" /></app-form-field>
        <app-form-field label="Minutes per session" [control]="form.controls.sessionMinutes" [required]="true"><input type="number" formControlName="sessionMinutes" min="15" max="240" /></app-form-field>
        <app-form-field label="Number of breaks" [control]="form.controls.breakCount" [required]="true"><input type="number" formControlName="breakCount" min="0" max="10" /></app-form-field>
        <app-form-field label="Minutes per break" [control]="form.controls.breakMinutes" [required]="true"><input type="number" formControlName="breakMinutes" min="5" max="120" /></app-form-field>

        <app-form-field label="Speakers (optional)" hint="One name per line, up to 20.">
          <textarea formControlName="speakersText" rows="3"></textarea>
        </app-form-field>

        @if (capacityNote()) { <p class="note" role="status">{{ capacityNote() }}</p> }
        <button type="submit" [disabled]="isGenerating()">{{ isGenerating() ? 'The AI is planning…' : hasSchedule() ? 'Regenerate' : 'Make my schedule' }}</button>
      </form>

      @if (aiError()) { <p class="problem" role="alert">{{ aiError() }}</p> }
      @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }
      @if (savedMessage()) { <p class="saved" role="status">{{ savedMessage() }}</p> }

      @if (hasSchedule()) {
        <section class="result" aria-live="polite">
          <h2>Suggested schedule</h2>
          @if (fixNote()) { <p class="note" role="status">{{ fixNote() }}</p> }
          <app-schedule-table [items]="items()" [problems]="problems()" (changed)="onRowChanged($event)" (removed)="onRowRemoved($event)" (added)="onRowAdded()" />

          @if (problems().length > 0) { <p class="problem" role="alert">Fix the rows marked in red before you save.</p> }
          @if (items().length === 0) { <p class="problem" role="alert">The schedule has no rows. Add a row or regenerate.</p> }

          <p class="small">AI suggestion — check before you rely on it. Nothing is saved until you confirm.</p>
          @if (selectedEvent()) {
            <button type="button" (click)="onSaveClick()" [disabled]="!canSave()">{{ isSaving() ? 'Saving…' : 'Save to event' }}</button>
          } @else {
            <p class="small">Choose an event above to save this schedule on it.</p>
          }
        </section>
      }

      <app-confirm-dialog
        [open]="isConfirmOpen()"
        title="Save this schedule?"
        [message]="confirmMessage()"
        confirmLabel="Save schedule"
        cancelLabel="Cancel"
        (confirmed)="saveSchedule()"
        (cancelled)="isConfirmOpen.set(false)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 56rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    select, input[type='number'], input[type='time'], textarea { inline-size: 100%; max-inline-size: 22rem; }
    .result { border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); padding: var(--space-3); margin-block-start: var(--space-3); overflow-x: auto; }
    .result h2 { margin: 0 0 var(--space-2); font-size: 1.15rem; }
    .small, .note { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
    .saved { color: var(--c-success); }
    .link { background: none; border: 0; color: var(--c-accent); text-decoration: underline; cursor: pointer; padding: 0; }
  `,
})
export class ScheduleGeneratorPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly gateway = inject(AiGateway);
  private readonly generator = inject(ScheduleGeneratorService);

  readonly form = new FormGroup(
    {
      eventId: new FormControl('', { nonNullable: true }),
      dayStart: new FormControl('09:00', { nonNullable: true, validators: [TIME_REQUIRED] }),
      dayEnd: new FormControl('17:00', { nonNullable: true, validators: [TIME_REQUIRED] }),
      sessionCount: new FormControl<number | null>(4, [Validators.required, quantity(1, 20)]),
      sessionMinutes: new FormControl<number | null>(45, [Validators.required, quantity(15, 240)]),
      breakCount: new FormControl<number | null>(2, [Validators.required, quantity(0, 10)]),
      breakMinutes: new FormControl<number | null>(15, [Validators.required, quantity(5, 120)]),
      speakersText: new FormControl('', { nonNullable: true }),
    },
    { validators: dayWindowValidator },
  );
  /** A hint that updates while the user types: do the wishes fit in the day? */
  private readonly formValue = signal(this.form.getRawValue());
  readonly capacityNote = computed(() => {
    const value = this.formValue();
    return capacityWarning(
      { sessionCount: value.sessionCount ?? 0, sessionMinutes: value.sessionMinutes ?? 0, breakCount: value.breakCount ?? 0, breakMinutes: value.breakMinutes ?? 0 },
      { dayStart: value.dayStart, dayEnd: value.dayEnd },
    );
  });

  readonly events = signal<EventPlan[]>([]);
  readonly isLoadingEvents = signal(true);
  readonly eventsError = signal('');
  private readonly selectedEventId = signal('');
  readonly selectedEvent = computed(() => this.events().find((event) => event.id === this.selectedEventId()) ?? null);

  readonly items = signal<ScheduleItem[]>([]);
  readonly hasSchedule = signal(false);
  /** The day of the schedule that is shown (the form may change while the table is open). */
  private readonly shownWindow = signal<DayWindow>({ dayStart: '09:00', dayEnd: '17:00' });
  readonly problems = computed(() => findProblems(this.items(), this.shownWindow()));
  readonly fixNote = signal('');
  private nextItemNumber = 1;

  readonly isGenerating = signal(false);
  readonly aiError = signal('');
  readonly isConfirmOpen = signal(false);
  readonly isSaving = signal(false);
  readonly saveError = signal('');
  readonly savedMessage = signal('');

  readonly canSave = computed(() => this.selectedEvent() !== null && this.items().length > 0 && this.problems().length === 0 && !this.isSaving());
  readonly confirmMessage = computed(() => {
    const existing = this.selectedEvent()?.schedule?.length ?? 0;
    return existing > 0 ? `The ${existing} rows already in this event's schedule will be replaced by this schedule.` : 'This schedule will be saved on the event.';
  });

  constructor() {
    this.form.controls.eventId.valueChanges.pipe(takeUntilDestroyed()).subscribe((eventId) => this.chooseEvent(eventId));
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.formValue.set(this.form.getRawValue()));
    void this.loadEvents();
  }

  async loadEvents(): Promise<void> {
    this.isLoadingEvents.set(true);
    this.eventsError.set('');
    try {
      const userId = this.auth.profile()?.id;
      this.events.set(userId ? await this.generator.loadEvents(userId) : []);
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

  private chooseEvent(eventId: string): void {
    this.selectedEventId.set(eventId);
    this.savedMessage.set('');
  }

  async onGenerateClick(): Promise<void> {
    this.form.markAllAsTouched();
    const value = this.form.getRawValue();
    const { sessionCount, sessionMinutes, breakCount, breakMinutes } = value;
    if (this.form.invalid || sessionCount === null || sessionMinutes === null || breakCount === null || breakMinutes === null || this.isGenerating()) return;

    const window = { dayStart: value.dayStart, dayEnd: value.dayEnd };
    this.isGenerating.set(true);
    this.aiError.set('');
    this.saveError.set('');
    this.savedMessage.set('');
    try {
      const event = this.selectedEvent();
      const input = {
        eventName: event?.name ?? 'Event',
        eventType: event?.type ?? 'other',
        ...window,
        sessionCount,
        sessionMinutes,
        breakCount,
        breakMinutes,
        speakers: speakersFrom(value.speakersText),
      };
      const answer = await this.gateway.runJson(scheduleGeneratorPrompt, input);
      const fitted = fitToDay(answer.data.items.slice(0, MAX_ITEMS), window);
      this.items.set(withIds(fitted.items, this.nextItemNumber));
      this.nextItemNumber += fitted.items.length;
      this.shownWindow.set(window);
      this.fixNote.set(this.noteAbout(fitted.movedCount, fitted.droppedCount));
      this.hasSchedule.set(true);
    } catch (error) {
      this.aiError.set(error instanceof AiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      this.isGenerating.set(false);
    }
  }

  /** Tells the user what the code changed in the answer of the AI. */
  private noteAbout(movedCount: number, droppedCount: number): string {
    const notes: string[] = [];
    if (movedCount > 0) notes.push(`${movedCount} row(s) were moved later so they do not overlap.`);
    if (droppedCount > 0) notes.push(`${droppedCount} row(s) were removed because they did not fit in the day.`);
    return notes.join(' ');
  }

  onRowChanged(change: RowChange): void {
    this.items.update((all) => all.map((item) => (item.id === change.itemId ? { ...item, ...change.changes } : item)));
  }

  onRowRemoved(itemId: string): void {
    this.items.update((all) => all.filter((item) => item.id !== itemId));
  }

  onRowAdded(): void {
    if (this.items().length >= MAX_ITEMS) return;
    const row = newRow(`item-${this.nextItemNumber++}`, this.items(), this.shownWindow());
    this.items.update((all) => [...all, row]);
  }

  onSaveClick(): void {
    if (!this.canSave()) return;
    this.isConfirmOpen.set(true);
  }

  async saveSchedule(): Promise<void> {
    this.isConfirmOpen.set(false);
    const event = this.selectedEvent();
    if (!event || !this.canSave()) return;

    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const updated = await this.generator.saveSchedule(event, this.items());
      this.events.update((all) => all.map((item) => (item.id === updated.id ? updated : item)));
      this.savedMessage.set('The schedule is saved on your event. It shows on the event page.');
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }
}
