import { EventPhotoUploadComponent } from '../../components/event-photo-upload.component';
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
  imports: [EventPhotoUploadComponent, DatePipe, RouterLink, ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, PaginationComponent, StatusBadgeComponent],
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section class="my-events-page">
      <app-page-header title="My events"><a class="create-link" routerLink="/events/new">Create event</a></app-page-header>
      <div class="list-toolbar">
        <p>Keep every celebration and plan in one place.</p>
        <label class="status-filter">Status
          <select #statusSelect [value]="status()" (change)="changeStatus(statusSelect.value)">
            <option value="">All statuses</option>
            @for (value of statuses; track value) { <option [value]="value">{{ value }}</option> }
          </select>
        </label>
      </div>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="filtered().length === 0" emptyTitle="No events found" (retry)="load()">
        <a class="empty-create" empty-action routerLink="/events/new">Create your first event</a>
        <div class="events-table-wrap"><table class="events-table">
          <thead><tr><th>Event</th><th>Date</th><th>Location</th><th>Guests</th><th>Budget</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>@for (event of visible(); track event.id) {
            <tr><th scope="row"><div class="event-identity">@if (event.venuePhotoUrl) { <img [src]="event.venuePhotoUrl" alt="" loading="lazy" /> } @else { <span class="event-placeholder" aria-hidden="true">✦</span> }<div><strong>{{ event.name }}</strong><small>{{ event.type }}</small></div></div></th>
            <td data-label="Date">{{ event.startDate | date }}</td><td data-label="Location">{{ event.location.city }}</td><td data-label="Guests">{{ event.attendees }}</td><td data-label="Budget">{{ event.budget.total }} {{ event.budget.currency }}</td><td data-label="Status"><app-status-badge [status]="event.status" /></td>
            <td data-label="Actions"><div class="card-actions"><a class="button button-primary" [routerLink]="['/events', event.id]">Details</a><button class="button" type="button" (click)="edit(event)" [disabled]="isSaving()">Edit</button><button class="button button-danger" type="button" (click)="pendingDelete.set(event)" [disabled]="isSaving()">Delete</button></div></td></tr>
          }</tbody></table></div>
        <app-pagination [total]="filtered().length" [pageSize]="10" [(page)]="page" />
      </app-data-state>
      @if (editing(); as event) {
        <div class="dialog-backdrop" (click)="closeEdit()" (keydown.escape)="closeEdit()">
          <section class="edit-dialog" role="dialog" aria-modal="true" aria-labelledby="edit-event-title" (click)="$event.stopPropagation()">
            <header class="dialog-heading"><div><p class="eyebrow">EVENT DETAILS</p><h2 id="edit-event-title">Edit event</h2></div><button class="icon-button" type="button" aria-label="Close edit dialog" (click)="closeEdit()" [disabled]="isSaving()">×</button></header>
            <form [formGroup]="form" (ngSubmit)="save()" novalidate>
              <section class="form-group"><h3>Basic information</h3><div class="field-grid">
                <app-form-field class="field-wide" label="Name" [control]="form.controls.name"><input [formControl]="form.controls.name" /></app-form-field>
                <app-form-field label="Type" [control]="form.controls.type"><select [formControl]="form.controls.type">@for (type of types; track type) { <option [value]="type">{{ type }}</option> }</select></app-form-field>
                <app-form-field label="Status" [control]="form.controls.status"><select [formControl]="form.controls.status">@for (value of statuses; track value) { <option [value]="value">{{ value }}</option> }</select></app-form-field>
              </div></section>
              <section class="form-group"><h3>Date and venue</h3><div class="field-grid">
                <app-form-field label="Start date" [control]="form.controls.startDate"><input type="date" [formControl]="form.controls.startDate" /></app-form-field>
                <app-form-field label="End date" [control]="form.controls.endDate"><input type="date" [formControl]="form.controls.endDate" /></app-form-field>
                @if (form.hasError('dateRange') && form.touched) { <p class="form-error field-wide" role="alert">End date must be on or after start date.</p> }
                <app-form-field class="field-wide" label="Venue name" [control]="form.controls.venueName"><input [formControl]="form.controls.venueName" /></app-form-field>
                <app-form-field label="Address" [control]="form.controls.address"><input [formControl]="form.controls.address" /></app-form-field>
                <app-form-field label="City" [control]="form.controls.city"><input [formControl]="form.controls.city" /></app-form-field>
              </div></section>
              <section class="form-group"><h3>Event details</h3><div class="field-grid">
                <app-form-field label="Attendees" [control]="form.controls.attendees"><input type="number" min="1" [formControl]="form.controls.attendees" /></app-form-field>
                <app-form-field label="Budget" [control]="form.controls.budget"><input type="number" min="0" [formControl]="form.controls.budget" /></app-form-field>
                <app-form-field label="Currency" [control]="form.controls.currency"><select [formControl]="form.controls.currency">@for (currency of currencies; track currency) { <option [value]="currency">{{ currency }}</option> }</select></app-form-field>
                <app-form-field class="field-wide" label="Description" [control]="form.controls.description"><textarea rows="3" [formControl]="form.controls.description"></textarea></app-form-field>
              </div></section>
              <section class="form-group"><h3>Media</h3><app-event-photo-upload [value]="form.controls.venuePhotoUrl.value" [disabled]="isSaving()" (valueChange)="form.controls.venuePhotoUrl.setValue($event)" (processing)="photoProcessing.set($event)" /></section>
              @if (actionError()) { <p class="form-error" role="alert">{{ actionError() }}</p> }
              <footer class="dialog-actions"><button class="button" type="button" (click)="closeEdit()" [disabled]="isSaving()">Close</button><button class="button button-primary" type="submit" [disabled]="isSaving() || photoProcessing()">{{ isSaving() ? 'Saving…' : 'Save' }}</button></footer>
            </form>
          </section>
        </div>
      }
      @if (actionError() && !editing()) { <p class="form-error" role="alert">{{ actionError() }}</p> }
      <app-confirm-dialog [open]="pendingDelete() !== null" title="Delete this event?" confirmLabel="Delete" [danger]="true" (confirmed)="remove()" (cancelled)="pendingDelete.set(null)" />
      <app-confirm-dialog [open]="askCancelEvent()" title="Cancel this event?" confirmLabel="Cancel event" [danger]="true" (confirmed)="save(true)" (cancelled)="askCancelEvent.set(false)" />
    </section>
  `,
  styles: `
    .events-table-wrap { border:1px solid var(--c-border); border-radius:1rem; overflow:hidden; }
    .events-table { table-layout:fixed; font-size:.875rem; }
    .events-table th, .events-table td { padding:1rem .75rem; vertical-align:middle; overflow-wrap:anywhere; }
    .events-table thead th { background:var(--c-surface-2); font-size:.78rem; font-weight:650; }
    .events-table th:first-child { width:25%; } .events-table th:last-child { width:25%; }
    .events-table tbody th { background:var(--c-surface); font-weight:500; }
    .events-table tbody tr:nth-child(even) > * { background:#f5efe7; }
    .event-identity { display:flex; align-items:center; gap:.75rem; }
    .event-identity img, .event-placeholder { width:3rem; height:3rem; flex-shrink:0; object-fit:cover; border-radius:.6rem; background:var(--c-gold-soft); }
    .event-placeholder { display:grid; place-items:center; color:var(--c-heading); }
    .event-identity small { display:block; margin-top:.35rem; color:var(--c-muted); text-transform:capitalize; }
    .events-table .button { font-size:.8rem; padding:.45rem .65rem; min-height:2.35rem; }
    :host a.button-primary, :host a.button-primary:hover, :host a.button-primary:focus-visible { color:#fff; }
    .button:focus-visible { outline:3px solid var(--c-gold); outline-offset:3px; }
    @media(max-width:60rem) { .events-table thead { display:none; } .events-table, .events-table tbody, .events-table tr, .events-table td, .events-table th { display:block; width:auto !important; } .events-table tr { padding:.75rem; border-bottom:1px solid var(--c-border); } .events-table td { display:flex; justify-content:space-between; gap:1rem; padding:.5rem; border:0; } .events-table td::before { content:attr(data-label); font-weight:650; } .events-table tbody th { border:0; padding:.5rem; } }
    .my-events-page { width: min(100% - 2rem, 72rem); margin: 2rem auto 4rem; }
    .create-link, .empty-create { color: var(--c-heading); font-weight: 700; text-underline-offset: .2em; }
    .list-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin: 1.5rem 0; }
    .list-toolbar p { margin: 0; color: var(--c-muted); }
    .status-filter { display: flex; align-items: center; gap: .75rem; font-weight: 650; }
    .status-filter select { min-width: 10rem; min-height: 2.8rem; padding: .55rem .8rem; border: 1px solid var(--c-border); border-radius: .8rem; color: var(--c-text); background: var(--c-surface); font: inherit; }
    .event-list { display: grid; gap: 1rem; }
    .event-card { padding: clamp(1.15rem, 3vw, 2rem); border: 1px solid var(--c-border); border-radius: 1rem; background: linear-gradient(145deg, var(--c-surface), var(--c-bg)); box-shadow: var(--shadow); }
    .card-topline { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
    .event-type, .eyebrow { margin: 0 0 .35rem; color: var(--c-muted); font-size: .78rem; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; }
    .card-topline h2 { margin: 0; color: var(--c-heading); font-family: var(--font-heading); font-size: clamp(1.25rem, 3vw, 1.7rem); }
    .event-meta { display: flex; flex-wrap: wrap; gap: .65rem 1.1rem; margin: 1rem 0; padding-block: .85rem; border-block: 1px solid var(--c-border); color: var(--c-text); }
    .event-meta span + span::before, .event-meta strong::before { content: '•'; margin-inline-end: 1.1rem; color: var(--c-accent-tint); }
    .event-meta strong { color: var(--c-heading); }
    .card-actions, .dialog-actions { display: flex; flex-wrap: wrap; gap: .65rem; }
    .button { display: inline-flex; min-height: 2.75rem; align-items: center; justify-content: center; padding: .55rem 1rem; border: 1px solid var(--c-heading); border-radius: .75rem; color: var(--c-heading); background: transparent; font: 650 1rem var(--font); text-decoration: none; cursor: pointer; }
    .button:hover:not(:disabled) { background: var(--c-accent-soft); }
    .button-primary { color: var(--c-on-accent); background: var(--c-accent); }
    .button-primary:hover:not(:disabled) { color: var(--c-on-accent); background: var(--c-accent-hover); }
    .button-danger { border-color: #9b4b55; color: #873440; }
    .button:disabled { cursor: wait; opacity: .65; }
    .dialog-backdrop { position: fixed; z-index: 1000; inset: 0; display: grid; place-items: center; padding: 1rem; background: rgb(36 27 36 / .62); }
    .edit-dialog { width: min(100%, 54rem); max-height: min(92dvh, 58rem); overflow: auto; padding: clamp(1rem, 3vw, 1.75rem); border: 1px solid var(--c-border); border-radius: 1.1rem; background: var(--c-bg); box-shadow: 0 1.5rem 4rem rgb(36 27 36 / .28); }
    .dialog-heading { display: flex; align-items: flex-start; justify-content: space-between; margin-block-end: 1rem; }
    .dialog-heading h2 { margin: 0; color: var(--c-heading); font-family: var(--font-heading); font-size: 1.8rem; }
    .icon-button { width: 2.5rem; height: 2.5rem; border: 1px solid var(--c-border); border-radius: 50%; color: var(--c-heading); background: var(--c-surface); font-size: 1.5rem; cursor: pointer; }
    .form-group { margin-block-end: 1rem; overflow: hidden; border: 1px solid var(--c-border); border-radius: .9rem; background: var(--c-surface); }
    .form-group h3 { margin: 0 0 .9rem; padding: .65rem 1rem; color: var(--c-heading); background: var(--c-accent-soft); font-family: var(--font-heading); font-size: 1.2rem; }
    .field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .65rem 1rem; padding: 0 1rem 1rem; }
    .field-wide { grid-column: 1 / -1; }
    .dialog-actions { justify-content: flex-end; padding-block-start: .5rem; }
    .form-error { color: var(--c-danger); }
    @media (max-width: 40rem) { .list-toolbar { align-items: stretch; flex-direction: column; } .status-filter { justify-content: space-between; } .field-grid { grid-template-columns: minmax(0, 1fr); } .field-wide { grid-column: auto; } .event-meta { flex-direction: column; } .event-meta span + span::before, .event-meta strong::before { content: none; } }
  `,
})
export class MyEventsPage {
  private readonly repository = inject(EventsRepository);
  private readonly auth = inject(AuthService);
  readonly events = signal<EventPlan[]>([]);
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly actionError = signal('');
  readonly isSaving = signal(false);
  readonly photoProcessing = signal(false);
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
    venuePhotoUrl: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^$|^https:\/\/\S+$|^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)] }),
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

  closeEdit(): void {
    if (!this.isSaving()) this.editing.set(null);
  }

  async save(cancellationConfirmed = false): Promise<void> {
    this.form.markAllAsTouched();
    const event = this.editing();
    if (!event || this.form.invalid || this.isSaving() || this.photoProcessing()) return;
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
