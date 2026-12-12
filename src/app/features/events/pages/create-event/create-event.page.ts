import { EventPhotoUploadComponent } from '../../components/event-photo-upload.component';
// Page #26 | Owner: Raghad | URL: /events/new
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { futureDate, quantity } from '@core/validation/validators';
import { EventsRepository } from '@data/repositories/events.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { DataStateComponent, FormFieldComponent } from '@shared/ui';
import { budgetPerGuest, createEventPayload, type EventType } from './create-event.logic';

const SAVE_ERROR = 'We could not create the event. Please try again.';
const MAX_ATTENDEES = 100_000;

@Component({
  selector: 'app-create-event-page',
  imports: [EventPhotoUploadComponent, ReactiveFormsModule, AiSlot, DataStateComponent, FormFieldComponent],
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section class="page">
      <header class="intro">
        <p class="eyebrow">PLAN AN EVENT</p>
        <h1>What are you celebrating?</h1>
      </header>
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="false" (retry)="retry()">
        <div class="layout">
        <div class="event-card">
          <form [formGroup]="form" (ngSubmit)="save()" novalidate>
            <section class="form-section" aria-labelledby="details-heading">
              <div class="section-heading">
                <span class="section-number" aria-hidden="true">01</span>
                <div><h3 id="details-heading">Event details</h3><p>Tell us what you’re celebrating.</p></div>
              </div>
              <div class="field-grid">
                <app-form-field class="field-wide" label="Event name" [control]="form.controls.name" [required]="true"><input [formControl]="form.controls.name" autocomplete="off" placeholder="e.g. Lina & Omar’s wedding" /></app-form-field>
                <app-form-field label="Event type" [control]="form.controls.type" [required]="true">
                  <select [formControl]="form.controls.type"><option value="wedding">Wedding</option><option value="conference">Conference</option><option value="birthday">Birthday</option><option value="exhibition">Exhibition</option><option value="other">Other</option></select>
                </app-form-field>
                <app-form-field label="Event date" [control]="form.controls.date" [required]="true"><input type="date" [formControl]="form.controls.date" [min]="today" /></app-form-field>
                <app-form-field label="Venue name" [control]="form.controls.venueName" [required]="true"><input [formControl]="form.controls.venueName" autocomplete="organization" placeholder="Where will it happen?" /></app-form-field>
                <app-form-field label="City" [control]="form.controls.city" [required]="true"><input [formControl]="form.controls.city" autocomplete="address-level2" placeholder="e.g. Amman" /></app-form-field>
                <app-form-field class="field-wide" label="Venue address" [control]="form.controls.address" [required]="true"><input [formControl]="form.controls.address" autocomplete="street-address" placeholder="Street, building or area" /></app-form-field>
              </div>
            </section>

            <section class="form-section" aria-labelledby="guests-heading">
              <div class="section-heading">
                <span class="section-number" aria-hidden="true">02</span>
                <div><h3 id="guests-heading">Guests &amp; budget</h3><p>A starting estimate helps you plan with confidence.</p></div>
              </div>
              <div class="field-grid budget-grid">
                <app-form-field label="Expected guests" [control]="form.controls.attendees" [required]="true"><input type="number" min="1" [max]="maxAttendees" [formControl]="form.controls.attendees" /></app-form-field>
                <div class="budget-field">
                  <app-form-field label="Estimated budget (JOD)" [control]="form.controls.budget" [required]="true"><input type="number" min="0" [formControl]="form.controls.budget" /></app-form-field>
                  @if (perGuestBudget() !== null) { <p class="hint">Around {{ perGuestBudget() }} JOD per guest</p> }
                </div>
                <div class="budget-ai"><span class="budget-ai-text"><span aria-hidden="true">✧</span> Not sure what to budget? Let AI suggest a split.</span><app-ai-slot feature="budget-planner" label="Plan my budget with AI" /></div>
              </div>
            </section>

            <section class="form-section last-section" aria-labelledby="notes-heading">
              <div class="section-heading">
                <span class="section-number" aria-hidden="true">03</span>
                <div><h3 id="notes-heading">A few more details</h3><p>Share the vision and any helpful references.</p></div>
              </div>
              <div class="field-grid">
                <app-form-field class="field-wide" label="Description" [control]="form.controls.description" [required]="true"><textarea [formControl]="form.controls.description" rows="4" placeholder="What should your guests remember most?" maxlength="1000"></textarea></app-form-field>
                <div class="field-wide"><app-event-photo-upload [value]="form.controls.venuePhotoUrl.value" [disabled]="isSaving()" (valueChange)="form.controls.venuePhotoUrl.setValue($event)" (processing)="photoProcessing.set($event)" /></div>
              </div>
            </section>

            @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }
            <footer class="submit-bar">
              <div class="estimate">
                <span class="estimate-icon" aria-hidden="true">✧</span>
                <div><span class="estimate-label">Your starting budget</span><strong>{{ form.controls.budget.value }} <small>JOD</small></strong></div>
              </div>
              <button type="submit" [disabled]="isSaving() || photoProcessing()"><span>{{ isSaving() ? 'Creating…' : 'Create my event' }}</span><span aria-hidden="true">→</span></button>
            </footer>
          </form>
        </div>
        <aside class="side">
          <section class="plan-card">
            <h2>Your plan</h2>
            <ol>
              <li class="on"><span>1</span>Event details</li>
              <li><span>2</span>Guests &amp; budget</li>
              <li><span>3</span>A few more details</li>
              <li><span>4</span>Review &amp; create</li>
            </ol>
          </section>
          <section class="ai-card">
            <p class="ai-tag"><span aria-hidden="true">✧</span> AI ASSIST</p>
            <p>Skip the form — describe the event in a sentence and AI fills in the plan, budget split and checklist.</p>
            <app-ai-slot feature="event-designer" label="Plan with AI" variant="filled" />
          </section>
        </aside>
        </div>
      </app-data-state>
    </section>
  `,
  styles: `
    :host { display: block; background: transparent; }
    .page { inline-size: min(100%, 80rem); margin: var(--space-3) auto var(--space-6); }
    .intro { margin-block-end: 1.5rem; }
    .eyebrow { margin: 0 0 .35rem; color: #8a5a12; font-size: .75rem; font-weight: 800; letter-spacing: .12em; }
    .intro h1 { margin: 0 0 1.25rem; padding-block-end: 1.25rem; border-block-end: 4px solid #e2cfda; color: var(--c-heading); font-size: clamp(2rem, 4vw, 2.9rem); font-weight: 400; line-height: 1.1; }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 21.25rem; gap: 2rem; align-items: start; }
    .event-card { padding: 0; border: 0; background: transparent; }
    form { display: grid; gap: 1.5rem; }
    .form-section { padding: 1.5rem; border: 1px solid var(--c-border); border-radius: 1.2rem; background: var(--c-surface); }
    .last-section { padding-block-end: 1.5rem; }
    .section-heading { display: flex; align-items: center; gap: .9rem; margin-block-end: 1.1rem; }
    .section-number { display: grid; flex: 0 0 2.2rem; inline-size: 2.2rem; aspect-ratio: 1; place-items: center; border-radius: 50%; color: #fff; background: var(--c-accent); font-size: .78rem; font-weight: 800; }
    .section-heading h3 { margin: 0; color: var(--c-heading); font-family: var(--font-heading); font-size: 1.4rem; font-weight: 400; }
    .section-heading p { margin: .15rem 0 0; color: var(--c-muted); font-size: .88rem; }
    .field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem 1.25rem; align-items: start; }
    .field-wide { grid-column: 1 / -1; }
    .budget-ai { display: flex; grid-column: 1 / -1; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .6rem 1rem; padding: .75rem 1rem; border-radius: .9rem; color: var(--c-heading); background: var(--c-surface-2); }
    .budget-ai-text { font-size: .9rem; font-weight: 600; }
    .hint { margin: .4rem 0 0 .15rem; color: var(--c-muted); font-size: .82rem; }
    textarea { resize: vertical; min-height: 7rem; }
    .problem { margin: 0; padding: .8rem 1rem; border-radius: .8rem; color: var(--c-danger); background: #fff0ed; }
    .submit-bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    .estimate { display: flex; align-items: center; gap: .8rem; }
    .estimate-icon { display: grid; inline-size: 2.6rem; aspect-ratio: 1; place-items: center; border-radius: .8rem; color: var(--c-heading); background: var(--c-surface-2); }
    .estimate-label { display: block; color: var(--c-muted); font-size: .8rem; }
    .estimate strong { color: var(--c-heading); font-family: var(--font-heading); font-size: 1.35rem; font-weight: 400; }
    .estimate small { font-family: var(--font); font-size: .82rem; }
    .submit-bar button { display: inline-flex; min-height: 3.4rem; align-items: center; justify-content: center; gap: .8rem; padding: .75rem 1.6rem; border: 0; border-radius: .9rem; color: var(--c-on-accent); background: var(--c-accent); font: 800 1rem var(--font); cursor: pointer; }
    .submit-bar button:hover:not(:disabled) { background: var(--c-accent-hover); }
    .submit-bar button:focus-visible { outline: 3px solid var(--c-gold); outline-offset: 3px; }
    .submit-bar button:disabled { cursor: wait; opacity: .7; }
    .side { display: grid; gap: 1rem; position: sticky; inset-block-start: 8rem; }
    .plan-card { padding: 1.4rem; border: 1px solid var(--c-border); border-radius: 1.2rem; background: var(--c-surface); }
    .plan-card h2 { margin: 0 0 1rem; font-size: 1.5rem; font-weight: 400; }
    .plan-card ol { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
    .plan-card li { display: flex; align-items: center; gap: .8rem; color: var(--c-muted); }
    .plan-card li span { display: grid; place-items: center; inline-size: 2rem; block-size: 2rem; border: 1.5px solid var(--c-border); border-radius: 50%; font-size: .82rem; font-weight: 700; }
    .plan-card li.on { color: var(--c-text); font-weight: 700; }
    .plan-card li.on span { border-color: var(--c-accent); background: var(--c-accent); color: #fff; }
    .ai-card { display: grid; gap: .8rem; justify-items: start; padding: 1.4rem; border-radius: 1.2rem; background: #241b24; color: #efe3ea; }
    .ai-card p { margin: 0; line-height: 1.55; }
    .ai-card .ai-tag { color: var(--c-gold); font-size: .75rem; font-weight: 800; letter-spacing: .12em; }
    @media (max-width: 60rem) { .layout { grid-template-columns: 1fr; } .side { position: static; } }
    @media (max-width: 42rem) {
      .submit-bar { align-items: stretch; flex-direction: column; }
      .field-grid { grid-template-columns: minmax(0, 1fr); }
      .field-wide { grid-column: auto; }
      .submit-bar button { inline-size: 100%; }
    }
  `,
})
export class CreateEventPage {
  private readonly auth = inject(AuthService);
  private readonly events = inject(EventsRepository);
  private readonly router = inject(Router);

  readonly today = new Date().toISOString().slice(0, 10);
  readonly maxAttendees = MAX_ATTENDEES;
  readonly isLoading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly isSaving = signal(false);
  readonly photoProcessing = signal(false);
  readonly saveError = signal('');
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.maxLength(120), Validators.pattern(/\S/)] }),
    type: new FormControl<EventType>('other', { nonNullable: true, validators: [Validators.required] }),
    date: new FormControl('', { nonNullable: true, validators: [Validators.required, futureDate] }),
    venueName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120), Validators.pattern(/\S/)] }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200), Validators.pattern(/\S/)] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80), Validators.pattern(/\S/)] }),
    attendees: new FormControl(1, { nonNullable: true, validators: [Validators.required, quantity(1, MAX_ATTENDEES)] }),
    budget: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(1000), Validators.pattern(/\S/)] }),
    venuePhotoUrl: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^$|^https:\/\/\S+$|^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)] }),
  });
  private readonly formValue = signal(this.form.getRawValue());
  readonly perGuestBudget = computed(() => budgetPerGuest(this.formValue().budget, this.formValue().attendees));

  constructor() {
    this.form.valueChanges.subscribe(() => this.formValue.set(this.form.getRawValue()));
  }

  retry(): void {
    this.loadError.set(null);
  }

  async save(): Promise<void> {
    this.form.markAllAsTouched();
    const owner = this.auth.profile();
    if (this.form.invalid || this.isSaving() || this.photoProcessing()) return;
    if (!owner) { this.saveError.set('Your session is unavailable. Please log in again.'); return; }

    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const event = await firstValueFrom(this.events.create(createEventPayload(this.form.getRawValue(), owner)));
      await this.router.navigateByUrl(`/events/${event.id}`);
    } catch {
      this.saveError.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }
}
