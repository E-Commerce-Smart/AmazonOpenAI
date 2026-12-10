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
      <app-page-header title="Create event" subtitle="Start with the essentials, then organise the details." />
      <app-data-state [loading]="isLoading()" [error]="loadError()" [empty]="false" (retry)="retry()">
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          <app-ai-slot feature="event-designer" label="Design my event with AI" />
          <app-form-field label="Event name" [control]="form.controls.name" [required]="true"><input [formControl]="form.controls.name" autocomplete="off" /></app-form-field>
          <app-form-field label="Event type" [control]="form.controls.type" [required]="true">
            <select [formControl]="form.controls.type"><option value="wedding">Wedding</option><option value="conference">Conference</option><option value="birthday">Birthday</option><option value="exhibition">Exhibition</option><option value="other">Other</option></select>
          </app-form-field>
          <app-form-field label="Event date" [control]="form.controls.date" [required]="true"><input type="date" [formControl]="form.controls.date" [min]="today" /></app-form-field>
          <app-form-field label="Venue name" [control]="form.controls.venueName" [required]="true"><input [formControl]="form.controls.venueName" autocomplete="organization" /></app-form-field>
          <app-form-field label="Address" [control]="form.controls.address" [required]="true"><input [formControl]="form.controls.address" autocomplete="street-address" /></app-form-field>
          <app-form-field label="City" [control]="form.controls.city" [required]="true"><input [formControl]="form.controls.city" autocomplete="address-level2" /></app-form-field>
          <app-form-field label="Expected attendees" [control]="form.controls.attendees" [required]="true"><input type="number" min="1" [max]="maxAttendees" [formControl]="form.controls.attendees" /></app-form-field>
          <app-form-field label="Budget (JOD)" [control]="form.controls.budget" [required]="true"><input type="number" min="0" [formControl]="form.controls.budget" /></app-form-field>
          <app-ai-slot feature="budget-planner" label="Split my budget with AI" />
          @if (perGuestBudget() !== null) { <p class="hint">About {{ perGuestBudget() }} JOD per guest.</p> }
          <app-form-field label="Description" [control]="form.controls.description" [required]="true"><textarea [formControl]="form.controls.description" rows="5"></textarea></app-form-field>
          <app-form-field label="Venue photo URL" [control]="form.controls.venuePhotoUrl" hint="Optional. Use an https link to a venue photo."><input type="url" [formControl]="form.controls.venuePhotoUrl" autocomplete="url" /></app-form-field>
          @if (saveError()) { <p class="problem" role="alert">{{ saveError() }}</p> }
          <button type="submit" [disabled]="isSaving()">{{ isSaving() ? 'Creating…' : 'Create event' }}</button>
        </form>
      </app-data-state>
    </section>
  `,
  styles: `
    .page { max-width: 46rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    form { display: grid; gap: var(--space-3); }
    textarea { resize: vertical; }
    .hint { color: var(--c-muted); margin: calc(var(--space-2) * -1) 0 0; }
    .problem { color: var(--c-danger); margin: 0; }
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
