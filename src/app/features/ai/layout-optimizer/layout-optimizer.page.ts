// Module #17   |   Owner: Eyad   |   URL: /ai/layout-optimizer[?event=<id>|?venue=<id>]
// The user gives the room, the guests, the layout type, a stage and screens. The geometry and the safety checks are
// computed in code and drawn as a plan. The AI only explains the plan. The equipment of the layout is added to the
// checklist of an event only after the user confirms.
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AiError, AiGateway } from '@core/ai';
import { AuthService } from '@core/auth/auth.service';
import { quantity } from '@core/validation/validators';
import type { EventPlan } from '@data/models/event-plan.model';
import type { Venue } from '@data/models/venue.model';
import { ConfirmDialogComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { LayoutChecksComponent } from './components/layout-checks.component';
import { LayoutPlanComponent } from './components/layout-plan.component';
import {
  LAYOUT_TYPES,
  MAX_GUESTS,
  MAX_ROOM_SIDE,
  MAX_SCREENS,
  MIN_ROOM_SIDE,
  canSavePlan,
  labelOfLayout,
  planLayout,
  requirementsOf,
  roomFromArea,
  summaryOf,
  type LayoutPlan,
  type LayoutType,
} from './layout-optimizer.logic';
import { layoutOptimizerPrompt, type LayoutAnswer } from './layout-optimizer.prompt';
import { LayoutOptimizerService } from './layout-optimizer.service';

const OPTIONS_ERROR = 'We could not load your venues and events. You can still plan with a room size, but you cannot save yet.';
const EXPLAIN_ERROR_NOTE = 'The plan is ready, but the AI explanation is not available right now.';
const SAVE_ERROR = 'We could not save to the event. Please try again.';

@Component({
  selector: 'app-layout-optimizer-page',
  imports: [ReactiveFormsModule, ConfirmDialogComponent, FormFieldComponent, PageHeaderComponent, LayoutPlanComponent, LayoutChecksComponent],
  template: `
    <section class="page">
      <app-page-header title="AI Layout Optimizer" subtitle="Plan seating, stage and screens for a room, with safety checks." />

      @if (isLoadingOptions()) { <p role="status">Loading your venues and events…</p> }
      @if (optionsError()) {
        <p class="problem" role="alert">{{ optionsError() }} <button type="button" class="link" (click)="loadOptions()">Try again</button></p>
      }

      <form [formGroup]="form" (ngSubmit)="onPlanClick()" novalidate>
        @if (venues().length > 0) {
          <app-form-field label="Venue (optional)" hint="The room size is filled in from the venue's area.">
            <select formControlName="venueId">
              <option value="">No venue</option>
              @for (venue of venues(); track venue.id) { <option [value]="venue.id">{{ venue.name }} ({{ venue.areaSqm }} m²)</option> }
            </select>
          </app-form-field>
        }
        @if (events().length > 0) {
          <app-form-field label="Event (optional)" hint="Pick the event that gets the equipment list.">
            <select formControlName="eventId">
              <option value="">No event</option>
              @for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }
            </select>
          </app-form-field>
        }
        @if (isRoomEstimated()) { <p class="note">The room is estimated as a rectangle from the venue's area. Change the size if you know the real plan.</p> }

        <app-form-field label="Room width (m)" [control]="form.controls.width" [required]="true"><input type="number" formControlName="width" min="5" max="150" step="0.1" /></app-form-field>
        <app-form-field label="Room length (m)" [control]="form.controls.length" [required]="true"><input type="number" formControlName="length" min="5" max="150" step="0.1" /></app-form-field>
        <app-form-field label="Guests" [control]="form.controls.guests" [required]="true"><input type="number" formControlName="guests" min="1" max="5000" inputmode="numeric" /></app-form-field>

        <app-form-field label="Layout type">
          <select formControlName="layoutType">
            @for (type of layoutTypes; track type) { <option [value]="type">{{ labelOf(type) }}</option> }
          </select>
        </app-form-field>
        <label class="choice"><input type="checkbox" formControlName="hasStage" /> There is a stage</label>
        <app-form-field label="Number of screens" [control]="form.controls.screenCount"><input type="number" formControlName="screenCount" min="0" max="4" /></app-form-field>

        <button type="submit">{{ plan() ? 'Update the plan' : 'Plan the layout' }}</button>
      </form>

      @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }
      @if (savedMessage()) { <p class="saved" role="status">{{ savedMessage() }}</p> }

      @if (plan(); as current) {
        <section class="result" aria-live="polite">
          <h2>{{ labelOf(current.request.layoutType) }} layout</h2>
          <p>{{ current.numbers.seatsPlaced }} seats · {{ current.numbers.unitsPlaced }} {{ current.numbers.unitsPlaced === 1 ? 'unit' : 'units' }} · {{ current.numbers.rowsUsed }} row(s) · aisles {{ current.numbers.aisleWidth }} m</p>
          <app-layout-plan [plan]="current" />

          <h3>Checks</h3>
          <app-layout-checks [checks]="current.checks" />

          <h3>Explanation</h3>
          @if (isExplaining()) { <p role="status">The AI is writing the explanation…</p> }
          @if (explainNote()) { <p class="note" role="status">{{ explainNote() }} <button type="button" class="link" (click)="explain()">Try again</button></p> }
          @if (answer(); as explained) {
            <p>{{ explained.explanation }}</p>
            @if (explained.tips.length > 0) {
              <ul>@for (tip of explained.tips; track tip) { <li>{{ tip }}</li> }</ul>
            }
          }

          <p class="small">The numbers and the drawing come from simple rules of thumb. AI suggestion — check before you rely on it, and check the exits with the venue.</p>
          @if (selectedEvent()) {
            <button type="button" (click)="onSaveClick()" [disabled]="!canSave()">{{ isSaving() ? 'Saving…' : 'Add equipment to the event' }}</button>
            @if (!canSave() && !isSaving()) { <p class="problem" role="alert">Fix the problem marked above before you save.</p> }
          } @else {
            <p class="small">Choose an event above to add the equipment of this layout to its checklist.</p>
          }
        </section>
      }

      <app-confirm-dialog
        [open]="isConfirmOpen()"
        title="Add the equipment to the event?"
        message="The chairs, tables, stage and screens of this layout are added to the requirements of the event. Lines that are already there are not added twice."
        confirmLabel="Add to event"
        cancelLabel="Cancel"
        (confirmed)="saveToEvent()"
        (cancelled)="isConfirmOpen.set(false)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 56rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    select, input[type='number'] { inline-size: 100%; max-inline-size: 22rem; }
    .choice { display: inline-flex; gap: var(--space-1); margin-block-end: var(--space-3); }
    .result { border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface); padding: var(--space-3); margin-block-start: var(--space-3); }
    .result h2 { margin: 0 0 var(--space-2); font-size: 1.15rem; }
    .result h3 { margin: var(--space-3) 0 var(--space-1); font-size: 1rem; }
    .small, .note { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
    .saved { color: var(--c-success); }
    .link { background: none; border: 0; color: var(--c-accent); text-decoration: underline; cursor: pointer; padding: 0; }
  `,
})
export class LayoutOptimizerPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly gateway = inject(AiGateway);
  private readonly optimizer = inject(LayoutOptimizerService);

  readonly layoutTypes = LAYOUT_TYPES;
  readonly labelOf = labelOfLayout;

  readonly form = new FormGroup({
    venueId: new FormControl('', { nonNullable: true }),
    eventId: new FormControl('', { nonNullable: true }),
    width: new FormControl<number | null>(null, [Validators.required, Validators.min(MIN_ROOM_SIDE), Validators.max(MAX_ROOM_SIDE)]),
    length: new FormControl<number | null>(null, [Validators.required, Validators.min(MIN_ROOM_SIDE), Validators.max(MAX_ROOM_SIDE)]),
    guests: new FormControl<number | null>(null, [Validators.required, quantity(1, MAX_GUESTS)]),
    layoutType: new FormControl<LayoutType>('theatre', { nonNullable: true }),
    hasStage: new FormControl(true, { nonNullable: true }),
    screenCount: new FormControl<number | null>(0, [Validators.required, quantity(0, MAX_SCREENS)]),
  });

  readonly venues = signal<Venue[]>([]);
  readonly events = signal<EventPlan[]>([]);
  readonly isLoadingOptions = signal(true);
  readonly optionsError = signal('');
  private readonly selectedVenueId = signal('');
  private readonly selectedEventId = signal('');
  readonly selectedVenue = computed(() => this.venues().find((venue) => venue.id === this.selectedVenueId()) ?? null);
  readonly selectedEvent = computed(() => this.events().find((event) => event.id === this.selectedEventId()) ?? null);
  readonly isRoomEstimated = signal(false);

  readonly plan = signal<LayoutPlan | null>(null);
  readonly answer = signal<LayoutAnswer | null>(null);
  readonly isExplaining = signal(false);
  readonly explainNote = signal('');

  readonly isConfirmOpen = signal(false);
  readonly isSaving = signal(false);
  readonly saveError = signal('');
  readonly savedMessage = signal('');
  readonly canSave = computed(() => {
    const current = this.plan();
    return current !== null && canSavePlan(current) && this.selectedEvent() !== null && !this.isSaving();
  });

  constructor() {
    this.form.controls.venueId.valueChanges.pipe(takeUntilDestroyed()).subscribe((venueId) => this.chooseVenue(venueId));
    this.form.controls.eventId.valueChanges.pipe(takeUntilDestroyed()).subscribe((eventId) => this.chooseEvent(eventId));
    // Changing the layout type updates an existing plan at once.
    this.form.controls.layoutType.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.plan()) void this.onPlanClick();
    });
    void this.loadOptions();
  }

  async loadOptions(): Promise<void> {
    this.isLoadingOptions.set(true);
    this.optionsError.set('');
    try {
      const userId = this.auth.profile()?.id;
      this.venues.set(await this.optimizer.loadVenues());
      this.events.set(userId ? await this.optimizer.loadEvents(userId) : []);
      // Other pages link here with ?venue=<id> and ?event=<id>.
      const linkedVenueId = this.route.snapshot.queryParamMap.get('venue');
      const linkedEventId = this.route.snapshot.queryParamMap.get('event');
      if (linkedVenueId && this.venues().some((venue) => venue.id === linkedVenueId)) this.form.controls.venueId.setValue(linkedVenueId);
      if (linkedEventId && this.events().some((event) => event.id === linkedEventId)) this.form.controls.eventId.setValue(linkedEventId);
    } catch {
      this.optionsError.set(OPTIONS_ERROR);
    } finally {
      this.isLoadingOptions.set(false);
    }
  }

  /** Fills the room size from the area of the venue. */
  private chooseVenue(venueId: string): void {
    this.selectedVenueId.set(venueId);
    const venue = this.venues().find((item) => item.id === venueId);
    this.isRoomEstimated.set(venue !== undefined);
    if (!venue || !(venue.areaSqm > 0)) return;
    const room = roomFromArea(venue.areaSqm);
    this.form.patchValue({ width: room.width, length: room.length });
  }

  /** Fills the number of guests from the event, so the user does not type it twice. */
  private chooseEvent(eventId: string): void {
    this.selectedEventId.set(eventId);
    this.savedMessage.set('');
    const event = this.events().find((item) => item.id === eventId);
    if (event && event.attendees > 0) this.form.patchValue({ guests: event.attendees });
  }

  async onPlanClick(): Promise<void> {
    this.form.markAllAsTouched();
    const { width, length, guests, layoutType, hasStage, screenCount } = this.form.getRawValue();
    if (this.form.invalid || width === null || length === null || guests === null || screenCount === null) return;

    this.savedMessage.set('');
    this.saveError.set('');
    const venueMaxGuests = this.selectedVenue()?.capacity?.max ?? null;
    this.plan.set(planLayout({ layoutType, guests, room: { width, length }, hasStage, screenCount, venueMaxGuests }));
    await this.explain();
  }

  /** Asks the AI to explain the plan. If it fails, the plan stays and the user can try again. */
  async explain(): Promise<void> {
    const current = this.plan();
    if (!current || this.isExplaining()) return;

    this.isExplaining.set(true);
    this.explainNote.set('');
    this.answer.set(null);
    try {
      const result = await this.gateway.runJson(layoutOptimizerPrompt, summaryOf(current));
      this.answer.set(result.data);
    } catch (error) {
      this.explainNote.set(error instanceof AiError ? `${EXPLAIN_ERROR_NOTE} ${error.message}` : EXPLAIN_ERROR_NOTE);
    } finally {
      this.isExplaining.set(false);
    }
  }

  onSaveClick(): void {
    if (!this.canSave()) return;
    this.isConfirmOpen.set(true);
  }

  async saveToEvent(): Promise<void> {
    this.isConfirmOpen.set(false);
    const event = this.selectedEvent();
    const current = this.plan();
    if (!event || !current || !this.canSave()) return;

    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const saved = await this.optimizer.saveRequirements(event.id, requirementsOf(current, event.id));
      const skippedText = saved.skipped > 0 ? ` ${saved.skipped} line(s) were already there.` : '';
      this.savedMessage.set(`Added ${saved.added} line(s) to the requirements of "${event.name}".${skippedText}`);
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }
}
