// Page #28   |   Owner: Raghad   |   URL: /events/:id
// Venue, equipment, services, catering, budget, linked orders/bookings.
// Data used: events, rentals, orders, bookings, eventRequirements
// YOUR PROMPT: run  npm run task -- 28  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { EventPlan } from '@data/models/event-plan.model';
import type { EventRequirement } from '@data/models/event-requirement.model';
import type { Booking } from '@data/models/booking.model';
import type { Rental } from '@data/models/rental.model';
import type { Order } from '@data/models/order.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import { AiSlot } from '@shared/ai-slot/ai-slot';

@Component({
  selector: 'app-event-details-page',
  imports: [AiSlot, DatePipe, ReactiveFormsModule, RouterLink, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  styleUrl: '../../raghad-palette.scss',
  template: `
    <section class="event-details-page">
      <svg class="icon-definitions" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
        <symbol id="event-icon-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/></symbol>
        <symbol id="event-icon-location" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></symbol>
        <symbol id="event-icon-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1"/></symbol>
        <symbol id="event-icon-wallet" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="15" rx="2"/><path d="M3 9V5a2 2 0 0 1 2-2h13M16 14h5M16 14h.01"/></symbol>
        <symbol id="event-icon-clipboard" viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="18" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M9 11h6M9 15h6"/></symbol>
        <symbol id="event-icon-booking" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 15l2 2 5-5"/></symbol>
        <symbol id="event-icon-package" viewBox="0 0 24 24"><path d="m12 2 9 5-9 5-9-5 9-5ZM3 7v10l9 5 9-5V7M12 12v10"/></symbol>
        <symbol id="event-icon-bag" viewBox="0 0 24 24"><path d="M4 8h16l1 13H3L4 8ZM9 9V6a3 3 0 0 1 6 0v3"/></symbol>
        <symbol id="event-icon-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
      </svg>
      <app-page-header title="Event details"><a class="back-link" routerLink="/events">My events</a></app-page-header>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="!event()" emptyTitle="Event not found" (retry)="load()">
      @if (event(); as item) {
        <section class="overview-card">
          <div class="event-image">
            @if (item.venuePhotoUrl) { <img [src]="item.venuePhotoUrl" [alt]="item.name + ' venue'" /> }
            @else { <div class="image-placeholder" aria-hidden="true"><svg class="icon"><use href="#event-icon-calendar" /></svg></div> }
          </div>
          <div class="overview-info">
            <h3>Event information</h3>
            <div class="event-title"><h2>{{ item.name }}</h2><app-status-badge [status]="item.status" /></div>
            <p><svg class="icon" aria-hidden="true"><use href="#event-icon-calendar" /></svg><span><b>Date</b>{{ item.startDate | date }}</span></p>
            <p><svg class="icon" aria-hidden="true"><use href="#event-icon-location" /></svg><span><b>Location</b>{{ item.location.name }}, {{ item.location.city }}</span></p>
            <p><svg class="icon" aria-hidden="true"><use href="#event-icon-users" /></svg><span><b>Guests</b>{{ item.attendees }}</span></p>
            <p><svg class="icon" aria-hidden="true"><use href="#event-icon-clipboard" /></svg><span><b>Description</b>{{ item.description }}</span></p>
            <p><svg class="icon" aria-hidden="true"><use href="#event-icon-wallet" /></svg><span><b>Planned budget</b><strong>{{ item.budget.total }} {{ item.budget.currency }}</strong></span></p>
          </div>
        </section>
        <div class="linked-grid">
          <section class="linked-panel">
            <div class="panel-heading"><span class="card-icon"><svg class="icon" aria-hidden="true"><use href="#event-icon-clipboard" /></svg></span><span>{{ requirements().length }}</span></div>
            <div class="requirements-title"><h3>Requirements</h3><a class="card-link" [routerLink]="['/events', item.id, 'requirements']">Manage requirements</a></div>
            @for (requirement of requirements(); track requirement.id) { <div class="linked-row"><span>{{ requirement.label }} × {{ requirement.quantity }}</span><app-status-badge [status]="requirement.status" /></div> }
            @empty { <p class="empty-copy">No requirements yet.</p> }
          </section>
          <section class="linked-panel">
            <div class="panel-heading"><span class="card-icon"><svg class="icon" aria-hidden="true"><use href="#event-icon-booking" /></svg></span><span>{{ bookings().length }}</span></div><h3>Bookings</h3>
            @for (booking of bookings(); track booking.id) { <div class="linked-row"><a routerLink="/bookings">{{ booking.refName }}</a><span>{{ booking.price.total }} {{ booking.price.currency }}</span><app-status-badge [status]="booking.status" /></div> }
            @empty { <p class="empty-copy">No bookings yet.</p> }
          </section>
          <section class="linked-panel">
            <div class="panel-heading"><span class="card-icon"><svg class="icon" aria-hidden="true"><use href="#event-icon-package" /></svg></span><span>{{ rentals().length }}</span></div><h3>Rentals</h3>
            @for (rental of rentals(); track rental.id) { <div class="linked-row"><a [routerLink]="['/rentals', rental.id]">{{ rental.product.name }}</a><span>{{ rental.totalDue }} {{ rental.currency }}</span><app-status-badge [status]="rental.status" /></div> }
            @empty { <p class="empty-copy">No rentals yet.</p> }
          </section>
          <section class="linked-panel">
            <div class="panel-heading"><span class="card-icon"><svg class="icon" aria-hidden="true"><use href="#event-icon-bag" /></svg></span><span>{{ orders().length }}</span></div><h3>Orders</h3>
            @for (order of orders(); track order.id) { <div class="linked-row"><a [routerLink]="['/shop/orders', order.id]">{{ order.orderNo }}</a><span>{{ order.totals.total }} {{ order.totals.currency }}</span><app-status-badge [status]="order.status" /></div> }
            @empty { <p class="empty-copy">No orders yet.</p> }
          </section>
        </div>
        <section class="schedule-panel">
          <div class="panel-heading schedule-heading"><h3><svg class="icon" aria-hidden="true"><use href="#event-icon-clock" /></svg> Schedule</h3><app-ai-slot feature="schedule-generator" label="Generate a schedule with AI" /></div>
          @for (session of item.schedule ?? []; track session.id) {
            <div class="session-row"><div class="session-details"><svg class="icon" aria-hidden="true"><use href="#event-icon-clock" /></svg><strong>{{ session.title }}</strong><span class="session-time">{{ session.start }}–{{ session.end }}</span></div><div class="session-actions"><button class="button button-outline" type="button" (click)="editSession(session)" [disabled]="isSaving()">Edit</button><button class="button button-outline" type="button" (click)="pendingSessionDelete.set(session.id)" [disabled]="isSaving()">Remove</button></div></div>
          }
          @empty { <p class="empty-copy">No schedule entries yet.</p> }
          <h4>{{ editingSessionId() ? 'Edit session' : 'Add session' }}</h4>
          <form class="schedule-form" [formGroup]="scheduleForm" (ngSubmit)="addSession()" novalidate>
            <app-form-field class="field-wide" label="Session title" [control]="scheduleForm.controls.title"><input [formControl]="scheduleForm.controls.title" /></app-form-field>
            <app-form-field label="Start" [control]="scheduleForm.controls.start"><input type="time" [formControl]="scheduleForm.controls.start" /></app-form-field>
            <app-form-field label="End" [control]="scheduleForm.controls.end"><input type="time" [formControl]="scheduleForm.controls.end" /></app-form-field>
            @if (scheduleForm.hasError('timeRange') && scheduleForm.touched) { <p class="form-error field-wide" role="alert">End time must follow start time.</p> }
            <div class="schedule-actions"><button class="button button-primary" type="submit" [disabled]="isSaving()">{{ editingSessionId() ? 'Save session' : 'Add session' }}</button><button class="button button-outline" type="button" (click)="editingSessionId.set(''); scheduleForm.reset()" [disabled]="isSaving()">Reset</button></div>
          </form>
          @if (saveError()) { <p class="form-error" role="alert">{{ saveError() }}</p> }
        </section>
        <div class="ai-tools"><app-ai-slot feature="feasibility-analyzer" label="Is my plan realistic?" /><app-ai-slot feature="risk-planner" label="What could go wrong?" /></div>
      }
      </app-data-state>
      <app-confirm-dialog [open]="pendingSessionDelete() !== ''" title="Remove schedule entry?" confirmLabel="Remove" [danger]="true" (confirmed)="removeSession()" (cancelled)="pendingSessionDelete.set('')" />
    </section>
  `,
  styles: `
    .event-details-page { width: 88%; margin: 1.5rem auto 7rem; }
    .icon-definitions { position: absolute; width: 0; height: 0; overflow: hidden; }
    .icon { width: 1.2rem; height: 1.2rem; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    .back-link { font-weight: 700; text-underline-offset: .2em; }
    .event-title { display: flex; align-items: center; flex-wrap: wrap; gap: .75rem; margin-block: .6rem .8rem; }
    .event-title h2 { margin: 0; color: var(--c-heading); font-family: var(--font-heading); font-size: clamp(1.4rem, 2vw, 2rem); overflow-wrap: anywhere; }
    .overview-card, .linked-panel, .schedule-panel { border: 1px solid var(--c-border); border-radius: 1.15rem; background: var(--c-surface); box-shadow: 0 .45rem 1.5rem #60344e0d; }
    .overview-card { display: grid; grid-template-columns: minmax(0, 35%) minmax(0, 1fr); align-items: start; gap: 1.5rem; padding: .85rem; }
    .event-image { height: clamp(14rem, 22vw, 19rem); overflow: hidden; border-radius: .85rem; background: var(--c-surface-2); }
    .event-image img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center 45%; }
    .image-placeholder { display: grid; height: 100%; place-items: center; color: var(--c-accent-tint); }
    .image-placeholder .icon { width: 3rem; height: 3rem; }
    .overview-info { min-width: 0; padding: .25rem .5rem .25rem 0; overflow-wrap: anywhere; }
    .overview-info h3, .schedule-heading h3 { display: flex; align-items: center; gap: .55rem; margin: 0 0 .5rem; padding-block-end: .5rem; border-block-end: 1px solid var(--c-border); color: var(--c-heading); font-family: var(--font-heading); font-size: 1.25rem; }
    .overview-info p { display: flex; align-items: center; gap: .8rem; margin: 0; padding-block: .42rem; color: var(--c-text); font-size: .92rem; }
    .overview-info p .icon { color: var(--c-heading); }
    .overview-info p span { min-width: 0; }
    .overview-info b { display: inline-block; min-width: 7.5rem; margin-inline-end: .5rem; color: var(--c-heading); font-weight: 700; }
    .overview-info strong { color: var(--c-heading); }
    .linked-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .85rem; margin-block: .85rem; }
    .linked-panel { display: flex; flex-direction: column; min-width: 0; min-height: 10rem; padding: 1rem; overflow-wrap: anywhere; }
    .linked-panel h3 { margin: .55rem 0 .25rem; color: var(--c-heading); font-family: var(--font-heading); font-size: 1rem; }
    .panel-heading { display: flex; align-items: center; justify-content: space-between; gap: .75rem; margin-block-end: .4rem; }
    .panel-heading > span:last-child { display: grid; min-width: 1.5rem; min-height: 1.5rem; place-items: center; border-radius: 50%; color: var(--c-heading); background: var(--c-accent-soft); font-size: .78rem; font-weight: 700; }
    .card-icon { display: grid; width: 2.3rem; height: 2.3rem; place-items: center; border-radius: .65rem; color: var(--c-heading); background: var(--c-accent-soft); }
    .linked-row { display: flex; align-items: center; flex-wrap: wrap; gap: .35rem; padding-block: .5rem; border-block-start: 1px solid var(--c-border); font-size: .82rem; overflow-wrap: anywhere; }
    .linked-row a { font-weight: 650; }
    .empty-copy { margin: .2rem 0; color: var(--c-muted); font-size: .85rem; }
    .requirements-title { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .35rem; margin-block: .55rem .4rem; }
    .requirements-title h3 { margin: 0; }
    .card-link { display: inline-flex; align-items: center; min-height: 2rem; padding: .3rem .55rem; border: 1px solid var(--c-heading); border-radius: .65rem; background: var(--c-accent); color: var(--c-on-accent) !important; font-size: .7rem; font-weight: 700; text-decoration: none; white-space: nowrap; }
    .card-link:hover { background: var(--c-accent-hover); }
    .card-link:focus-visible { outline: 2px solid var(--c-heading); outline-offset: 2px; }
    .schedule-panel { padding: 1.2rem; }
    .schedule-heading { align-items: center; margin-block-end: .8rem; }
    .schedule-heading h3 { border: 0; margin: 0; padding: 0; }
    .session-row { display: flex; align-items: center; justify-content: space-between; gap: .75rem; margin-block: .4rem; padding: .65rem .8rem; border-radius: .7rem; background: var(--c-accent-soft); }
    .session-details { display: flex; align-items: center; flex-wrap: wrap; gap: .6rem; min-width: 0; overflow-wrap: anywhere; }
    .session-details .icon { color: var(--c-heading); }
    .session-time { padding-inline-start: .7rem; border-inline-start: 1px solid var(--c-border); color: var(--c-heading); font-weight: 650; }
    .session-actions, .schedule-actions, .ai-tools { display: flex; flex-wrap: wrap; gap: .5rem; }
    .session-actions { flex: none; }
    .schedule-panel h4 { margin: 1rem 0 .35rem; color: var(--c-heading); }
    .schedule-form { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .75rem; }
    .schedule-actions { grid-column: 1 / -1; }
    .button { min-height: 2.25rem; padding: .35rem .8rem; border: 1px solid var(--c-heading); border-radius: 999px; color: var(--c-heading); background: transparent; font: 650 .85rem var(--font); text-decoration: none; cursor: pointer; }
    .button-primary { color: var(--c-on-accent); background: var(--c-accent); }
    .button-primary:hover:not(:disabled) { background: var(--c-accent-hover); }
    .button-outline:hover:not(:disabled) { background: var(--c-accent-soft); }
    .button:disabled { cursor: wait; opacity: .65; }
    .form-error { color: var(--c-danger); }
    .ai-tools { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin-block-start: .85rem; }
    .ai-tools app-ai-slot { padding: .8rem; border: 1px solid var(--c-border); border-radius: .9rem; background: var(--c-surface); }
    @media (max-width: 55rem) { .linked-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .overview-info b { min-width: 6rem; } }
    @media (max-width: 40rem) { .event-details-page { width: calc(100% - 3rem); } .overview-card { grid-template-columns: 1fr; } .event-image { height: 14rem; } .overview-info { padding: .4rem; } .overview-info b { display: block; } .linked-grid, .ai-tools { grid-template-columns: 1fr; } .schedule-heading, .session-row { align-items: flex-start; flex-direction: column; } .schedule-form { grid-template-columns: 1fr; } .schedule-actions { grid-column: auto; } }
  `,
})
export class EventDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly repository = inject(EventsRepository);
  private readonly requirementsRepository = inject(EventRequirementsRepository);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly ordersRepository = inject(OrdersRepository);
  readonly event = signal<EventPlan | null>(null);
  readonly requirements = signal<EventRequirement[]>([]);
  readonly bookings = signal<Booking[]>([]);
  readonly rentals = signal<Rental[]>([]);
  readonly orders = signal<Order[]>([]);
  readonly isLoading = signal(true);
  readonly error = signal('');
  readonly isSaving = signal(false);
  readonly saveError = signal('');
  readonly editingSessionId = signal('');
  readonly pendingSessionDelete = signal('');
  readonly scheduleForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120), Validators.pattern(/\S/)] }),
    start: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^([01]\d|2[0-3]):[0-5]\d$/)] }),
    end: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^([01]\d|2[0-3]):[0-5]\d$/)] }),
  }, { validators: control => control.get('end')?.value > control.get('start')?.value ? null : { timeRange: true } });

  constructor() { void this.load(); }

  async load(): Promise<void> {
    const eventId = this.route.snapshot.paramMap.get('id') ?? '';
    this.isLoading.set(true);
    this.error.set('');
    try {
      const [event, requirements, bookings, rentals, orders] = await Promise.all([
        firstValueFrom(this.repository.get(eventId)),
        firstValueFrom(this.requirementsRepository.list({ eventId })),
        firstValueFrom(this.bookingsRepository.list({ eventId })),
        firstValueFrom(this.rentalsRepository.list({ eventId })),
        firstValueFrom(this.ordersRepository.list({ eventId })),
      ]);
      this.event.set(event);
      this.requirements.set(requirements);
      this.bookings.set(bookings);
      this.rentals.set(rentals);
      this.orders.set(orders);
    } catch { this.error.set('Could not load this event. Please try again.'); }
    finally { this.isLoading.set(false); }
  }

  async addSession(): Promise<void> {
    this.scheduleForm.markAllAsTouched();
    const event = this.event();
    if (!event || this.scheduleForm.invalid || this.isSaving()) return;
    this.isSaving.set(true);
    this.saveError.set('');
    const previous = (event.schedule ?? []).find(session => session.id === this.editingSessionId());
    const session: EventPlan['schedule'][number] = { ...previous, ...this.scheduleForm.getRawValue(), id: previous?.id ?? crypto.randomUUID(), type: previous?.type ?? 'session' };
    const schedule = previous ? (event.schedule ?? []).map(item => item.id === session.id ? session : item) : [...(event.schedule ?? []), session];
    try {
      this.event.set(await firstValueFrom(this.repository.update(event.id, { schedule })));
      this.editingSessionId.set('');
      this.scheduleForm.reset();
    } catch { this.saveError.set('Could not save the schedule. Please try again.'); }
    finally { this.isSaving.set(false); }
  }
  editSession(session: EventPlan['schedule'][number]): void {
    this.editingSessionId.set(session.id);
    this.scheduleForm.setValue({ title: session.title, start: session.start, end: session.end });
  }
  async removeSession(): Promise<void> {
    const event = this.event();
    const id = this.pendingSessionDelete();
    if (!event || !id || this.isSaving()) return;
    this.pendingSessionDelete.set(''); this.isSaving.set(true); this.saveError.set('');
    try {
      this.event.set(await firstValueFrom(this.repository.update(event.id, { schedule: (event.schedule ?? []).filter(session => session.id !== id) })));
      if (this.editingSessionId() === id) { this.editingSessionId.set(''); this.scheduleForm.reset(); }
    } catch { this.saveError.set('Could not remove schedule entry. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
}
