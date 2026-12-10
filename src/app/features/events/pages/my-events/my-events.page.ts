// Page #27   |   Owner: Raghad   |   URL: /events
// List with edit / delete / track.
// Data used: events
// YOUR PROMPT: run  npm run task -- 27  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { quantity } from '@core/validation/validators';
import type { EventPlan } from '@data/models/event-plan.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';

@Component({
  selector: 'app-my-events-page',
  imports: [DatePipe, RouterLink, ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <app-page-header title="My events"><a routerLink="/events/new">Create event</a></app-page-header>
      <label>Status <select #statusSelect [value]="status()" (change)="changeStatus(statusSelect.value)">
        <option value="">All statuses</option>
        @for (value of statuses; track value) { <option [value]="value">{{ value }}</option> }
      </select></label>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="filtered().length === 0" emptyTitle="No events found" (retry)="load()">
        <a empty-action routerLink="/events/new">Create your first event</a>
        @for (event of visible(); track event.id) {
          <article>
            <h2><a [routerLink]="['/events', event.id]">{{ event.name }}</a></h2>
            <app-status-badge [status]="event.status" />
            <p>{{ event.type }} · {{ event.startDate | date }} · {{ event.location.city }}</p>
            <p>{{ event.attendees }} guests · {{ event.budget.total }} {{ event.budget.currency }}</p>
            <button type="button" (click)="edit(event)" [disabled]="isSaving()">Edit</button>
            <button type="button" (click)="pendingDelete.set(event)" [disabled]="isSaving()">Delete</button>
          </article>
        }
        <app-pagination [total]="filtered().length" [pageSize]="10" [(page)]="page" />
      </app-data-state>
      @if (editing(); as event) {
        <section aria-label="Edit event">
          <h2>Edit {{ event.name }}</h2>
          <form [formGroup]="form" (ngSubmit)="save()" novalidate>
            <app-form-field label="Name" [control]="form.controls.name"><input [formControl]="form.controls.name" /></app-form-field>
            <app-form-field label="City" [control]="form.controls.city"><input [formControl]="form.controls.city" /></app-form-field>
            <app-form-field label="Attendees" [control]="form.controls.attendees"><input type="number" [formControl]="form.controls.attendees" /></app-form-field>
            <app-form-field label="Budget" [control]="form.controls.budget"><input type="number" [formControl]="form.controls.budget" /></app-form-field>
            <app-form-field label="Type" [control]="form.controls.type"><select [formControl]="form.controls.type">@for (type of types; track type) { <option [value]="type">{{ type }}</option> }</select></app-form-field>
            <app-form-field label="Start date" [control]="form.controls.startDate"><input type="date" [formControl]="form.controls.startDate" /></app-form-field>
            <app-form-field label="End date" [control]="form.controls.endDate"><input type="date" [formControl]="form.controls.endDate" /></app-form-field>
            @if (form.hasError('dateRange') && form.touched) { <p role="alert">End date must be on or after start date.</p> }
            <app-form-field label="Venue name" [control]="form.controls.venueName"><input [formControl]="form.controls.venueName" /></app-form-field>
            <app-form-field label="Address" [control]="form.controls.address"><input [formControl]="form.controls.address" /></app-form-field>
            <app-form-field label="Description" [control]="form.controls.description"><textarea [formControl]="form.controls.description"></textarea></app-form-field>
            <app-form-field label="Photo URL" [control]="form.controls.venuePhotoUrl"><input type="url" [formControl]="form.controls.venuePhotoUrl" /></app-form-field>
            <label>Status <select [formControl]="form.controls.status">@for (status of statuses; track status) { <option [value]="status">{{ status }}</option> }</select></label>
            <label>Currency <select [formControl]="form.controls.currency">@for (currency of currencies; track currency) { <option [value]="currency">{{ currency }}</option> }</select></label>
            <button type="submit" [disabled]="isSaving()">Save</button>
            <button type="button" (click)="editing.set(null)" [disabled]="isSaving()">Close</button>
          </form>
        </section>
      }
      @if (actionError()) { <p role="alert">{{ actionError() }}</p> }
      <app-confirm-dialog [open]="pendingDelete() !== null" title="Delete this event?" confirmLabel="Delete" [danger]="true" (confirmed)="remove()" (cancelled)="pendingDelete.set(null)" />
      <app-confirm-dialog [open]="askCancelEvent()" title="Cancel this event?" confirmLabel="Cancel event" [danger]="true" (confirmed)="save(true)" (cancelled)="askCancelEvent.set(false)" />
    </section>
  `,
  styles: `article { padding: var(--space-3); border-block-end: 1px solid var(--c-border); } button { margin-inline-end: var(--space-2); } form { max-width: 30rem; }`,
})
export class MyEventsPage {
  private readonly repository = inject(EventsRepository);
  private readonly auth = inject(AuthService);
  readonly events = signal<EventPlan[]>([]);
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly actionError = signal('');
  readonly isSaving = signal(false);
  readonly status = signal('');
  readonly page = signal(1);
  readonly editing = signal<EventPlan | null>(null);
  readonly pendingDelete = signal<EventPlan | null>(null);
  readonly askCancelEvent = signal(false);
  readonly statuses: EventPlan['status'][] = ['draft', 'planning', 'confirmed', 'live', 'completed', 'cancelled'];
  readonly types: EventPlan['type'][] = ['wedding', 'conference', 'exhibition', 'birthday', 'graduation', 'corporate', 'other'];
  readonly currencies: EventPlan['budget']['currency'][] = ['JOD', 'USD', 'EUR', 'SAR', 'AED'];
  readonly filtered = computed(() => this.events().filter(event => !this.status() || event.status === this.status()).sort((first, second) => first.startDate.localeCompare(second.startDate)));
  readonly visible = computed(() => pageSlice(this.filtered(), this.page(), 10));
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(3), Validators.pattern(/\S/)] }),
    city: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80), Validators.pattern(/\S/)] }),
    attendees: new FormControl(1, { nonNullable: true, validators: [Validators.required, quantity(1, 100000)] }),
    budget: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
    type: new FormControl<EventPlan['type']>('other', { nonNullable: true, validators: [Validators.required] }),
    startDate: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d{4}-\d{2}-\d{2}$/)] }),
    endDate: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d{4}-\d{2}-\d{2}$/)] }),
    venueName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120)] }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(200)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(1000)] }),
    venuePhotoUrl: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^$|^https:\/\/\S+$/)] }),
    status: new FormControl<EventPlan['status']>('planning', { nonNullable: true, validators: [Validators.required] }),
    currency: new FormControl<EventPlan['budget']['currency']>('JOD', { nonNullable: true, validators: [Validators.required] }),
  }, { validators: control => control.get('endDate')?.value >= control.get('startDate')?.value ? null : { dateRange: true } });

  constructor() { void this.load(); }

  changeStatus(value: string): void { this.status.set(value); this.page.set(1); }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.error.set('');
    try {
      const userId = this.auth.profile()?.id;
      this.events.set(userId ? await firstValueFrom(this.repository.list({ userId })) : []);
    } catch { this.error.set('Could not load your events. Please try again.'); }
    finally { this.isLoading.set(false); }
  }

  edit(event: EventPlan): void {
    this.editing.set(event);
    this.actionError.set('');
    this.form.reset({ name: event.name, city: event.location.city, attendees: event.attendees, budget: event.budget.total,
      type: event.type, startDate: event.startDate.slice(0, 10), endDate: event.endDate.slice(0, 10), venueName: event.location.name,
      address: event.location.address, description: event.description, venuePhotoUrl: event.venuePhotoUrl ?? '', status: event.status, currency: event.budget.currency });
  }

  async save(cancellationConfirmed = false): Promise<void> {
    this.form.markAllAsTouched();
    const event = this.editing();
    if (!event || this.form.invalid || this.isSaving()) return;
    if (event.status !== 'cancelled' && this.form.controls.status.value === 'cancelled' && !cancellationConfirmed) {
      this.askCancelEvent.set(true); return;
    }
    this.askCancelEvent.set(false);
    this.isSaving.set(true);
    this.actionError.set('');
    const values = this.form.getRawValue();
    try {
      const updated = await firstValueFrom(this.repository.update(event.id, {
        name: values.name.trim(), location: { name: values.venueName.trim(), address: values.address.trim(), city: values.city.trim() },
        attendees: values.attendees, budget: { ...event.budget, total: values.budget, currency: values.currency },
        type: values.type, status: values.status, description: values.description.trim(), venuePhotoUrl: values.venuePhotoUrl,
        startDate: values.startDate + event.startDate.slice(10), endDate: values.endDate + event.endDate.slice(10),
      }));
      this.events.update(events => events.map(item => item.id === updated.id ? updated : item));
      this.editing.set(null);
    } catch { this.actionError.set('Could not save this event. Please try again.'); }
    finally { this.isSaving.set(false); }
  }

  async remove(): Promise<void> {
    const event = this.pendingDelete();
    if (!event || this.isSaving()) return;
    this.pendingDelete.set(null);
    this.isSaving.set(true);
    this.actionError.set('');
    try {
      await firstValueFrom(this.repository.delete(event.id));
      this.events.update(events => events.filter(item => item.id !== event.id));
      this.page.set(1);
    } catch { this.actionError.set('Could not delete this event. Please try again.'); }
    finally { this.isSaving.set(false); }
  }
}
