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
      <app-page-header title="Event details"><a class="back-link" routerLink="/events">My events</a></app-page-header>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="!event()" emptyTitle="Event not found" (retry)="load()">
      @if (event(); as item) {
        <div class="event-hero">
          <div><p class="eyebrow">YOUR CELEBRATION</p><h2>{{ item.name }}</h2><app-status-badge [status]="item.status" /></div>
          <a class="button button-outline" [routerLink]="['/events', item.id, 'requirements']">Manage requirements</a>
        </div>
        <section class="info-panel">
          <h3>Event information</h3>@if (item.venuePhotoUrl) { <img class="venue-photo" [src]="item.venuePhotoUrl" alt="Event venue" /> }
          <div class="summary-row"><span>{{ item.startDate | date }}</span><span>{{ item.location.name }}</span><span>{{ item.location.city }}</span><span>{{ item.attendees }} guests</span></div>
          <p class="description">{{ item.description }}</p>
          <p class="planned-budget">Planned budget: <strong>{{ item.budget.total }} {{ item.budget.currency }}</strong></p>
        </section>
        <div class="linked-grid">
          <section class="linked-panel">
            <div class="panel-heading"><h3>Requirements</h3><span>{{ requirements().length }}</span></div>
            @for (requirement of requirements(); track requirement.id) { <div class="linked-row"><span>{{ requirement.label }} × {{ requirement.quantity }}</span><app-status-badge [status]="requirement.status" /></div> }
            @empty { <p class="empty-copy">No requirements yet.</p> }
          </section>
          <section class="linked-panel">
            <div class="panel-heading"><h3>Bookings</h3><span>{{ bookings().length }}</span></div>
            @for (booking of bookings(); track booking.id) { <div class="linked-row"><a routerLink="/bookings">{{ booking.refName }}</a><span>{{ booking.price.total }} {{ booking.price.currency }}</span><app-status-badge [status]="booking.status" /></div> }
            @empty { <p class="empty-copy">No bookings yet.</p> }
          </section>
          <section class="linked-panel">
            <div class="panel-heading"><h3>Rentals</h3><span>{{ rentals().length }}</span></div>
            @for (rental of rentals(); track rental.id) { <div class="linked-row"><a [routerLink]="['/rentals', rental.id]">{{ rental.product.name }}</a><span>{{ rental.totalDue }} {{ rental.currency }}</span><app-status-badge [status]="rental.status" /></div> }
            @empty { <p class="empty-copy">No rentals yet.</p> }
          </section>
          <section class="linked-panel">
            <div class="panel-heading"><h3>Orders</h3><span>{{ orders().length }}</span></div>
            @for (order of orders(); track order.id) { <div class="linked-row"><a [routerLink]="['/shop/orders', order.id]">{{ order.orderNo }}</a><span>{{ order.totals.total }} {{ order.totals.currency }}</span><app-status-badge [status]="order.status" /></div> }
            @empty { <p class="empty-copy">No orders yet.</p> }
          </section>
        </div>
        <section class="schedule-panel">
          <div class="panel-heading schedule-heading"><h3>Schedule</h3><app-ai-slot feature="schedule-generator" label="Generate a schedule with AI" /></div>
          @for (session of item.schedule ?? []; track session.id) {
            <div class="session-row"><div><strong>{{ session.title }}</strong><span>{{ session.start }}–{{ session.end }}</span></div><div class="session-actions"><button class="button button-outline" type="button" (click)="editSession(session)" [disabled]="isSaving()">Edit</button><button class="button button-outline" type="button" (click)="pendingSessionDelete.set(session.id)" [disabled]="isSaving()">Remove</button></div></div>
          }
          @empty { <p class="empty-copy">No schedule entries yet.</p> }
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
    .venue-photo { width:100%; max-height:22rem; object-fit:cover; border-radius:.8rem; margin-bottom:1rem; }
    .event-details-page { width: min(100% - 2rem, 68rem); margin: 2rem auto 4rem; }
    .back-link { color: var(--c-heading); font-weight: 700; text-underline-offset: .2em; }
    .event-hero { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-block-end: 1rem; padding: clamp(1.1rem, 3vw, 1.8rem); border: 1px solid var(--c-border); border-radius: 1rem; background: linear-gradient(110deg, #fffaf4, var(--c-accent-soft)); }
    .event-hero h2 { margin: 0 0 .6rem; color: var(--c-heading); font-family: var(--font-heading); font-size: clamp(1.4rem, 3vw, 2rem); }
    .eyebrow { margin: 0 0 .4rem; color: var(--c-muted); font-size: .75rem; font-weight: 750; letter-spacing: .1em; }
    .info-panel, .linked-panel, .schedule-panel { padding: 1rem 1.2rem; border: 1px solid var(--c-border); border-radius: .9rem; background: var(--c-surface); }
    .info-panel h3, .panel-heading h3 { margin: 0; color: var(--c-heading); font-family: var(--font-heading); font-size: 1.25rem; }
    .summary-row { display: flex; flex-wrap: wrap; gap: .6rem 1rem; padding-block: .8rem; color: var(--c-text); }
    .summary-row span + span::before { content: '•'; margin-inline-end: 1rem; color: var(--c-accent-tint); }
    .description, .planned-budget { margin: .25rem 0; color: var(--c-muted); }
    .planned-budget strong { color: var(--c-heading); }
    .linked-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .85rem; margin-block: .85rem; }
    .panel-heading { display: flex; align-items: center; justify-content: space-between; gap: .75rem; margin-block-end: .75rem; }
    .panel-heading > span { display: grid; min-width: 1.8rem; min-height: 1.8rem; place-items: center; border-radius: 50%; color: var(--c-heading); background: var(--c-accent-soft); font-weight: 700; }
    .linked-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .5rem; padding-block: .6rem; border-block-start: 1px solid var(--c-border); }
    .linked-row a { color: var(--c-heading); font-weight: 650; }
    .empty-copy { margin: .2rem 0; color: var(--c-muted); }
    .schedule-panel { margin-block-start: .85rem; }
    .schedule-heading { align-items: flex-start; }
    .session-row { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding-block: .65rem; border-block-start: 1px solid var(--c-border); }
    .session-row > div:first-child { display: flex; flex-wrap: wrap; gap: .75rem; }
    .session-row span { color: var(--c-muted); }
    .session-actions, .schedule-actions, .ai-tools { display: flex; flex-wrap: wrap; gap: .6rem; }
    .schedule-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem 1rem; margin-block-start: 1rem; padding-block-start: 1rem; border-block-start: 1px solid var(--c-border); }
    .field-wide { grid-column: 1 / -1; }
    .button { min-height: 2.55rem; padding: .45rem .85rem; border: 1px solid var(--c-heading); border-radius: .7rem; color: var(--c-heading); background: transparent; font: 650 .95rem var(--font); text-decoration: none; cursor: pointer; }
    .button-primary { color: var(--c-on-accent); background: var(--c-accent); }
    .button-primary:hover:not(:disabled) { background: var(--c-accent-hover); }
    .button-outline:hover:not(:disabled) { background: var(--c-accent-soft); }
    .button:disabled { cursor: wait; opacity: .65; }
    .form-error { color: var(--c-danger); }
    .ai-tools { margin-block-start: .85rem; }
    @media (max-width: 44rem) { .event-hero { align-items: flex-start; flex-direction: column; } .linked-grid { grid-template-columns: minmax(0, 1fr); } .summary-row { flex-direction: column; } .summary-row span + span::before { content: none; } .session-row { align-items: flex-start; flex-direction: column; } .schedule-form { grid-template-columns: minmax(0, 1fr); } .field-wide { grid-column: auto; } }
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
