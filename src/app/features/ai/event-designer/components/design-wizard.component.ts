// Module #1 AI Event Designer — the 3-step form: basics, place, style and budget.
import { Component, effect, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators, type AbstractControl, type ValidationErrors } from '@angular/forms';
import { addDays } from '@core/rental-engine';
import { dateRange, futureDate, quantity } from '@core/validation/validators';
import type { EventPlan } from '@data/models/event-plan.model';
import { FormFieldComponent } from '@shared/ui';

/** Everything the person typed, checked and ready to send. */
export interface DesignRequest {
  eventId: string;
  eventType: EventPlan['type'];
  attendees: number;
  startDate: string;
  endDate: string;
  areaSquareMeters: number | null;
  photo: File | null;
  style: string;
  budget: number;
}

const EVENT_TYPES: Array<EventPlan['type']> = ['wedding', 'conference', 'exhibition', 'birthday', 'graduation', 'corporate', 'other'];
const STYLES = ['Modern', 'Classic', 'Rustic', 'Minimal', 'Luxury', 'Traditional', 'Colorful'];
const STEP_TITLES = ['Basics', 'The place', 'Style and budget'];
const LAST_STEP = STEP_TITLES.length;
const MAX_ATTENDEES = 100_000;
const MAX_AREA = 1_000_000;
const MAX_BUDGET = 10_000_000;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const DATE_LENGTH = 10;

/** The place step needs the area or a photo (one of them is enough). */
function areaOrPhoto(group: AbstractControl): ValidationErrors | null {
  const hasArea = group.get('areaSquareMeters')?.value !== null && group.get('areaSquareMeters')?.value !== '';
  const hasPhoto = group.get('photo')?.value !== null;
  return hasArea || hasPhoto ? null : { placeRequired: true };
}

@Component({
  selector: 'app-design-wizard',
  imports: [ReactiveFormsModule, FormFieldComponent],
  template: `
    <form class="card" (submit)="onFormSubmit($event)" novalidate>
      <ol class="steps" aria-label="Progress">
        @for (title of stepTitles; track title; let index = $index) {
          <li [class.done]="step() > index + 1" [class.current]="step() === index + 1" [attr.aria-current]="step() === index + 1 ? 'step' : null">
            <span class="dot">@if (step() > index + 1) { ✓ } @else { {{ index + 1 }} }</span>
            <span class="name">{{ title }}</span>
          </li>
        }
      </ol>
      <p class="eyebrow" aria-live="polite">Step {{ step() }} of {{ lastStep }} — {{ stepTitle() }}</p>

      @if (step() === 1) {
        <div [formGroup]="basics">
          <h2>What are we celebrating?</h2>
          @if (events().length > 0) {
            <app-form-field label="Event (optional)" hint="Pick one of your events to fill in this form.">
              <select formControlName="eventId" (change)="onEventChange()">
                <option value="">No event</option>
                @for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }
              </select>
            </app-form-field>
          }
          <fieldset class="chips">
            <legend>Event type</legend>
            @for (type of eventTypes; track type) {
              <label class="chip"><input type="radio" formControlName="eventType" [value]="type" /><span>{{ type }}</span></label>
            }
          </fieldset>
          <div class="grid">
            <app-form-field label="Guests" [control]="basics.controls.attendees" [required]="true">
              <input type="number" formControlName="attendees" min="1" inputmode="numeric" placeholder="e.g. 150" />
            </app-form-field>
            <app-form-field label="Start date" [control]="basics.controls.startDate" [required]="true" hint="Rented items are priced for the days between the two dates.">
              <input type="date" formControlName="startDate" />
            </app-form-field>
            <app-form-field label="End date (return day)" [control]="basics.controls.endDate" [required]="true">
              <input type="date" formControlName="endDate" />
            </app-form-field>
          </div>
          @if (basics.touched && basics.errors?.['dateRange']) { <p class="problem" role="alert">The end date must be after the start date.</p> }
        </div>
      }

      @if (step() === 2) {
        <div [formGroup]="place">
          <h2>Tell us about the place</h2>
          <app-form-field label="Area in square meters" [control]="place.controls.areaSquareMeters" hint="Type the area, or send a photo of the place below.">
            <input type="number" formControlName="areaSquareMeters" min="1" inputmode="decimal" placeholder="e.g. 250" />
          </app-form-field>
          <p class="or"><span>or</span></p>
          <label class="drop" [class.has-file]="place.controls.photo.value">
            <input class="visually-hidden" type="file" accept="image/*" (change)="onPhotoChange($event)" />
            <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M9 4l-1.8 2H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V8a2 2 0 00-2-2h-3.2L15 4H9zm3 5a4.5 4.5 0 110 9 4.5 4.5 0 010-9zm0 2a2.5 2.5 0 100 5 2.5 2.5 0 000-5z" fill="currentColor" /></svg>
            @if (place.controls.photo.value; as photo) {
              <strong>Photo: {{ photo.name }}</strong>
              <span>Click to choose another picture</span>
            } @else {
              <strong>Upload a photo of the place</strong>
              <span>A picture helps the AI to place the zones. JPG or PNG, up to 10 MB.</span>
            }
          </label>
          @if (photoError()) { <p class="problem" role="alert">{{ photoError() }}</p> }
          @if (place.touched && place.errors?.['placeRequired']) { <p class="problem" role="alert">Enter the area or choose a photo.</p> }
        </div>
      }

      @if (step() === 3) {
        <div [formGroup]="taste">
          <h2>Pick a style and a budget</h2>
          <fieldset class="chips">
            <legend>Style</legend>
            @for (style of styles; track style) {
              <label class="chip"><input type="radio" formControlName="style" [value]="style" /><span>{{ style }}</span></label>
            }
          </fieldset>
          <app-form-field label="Budget (JOD)" [control]="taste.controls.budget" [required]="true">
            <input type="number" formControlName="budget" min="1" inputmode="decimal" placeholder="e.g. 3000" />
          </app-form-field>
        </div>
      }

      <div class="buttons">
        @if (step() > 1) { <button type="button" class="secondary" (click)="onBackClick()" [disabled]="isBusy()">Back</button> }
        <button type="submit" class="primary" [disabled]="isBusy()">{{ nextLabel() }}</button>
      </div>
    </form>
  `,
  styles: `
    .card { padding: var(--space-4); border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); }
    h2 { margin: 0 0 var(--space-3); font-family: var(--font-heading); font-size: var(--fs-lg); color: var(--c-heading); }
    .steps { display: flex; align-items: center; margin: 0 0 var(--space-3); padding: 0; list-style: none; }
    .steps li { display: flex; flex: 1; align-items: center; gap: var(--space-2); color: var(--c-muted); font-size: var(--fs-sm); font-weight: 600; }
    .steps li:not(:last-child)::after { content: ''; flex: 1; block-size: 2px; margin-inline: var(--space-2); border-radius: var(--radius-sm); background: var(--c-border); }
    .steps li:last-child { flex: 0 0 auto; }
    .steps li.done::after { background: var(--c-accent); }
    .dot { display: grid; place-items: center; inline-size: 2rem; block-size: 2rem; border: 2px solid var(--c-border); border-radius: 50%; background: var(--c-surface); font-weight: 700; flex: none; }
    .steps li.current { color: var(--c-heading); }
    .steps li.current .dot { border-color: var(--c-accent); background: var(--c-accent); color: var(--c-on-accent); box-shadow: 0 0 0 4px var(--c-accent-soft); }
    .steps li.done .dot { border-color: var(--c-accent); background: var(--c-accent-soft); color: var(--c-accent); }
    .eyebrow { margin: 0 0 var(--space-2); color: var(--c-muted); font-size: var(--fs-sm); letter-spacing: .06em; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); column-gap: var(--space-3); }
    input[type='number'], input[type='date'], select { inline-size: 100%; block-size: 2.9rem; }
    .chips { margin: 0 0 var(--space-3); padding: 0; border: 0; display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .chips legend { margin-block-end: var(--space-2); padding: 0; font-weight: 600; font-size: var(--fs-md); }
    .chip { cursor: pointer; }
    .chip input { position: absolute; opacity: 0; pointer-events: none; }
    .chip span { display: inline-block; padding: .45rem 1rem; border: 1px solid var(--c-border); border-radius: var(--radius-pill); background: var(--c-surface); text-transform: capitalize; transition: all var(--speed) var(--ease); }
    .chip:hover span { border-color: var(--c-accent-tint); background: var(--c-accent-soft); }
    .chip input:checked + span { border-color: var(--c-accent); background: var(--c-accent); color: var(--c-on-accent); box-shadow: var(--shadow); }
    .chip input:focus-visible + span { outline: 3px solid var(--c-accent-tint); outline-offset: 2px; }
    .or { display: flex; align-items: center; gap: var(--space-2); margin: 0 0 var(--space-3); color: var(--c-muted); font-size: var(--fs-sm); text-transform: uppercase; }
    .or::before, .or::after { content: ''; flex: 1; block-size: 1px; background: var(--c-border); }
    .drop { display: grid; justify-items: center; gap: var(--space-1); padding: var(--space-4); border: 2px dashed var(--c-accent-tint); border-radius: var(--radius-lg); background: var(--c-accent-soft); color: var(--c-accent); text-align: center; cursor: pointer; transition: all var(--speed) var(--ease); }
    .drop:hover, .drop:focus-within { border-color: var(--c-accent); background: var(--c-surface-2); }
    .drop.has-file { border-style: solid; }
    .drop span { color: var(--c-muted); font-size: var(--fs-sm); }
    .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
    .buttons { display: flex; justify-content: flex-end; gap: var(--space-2); margin-block-start: var(--space-4); }
    .secondary { background: transparent; }
    .problem { margin: var(--space-2) 0 0; color: var(--c-danger); }
    @media (max-width: 34rem) { .steps .name { display: none; } .card { padding: var(--space-3); } }
  `,
})
export class DesignWizardComponent {
  readonly events = input<EventPlan[]>([]);
  /** An event id from the link (?event=<id>) to fill in the form with. */
  readonly preselectedEventId = input('');
  readonly isBusy = input(false);
  readonly submitted = output<DesignRequest>();

  readonly eventTypes = EVENT_TYPES;
  readonly styles = STYLES;
  readonly lastStep = LAST_STEP;
  readonly stepTitles = STEP_TITLES;

  readonly step = signal(1);
  readonly photoError = signal('');

  readonly basics = new FormGroup(
    {
      eventId: new FormControl('', { nonNullable: true }),
      eventType: new FormControl<EventPlan['type']>('wedding', { nonNullable: true }),
      attendees: new FormControl<number | null>(null, [Validators.required, quantity(1, MAX_ATTENDEES)]),
      startDate: new FormControl('', { nonNullable: true, validators: [Validators.required, futureDate] }),
      endDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: dateRange('startDate', 'endDate') },
  );
  readonly place = new FormGroup(
    {
      areaSquareMeters: new FormControl<number | null>(null, [Validators.min(1), Validators.max(MAX_AREA)]),
      photo: new FormControl<File | null>(null),
    },
    { validators: areaOrPhoto },
  );
  readonly taste = new FormGroup({
    style: new FormControl(STYLES[0], { nonNullable: true }),
    budget: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(MAX_BUDGET)]),
  });

  private hasUsedPreselection = false;

  constructor() {
    effect(() => {
      const eventId = this.preselectedEventId();
      if (this.hasUsedPreselection || !eventId || !this.events().some((event) => event.id === eventId)) return;
      this.hasUsedPreselection = true;
      this.basics.controls.eventId.setValue(eventId);
      this.onEventChange();
    });
  }

  stepTitle(): string {
    return STEP_TITLES[this.step() - 1];
  }

  nextLabel(): string {
    if (this.step() < LAST_STEP) return 'Next';
    return this.isBusy() ? 'The AI is thinking…' : 'Design my event';
  }

  /** Fills the form from the chosen event, so the person does not type it twice. */
  onEventChange(): void {
    const event = this.events().find((item) => item.id === this.basics.controls.eventId.value);
    if (!event) return;
    const startDate = event.startDate.slice(0, DATE_LENGTH);
    const eventEnd = event.endDate.slice(0, DATE_LENGTH);
    this.basics.patchValue({
      eventType: event.type,
      attendees: event.attendees > 0 ? event.attendees : null,
      startDate,
      // The return day must come after the start day, so a one-day event gets one more day.
      endDate: eventEnd > startDate ? eventEnd : addDays(startDate, 1),
    });
    if (event.budget?.total > 0) this.taste.controls.budget.setValue(event.budget.total);
  }

  onPhotoChange(changeEvent: Event): void {
    const file = (changeEvent.target as HTMLInputElement).files?.[0] ?? null;
    this.photoError.set('');
    if (file && !file.type.startsWith('image/')) return this.rejectPhoto('Please choose a picture file.');
    if (file && file.size > MAX_PHOTO_BYTES) return this.rejectPhoto('This picture is too big. Choose one under 10 MB.');
    this.place.controls.photo.setValue(file);
    this.place.markAsTouched();
  }

  private rejectPhoto(message: string): void {
    this.photoError.set(message);
    this.place.controls.photo.setValue(null);
  }

  onBackClick(): void {
    this.step.update((current) => Math.max(1, current - 1));
  }

  /** The form has no [formGroup] (every step has its own), so Angular's ngSubmit does not exist here: stop the browser's own submit, which would reload the page. */
  onFormSubmit(submitEvent: Event): void {
    submitEvent.preventDefault();
    this.onNextClick();
  }

  onNextClick(): void {
    const currentGroup = this.groupOfStep();
    currentGroup.markAllAsTouched();
    if (currentGroup.invalid) return;
    if (this.step() < LAST_STEP) {
      this.step.update((current) => current + 1);
      return;
    }
    this.submit();
  }

  private groupOfStep(): FormGroup {
    if (this.step() === 1) return this.basics;
    return this.step() === 2 ? this.place : this.taste;
  }

  private submit(): void {
    const { eventId, eventType, attendees, startDate, endDate } = this.basics.getRawValue();
    const { areaSquareMeters, photo } = this.place.getRawValue();
    const { style, budget } = this.taste.getRawValue();
    if (attendees === null || budget === null || this.isBusy()) return;
    this.submitted.emit({ eventId, eventType, attendees, startDate, endDate, areaSquareMeters, photo, style, budget });
  }
}
