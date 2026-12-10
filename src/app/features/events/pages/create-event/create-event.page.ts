// Page #26 | Owner: Raghad | URL: /events/new
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { futureDate, quantity } from '@core/validation/validators';
import { EventsRepository } from '@data/repositories/events.repository';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { budgetPerGuest, createEventPayload, type EventType } from './create-event.logic';

const SAVE_ERROR = 'We could not create the event. Please try again.';
const MAX_ATTENDEES = 100_000;

@Component({
  selector: 'app-create-event-page',
  imports: [ReactiveFormsModule, AiSlot, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section class="page">
      <app-page-header title="Create event" subtitle="A lovely event starts with a few thoughtful details." />
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="false" (retry)="retry()">
        <div class="event-card">
          <div class="welcome-row">
            <div class="welcome-mark" aria-hidden="true">✦</div>
            <div>
              <p class="eyebrow">YOUR NEXT CELEBRATION</p>
              <h2>Let’s make it memorable</h2>
              <p class="intro-copy">Add the essentials now. You can refine your plans any time.</p>
            </div>
          </div>

          <div class="designer-banner">
            <div class="banner-copy">
              <span class="banner-kicker">NEED A LITTLE INSPIRATION?</span>
              <span>Get ideas for a celebration that feels like you.</span>
            </div>
            <app-ai-slot feature="event-designer" label="Design my event with AI" />
          </div>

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
                <div class="budget-ai"><span aria-hidden="true">✧</span><app-ai-slot feature="budget-planner" label="Plan my budget with AI" /></div>
              </div>
            </section>

            <section class="form-section last-section" aria-labelledby="notes-heading">
              <div class="section-heading">
                <span class="section-number" aria-hidden="true">03</span>
                <div><h3 id="notes-heading">A few more details</h3><p>Share the vision and any helpful references.</p></div>
              </div>
              <div class="field-grid">
                <app-form-field class="field-wide" label="Description" [control]="form.controls.description" [required]="true"><textarea [formControl]="form.controls.description" rows="4" placeholder="What should your guests remember most?" maxlength="1000"></textarea></app-form-field>
                <app-form-field class="field-wide" label="Venue photo link" [control]="form.controls.venuePhotoUrl" hint="Optional. Add an https link for a little visual inspiration."><input type="url" [formControl]="form.controls.venuePhotoUrl" autocomplete="url" placeholder="https://" /></app-form-field>
              </div>
            </section>

            @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }
            <footer class="submit-bar">
              <div class="estimate">
                <span class="estimate-icon" aria-hidden="true">✧</span>
                <div><span class="estimate-label">Your starting budget</span><strong>{{ form.controls.budget.value }} <small>JOD</small></strong></div>
              </div>
              <button type="submit" [disabled]="isSaving()"><span>{{ isSaving() ? 'Creating…' : 'Create my event' }}</span><span aria-hidden="true">→</span></button>
            </footer>
          </form>
        </div>
      </app-data-state>
    </section>
  `,
  styles: `
    :host { display: block; min-height: 100%; color-scheme: light; background: #faf5ee; }
    .page {
      --c-bg: #faf5ee;
      --c-surface: #fffcf8;
      --c-surface-2: #f1e8de;
      --c-text: #241b24;
      --c-muted: #7a5e6b;
      --c-heading: #60344e;
      --c-border: #d8c5cf;
      --c-accent: #60344e;
      --c-accent-hover: #4b2740;
      --c-accent-soft: #f3e6ec;
      --c-accent-tint: #c9a7b7;
      --c-on-accent: #ffffff;
      --c-gold: #f4be82;
      --c-on-gold: #3a2230;
      --shadow: 0 1px 2px rgb(36 27 36 / .06), 0 6px 18px rgb(36 27 36 / .10);
      max-width: 68rem;
      margin: var(--space-4) auto var(--space-5);
      padding: var(--space-4) var(--space-3);
      border-radius: 1.5rem;
      color: var(--c-text);
      background: var(--c-bg);
      color-scheme: light;
    }
    .event-card { overflow: hidden; padding: clamp(1.25rem, 4vw, 2.75rem); border: 1px solid var(--c-border); border-radius: 1.5rem; background: linear-gradient(145deg, #fffdfa, var(--c-bg)); box-shadow: var(--shadow); }
    .welcome-row { display: flex; align-items: center; gap: 1.25rem; margin-block-end: 1.75rem; }
    .welcome-mark { display: grid; flex: 0 0 4.5rem; width: 4.5rem; aspect-ratio: 1; place-items: center; border-radius: 1.25rem; color: var(--c-heading); background: #fbe9d4; font-size: 2rem; }
    .eyebrow, .banner-kicker { margin: 0 0 .35rem; color: var(--c-muted); font-size: .72rem; font-weight: 800; letter-spacing: .12em; }
    .welcome-row h2 { margin: 0; color: var(--c-heading); font-family: var(--font-heading); font-size: clamp(1.4rem, 3vw, 2rem); line-height: 1.35; }
    .intro-copy { margin: .45rem 0 0; color: var(--c-muted); }
    .designer-banner { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-block-end: 2rem; padding: 1rem 1.25rem; border: 1px solid #efd8c5; border-radius: var(--radius-lg); background: linear-gradient(100deg, #fff5e9, #f8e9e8); }
    .banner-copy { display: grid; gap: .3rem; color: var(--c-text); }
    .banner-kicker { color: var(--c-heading); }
    form { display: grid; gap: 1.8rem; }
    .form-section { padding-block-end: 1.65rem; border-block-end: 1px solid var(--c-border); }
    .last-section { padding-block-end: 0; border: 0; }
    .section-heading { display: flex; align-items: center; gap: .9rem; margin-block-end: 1.1rem; }
    .section-number { display: grid; flex: 0 0 2.7rem; width: 2.7rem; aspect-ratio: 1; place-items: center; border: 1px solid #dfc5d0; border-radius: .9rem; color: var(--c-heading); background: #f8edf0; font-size: .82rem; font-weight: 800; }
    .section-heading h3 { margin: 0; color: var(--c-heading); font-family: var(--font-heading); font-size: 1.2rem; line-height: 1.4; }
    .section-heading p { margin: .2rem 0 0; color: var(--c-muted); font-size: .88rem; }
    .field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem 1.25rem; align-items: start; }
    .field-wide { grid-column: 1 / -1; }
    .budget-ai { display: flex; align-items: center; gap: .6rem; align-self: center; min-height: 3.2rem; padding: .6rem .85rem; border-radius: var(--radius); color: var(--c-heading); background: #f8edf0; }
    .budget-ai > span { font-size: 1.35rem; }
    .hint { margin: .4rem 0 0 .15rem; color: var(--c-muted); font-size: .82rem; }
    textarea { resize: vertical; min-height: 7rem; }
    .problem { margin: 0; padding: .8rem 1rem; border-radius: var(--radius); color: var(--c-danger); background: #fff0ed; }
    .submit-bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin: .25rem -.75rem -.75rem; padding: 1.1rem 1.25rem; border: 1px solid #f0ded2; border-radius: 1.1rem; background: linear-gradient(105deg, #fdf0e7, #f8e8ed); }
    .estimate { display: flex; align-items: center; gap: .8rem; }
    .estimate-icon { display: grid; width: 2.8rem; aspect-ratio: 1; place-items: center; border-radius: .8rem; color: var(--c-heading); background: #fffaf4; font-size: 1.3rem; }
    .estimate-label { display: block; color: var(--c-muted); font-size: .8rem; }
    .estimate strong { color: var(--c-heading); font-family: var(--font-heading); font-size: 1.35rem; }
    .estimate small { font-family: var(--font); font-size: .82rem; }
    .submit-bar button { display: inline-flex; min-height: 3.25rem; align-items: center; justify-content: center; gap: 1rem; padding: .75rem 1.35rem; border: 0; border-radius: .85rem; color: var(--c-on-accent); background: linear-gradient(110deg, #60344e, #7d3658); box-shadow: 0 5px 14px rgb(96 52 78 / .2); font: 700 1rem var(--font); cursor: pointer; transition: transform var(--speed) var(--ease), box-shadow var(--speed) var(--ease); }
    .submit-bar button:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 18px rgb(96 52 78 / .25); }
    .submit-bar button:focus-visible { outline: 3px solid var(--c-gold); outline-offset: 3px; }
    .submit-bar button:disabled { cursor: wait; opacity: .7; }
    @media (max-width: 42rem) {
      .page { margin-block-start: var(--space-3); }
      .event-card { padding: 1.1rem; border-radius: 1rem; }
      .welcome-row { align-items: flex-start; gap: .85rem; }
      .welcome-mark { flex-basis: 3.25rem; width: 3.25rem; border-radius: .9rem; font-size: 1.5rem; }
      .designer-banner, .submit-bar { align-items: stretch; flex-direction: column; }
      .field-grid { grid-template-columns: minmax(0, 1fr); }
      .field-wide { grid-column: auto; }
      .submit-bar { margin-inline: -.25rem; padding: .9rem; }
      .submit-bar button { width: 100%; }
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
    venuePhotoUrl: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^$|^https:\/\/\S+$/)] }),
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
    if (this.form.invalid || this.isSaving()) return;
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
