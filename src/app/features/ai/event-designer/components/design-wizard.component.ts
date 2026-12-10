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
    <form (submit)="onFormSubmit($event)" novalidate>
      <p class="steps" aria-live="polite">Step {{ step() }} of {{ lastStep }} — {{ stepTitle() }}</p>

      @if (step() === 1) {
        <div [formGroup]="basics">
          @if (events().length > 0) {
            <app-form-field label="Event (optional)" hint="Pick one of your events to fill in this form.">
              <select formControlName="eventId" (change)="onEventChange()">
                <option value="">No event</option>
                @for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }
              </select>
            </app-form-field>
          }
          <app-form-field label="Event type">
            <select formControlName="eventType">
              @for (type of eventTypes; track type) { <option [value]="type">{{ type }}</option> }
            </select>
          </app-form-field>
          <app-form-field label="Guests" [control]="basics.controls.attendees" [required]="true">
            <input type="number" formControlName="attendees" min="1" inputmode="numeric" />
          </app-form-field>
          <app-form-field label="Start date" [control]="basics.controls.startDate" [required]="true" hint="Rented items are priced for the days between the two dates.">
            <input type="date" formControlName="startDate" />
          </app-form-field>
          <app-form-field label="End date (return day)" [control]="basics.controls.endDate" [required]="true">
            <input type="date" formControlName="endDate" />
          </app-form-field>
          @if (basics.touched && basics.errors?.['dateRange']) { <p class="problem" role="alert">The end date must be after the start date.</p> }
        </div>
      }

      @if (step() === 2) {
        <div [formGroup]="place">
          <app-form-field label="Area in square meters" [control]="place.controls.areaSquareMeters" hint="Type the area, or send a photo of the place below.">
            <input type="number" formControlName="areaSquareMeters" min="1" inputmode="decimal" />
          </app-form-field>
          <app-form-field label="Photo of the place" hint="A picture helps the AI to place the zones.">
            <input type="file" accept="image/*" (change)="onPhotoChange($event)" />
          </app-form-field>
          @if (photoError()) { <p class="problem" role="alert">{{ photoError() }}</p> }
          @if (place.controls.photo.value; as photo) { <p class="small">Photo: {{ photo.name }}</p> }
          @if (place.touched && place.errors?.['placeRequired']) { <p class="problem" role="alert">Enter the area or choose a photo.</p> }
        </div>
      }

      @if (step() === 3) {
        <div [formGroup]="taste">
          <app-form-field label="Style">
            <select formControlName="style">
              @for (style of styles; track style) { <option [value]="style">{{ style }}</option> }
            </select>
          </app-form-field>
          <app-form-field label="Budget (JOD)" [control]="taste.controls.budget" [required]="true">
            <input type="number" formControlName="budget" min="1" inputmode="decimal" />
          </app-form-field>
        </div>
      }

      <div class="buttons">
        @if (step() > 1) { <button type="button" class="secondary" (click)="onBackClick()" [disabled]="isBusy()">Back</button> }
        <button type="submit" [disabled]="isBusy()">{{ nextLabel() }}</button>
      </div>
    </form>
  `,
  styles: `
    .steps { font-weight: 600; margin-block-end: var(--space-3); }
    select, input[type='number'], input[type='date'] { inline-size: 100%; max-inline-size: 22rem; }
    .buttons { display: flex; gap: var(--space-2); }
    .secondary { background: transparent; color: var(--c-text); border: 1px solid var(--c-border); }
    .small { color: var(--c-muted); font-size: 0.9rem; }
    .problem { color: var(--c-danger); }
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
