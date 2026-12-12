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
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PaginationComponent, StatusBadgeComponent, pageSlice } from '@shared/ui';

@Component({
  selector: 'app-my-events-page',
  imports: [DatePipe, RouterLink, ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PaginationComponent, StatusBadgeComponent],
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section class="my-events-page">
      <header class="page-heading">
        <span class="heading-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg></span>
        <div><h1>My Events</h1><p>Track every celebration and plan in one place.</p></div>
        <a class="create-link" routerLink="/events/new">Create event</a>
      </header>
      <nav class="category-tabs" aria-label="Event categories">
        @for (tab of eventTabs; track tab.key) {
          <button type="button" [class.active]="category() === tab.key" [attr.aria-pressed]="category() === tab.key" (click)="changeCategory(tab.key)">
            <svg viewBox="0 0 24 24" aria-hidden="true">@switch (tab.key) {
              @case ('upcoming') { <rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-9 5 2 2 4-4"/> }
              @case ('completed') { <circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/> }
              @case ('cancelled') { <circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/> }
              @default { <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/> }
            }</svg>{{ tab.label }} ({{ countFor(tab.key) }})
          </button>
        }
      </nav>
      <section class="filters" aria-label="Filter events">
        <label>Date Range<select [value]="dateRangeDraft()" (change)="dateRangeDraft.set(selectValue($event))"><option value="all">All dates</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select></label>
        <label>Status<select [value]="statusDraft()" (change)="statusDraft.set(selectValue($event))"><option value="">All statuses</option>@for (value of statuses; track value) { <option [value]="value">{{ value }}</option> }</select></label>
        <label>Event Type<select [value]="typeDraft()" (change)="typeDraft.set(selectValue($event))"><option value="">All types</option>@for (type of types; track type) { <option [value]="type">{{ type }}</option> }</select></label>
        <button class="filter-button" type="button" (click)="applyFilters()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z"/></svg>Filter</button>
      </section>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="filtered().length === 0" emptyTitle="No events found" (retry)="load()">
        <a class="empty-create" empty-action routerLink="/events/new">Create your first event</a>
        <div class="table-scroll"><table class="event-table"><thead><tr><th scope="col">Event</th><th scope="col">Date</th><th scope="col">Location</th><th scope="col">Guests</th><th scope="col">Budget</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead><tbody>
          @for (event of visible(); track event.id) {
            <tr class="event-card"><td><div class="event-item">@if (event.venuePhotoUrl) { <img class="event-image" [src]="event.venuePhotoUrl" [alt]="event.name" loading="lazy" /> } @else { <span class="event-image image-placeholder" aria-hidden="true">{{ event.type }}</span> }<div><a class="event-name" [routerLink]="['/events', event.id]">{{ event.name }}</a><small>{{ event.type }}</small></div></div></td>
              <td>{{ event.startDate | date }}</td><td>{{ event.location.city }}</td><td>{{ event.attendees }} guests</td><td>{{ event.budget.total }} {{ event.budget.currency }}</td><td><app-status-badge [status]="event.status" /></td>
              <td><div class="card-actions"><a class="button button-primary" [routerLink]="['/events', event.id]">Details</a><button class="button" type="button" (click)="edit(event)" [disabled]="isSaving()">Edit</button><button class="button button-danger" type="button" (click)="pendingDelete.set(event)" [disabled]="isSaving()">Delete</button></div></td></tr>
          }
        </tbody></table></div>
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
              <section class="form-group"><h3>Media</h3><app-form-field label="Photo URL" [control]="form.controls.venuePhotoUrl"><input type="url" [formControl]="form.controls.venuePhotoUrl" placeholder="https://" /></app-form-field></section>
              @if (actionError()) { <p class="form-error" role="alert">{{ actionError() }}</p> }
              <footer class="dialog-actions"><button class="button" type="button" (click)="closeEdit()" [disabled]="isSaving()">Close</button><button class="button button-primary" type="submit" [disabled]="isSaving()">{{ isSaving() ? 'Saving…' : 'Save' }}</button></footer>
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
    .my-events-page { width:min(100% - 2rem,72rem); margin:2rem auto 4rem; }
    .page-heading { display:flex; align-items:center; gap:1rem; margin-block-end:1.5rem; }
    .heading-icon { display:grid; place-items:center; flex:none; width:4.2rem; height:4.2rem; border-radius:1rem; background:var(--c-gold-soft); color:var(--c-accent); }
    svg { width:1.25rem; height:1.25rem; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; flex:none; }
    .heading-icon svg { width:2rem; height:2rem; }
    .page-heading h1 { margin:0; font:700 2.5rem var(--font-heading); }
    .page-heading p { margin:.25rem 0 0; color:var(--c-muted); }
    :host .create-link { margin-inline-start:auto; padding:.7rem 1rem; border-radius:.65rem; background:var(--c-accent); color:#fff; font-weight:700; text-decoration:none; white-space:nowrap; }
    :host .create-link:hover { background:var(--c-accent-hover); color:#fff; }
    .empty-create { color:var(--c-heading); font-weight:700; }
    .category-tabs { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.75rem; margin-block-end:1rem; }
    .category-tabs button { display:flex; align-items:center; justify-content:center; gap:.65rem; min-height:3rem; border:1px solid var(--c-border); border-radius:1.25rem; background:var(--c-surface); color:var(--c-accent); cursor:pointer; }
    .category-tabs button.active,.filter-button { background:var(--c-accent); color:var(--c-on-accent); }
    .category-tabs button.active:hover,.filter-button:hover { background:var(--c-accent-hover); }
    .filters { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)) auto; align-items:end; gap:1rem; padding:1rem; border:1px solid var(--c-border); border-radius:1rem; background:var(--c-surface); margin-block-end:1rem; }
    .filters label { display:grid; gap:.35rem; color:var(--c-accent); font-weight:600; }
    .filters select { width:100%; padding:.65rem; border:1px solid var(--c-border); border-radius:.55rem; background:var(--c-surface); color:var(--c-text); }
    .filter-button { display:flex; align-items:center; justify-content:center; gap:.5rem; min-height:2.7rem; padding:0 1.5rem; border:0; border-radius:.6rem; cursor:pointer; }
    .table-scroll { overflow-x:auto; border:1px solid var(--c-border); border-radius:1rem; background:var(--c-surface); }
    .event-table { width:100%; min-width:60rem; border-collapse:collapse; text-align:start; }
    .event-table th,.event-table td { padding:.8rem; border-block-end:1px solid var(--c-border); text-align:start; vertical-align:middle; }
    .event-table th { background:var(--c-surface-2); color:var(--c-heading); font-size:.8rem; white-space:nowrap; }
    .event-table tbody tr:last-child td { border-block-end:0; }
    .event-table td { font-size:.85rem; }
    .event-item { display:flex; align-items:center; gap:.7rem; min-width:13rem; }
    .event-image { display:block; flex:none; width:4.5rem; height:3.5rem; border-radius:.5rem; object-fit:cover; }
    .image-placeholder { display:grid; place-items:center; overflow:hidden; background:var(--c-surface-2); color:var(--c-muted); font-size:.7rem; text-transform:capitalize; }
    .event-name { color:var(--c-accent); font:700 .9rem var(--font-heading); text-decoration:none; }
    .event-item small { display:block; margin-block-start:.2rem; color:var(--c-muted); text-transform:capitalize; }
    .eyebrow { margin:0 0 .35rem; color:var(--c-muted); font-size:.78rem; font-weight:700; text-transform:uppercase; letter-spacing:.07em; }
    .card-actions, .dialog-actions { display: flex; flex-wrap: wrap; gap: .65rem; }
    .button { display:inline-flex; min-height:2.5rem; align-items:center; justify-content:center; padding:.45rem .75rem; border:1px solid var(--c-heading); border-radius:.65rem; color:var(--c-heading); background:transparent; font:650 .85rem var(--font); text-decoration:none; cursor:pointer; white-space:nowrap; }
    .button:hover:not(:disabled) { background: var(--c-accent-soft); }
    :host .button-primary { color:#fff; background:var(--c-accent); }
    :host .button-primary:hover:not(:disabled) { color:#fff; background:var(--c-accent-hover); }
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
    @media (max-width:48rem) { .category-tabs { grid-template-columns:repeat(2,minmax(0,1fr)); } .filters { grid-template-columns:repeat(2,minmax(0,1fr)); } }
    @media (max-width:40rem) { .page-heading { flex-wrap:wrap; } .page-heading h1 { font-size:2rem; } .create-link { margin-inline-start:0; } .filters { grid-template-columns:1fr; } .field-grid { grid-template-columns:minmax(0,1fr); } .field-wide { grid-column:auto; } }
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
  readonly status = signal('');
  readonly statusDraft = signal('');
  readonly type = signal('');
  readonly typeDraft = signal('');
  readonly dateRange = signal('all');
  readonly dateRangeDraft = signal('all');
  readonly category = signal('all');
  readonly eventTabs = [
    { key: 'all', label: 'All Events' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelled', label: 'Cancelled' },
  ];
  readonly page = signal(1);
  readonly editing = signal<EventPlan | null>(null);
  readonly pendingDelete = signal<EventPlan | null>(null);
  readonly askCancelEvent = signal(false);
  readonly statuses: EventPlan['status'][] = ['draft', 'planning', 'confirmed', 'live', 'completed', 'cancelled'];
  readonly types: EventPlan['type'][] = ['wedding', 'conference', 'exhibition', 'birthday', 'graduation', 'corporate', 'other'];
  readonly currencies: EventPlan['budget']['currency'][] = ['JOD', 'USD', 'EUR', 'SAR', 'AED'];
  readonly filtered = computed(() => this.events().filter(event => this.matchesCategory(event, this.category()) &&
    (!this.status() || event.status === this.status()) && (!this.type() || event.type === this.type()) &&
    this.matchesDateRange(event, this.dateRange())).sort((first, second) => second.createdAt.localeCompare(first.createdAt)));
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

  selectValue(event: Event): string { return (event.target as HTMLSelectElement).value; }
  changeCategory(value: string): void { this.category.set(value); this.page.set(1); }
  applyFilters(): void { this.status.set(this.statusDraft()); this.type.set(this.typeDraft()); this.dateRange.set(this.dateRangeDraft()); this.page.set(1); }
  countFor(category: string): number { return this.events().filter(event => this.matchesCategory(event, category)).length; }
  private matchesCategory(event: EventPlan, category: string): boolean {
    if (category === 'all') return true;
    if (category === 'upcoming') return event.startDate.slice(0, 10) >= new Date().toISOString().slice(0, 10) && event.status !== 'completed' && event.status !== 'cancelled';
    return event.status === category;
  }
  private matchesDateRange(event: EventPlan, range: string): boolean {
    const today = new Date().toISOString().slice(0, 10);
    if (range === 'upcoming') return event.startDate.slice(0, 10) >= today;
    if (range === 'past') return event.startDate.slice(0, 10) < today;
    return true;
  }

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
