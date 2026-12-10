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
    <section style="max-width: 50rem; margin: 2rem auto">
      <app-page-header title="Event details"><a routerLink="/events">My events</a></app-page-header>
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="!event()" emptyTitle="Event not found" (retry)="load()">
      @if (event(); as item) {
        <h2>{{ item.name }}</h2><app-status-badge [status]="item.status" />
        <p>{{ item.description }}</p>
        <p>{{ item.startDate | date }} · {{ item.location.name }} · {{ item.location.city }} · {{ item.attendees }} guests</p>
        <p>Planned budget: {{ item.budget.total }} {{ item.budget.currency }}</p>
        <a [routerLink]="['/events', item.id, 'requirements']">Manage requirements</a>
        <h3>Requirements</h3>
        @for (requirement of requirements(); track requirement.id) { <p>{{ requirement.label }} × {{ requirement.quantity }} <app-status-badge [status]="requirement.status" /></p> }
        @empty { <p>No requirements yet.</p> }
        <h3>Bookings</h3>
        @for (booking of bookings(); track booking.id) { <p><a routerLink="/bookings">{{ booking.refName }}</a> · {{ booking.price.total }} {{ booking.price.currency }} <app-status-badge [status]="booking.status" /></p> }
        @empty { <p>No bookings yet.</p> }
        <h3>Rentals</h3>
        @for (rental of rentals(); track rental.id) { <p><a [routerLink]="['/rentals', rental.id]">{{ rental.product.name }}</a> · {{ rental.totalDue }} {{ rental.currency }} <app-status-badge [status]="rental.status" /></p> }
        @empty { <p>No rentals yet.</p> }
        <h3>Orders</h3>
        @for (order of orders(); track order.id) { <p><a [routerLink]="['/shop/orders', order.id]">{{ order.orderNo }}</a> · {{ order.totals.total }} {{ order.totals.currency }} <app-status-badge [status]="order.status" /></p> }
        @empty { <p>No orders yet.</p> }
        <h3>Schedule</h3>
        @for (session of item.schedule ?? []; track session.id) {
          <p>{{ session.start }}–{{ session.end }} {{ session.title }}
            <button type="button" (click)="editSession(session)" [disabled]="isSaving()">Edit</button>
            <button type="button" (click)="pendingSessionDelete.set(session.id)" [disabled]="isSaving()">Remove</button>
          </p>
        }
        @empty { <p>No schedule entries yet.</p> }
        <form [formGroup]="scheduleForm" (ngSubmit)="addSession()" novalidate>
          <app-form-field label="Session title" [control]="scheduleForm.controls.title"><input [formControl]="scheduleForm.controls.title" /></app-form-field>
          <app-form-field label="Start" [control]="scheduleForm.controls.start"><input type="time" [formControl]="scheduleForm.controls.start" /></app-form-field>
          <app-form-field label="End" [control]="scheduleForm.controls.end"><input type="time" [formControl]="scheduleForm.controls.end" /></app-form-field>
          @if (scheduleForm.hasError('timeRange') && scheduleForm.touched) { <p role="alert">End time must follow start time.</p> }
          <button type="submit" [disabled]="isSaving()">{{ editingSessionId() ? 'Save session' : 'Add session' }}</button>
          <button type="button" (click)="editingSessionId.set(''); scheduleForm.reset()" [disabled]="isSaving()">Reset</button>
        </form>
        @if (saveError()) { <p role="alert">{{ saveError() }}</p> }
      }
      <!-- AI SLOT: Button in the Schedule section. Keep this tag; the AI owner builds /ai/schedule-generator. -->
      <app-ai-slot feature="schedule-generator" label="Generate a schedule with AI" />
      <!-- AI SLOT: Card in the Summary section. Keep this tag; the AI owner builds /ai/feasibility-analyzer. -->
      <app-ai-slot feature="feasibility-analyzer" label="Is my plan realistic?" />
      <!-- AI SLOT: Card at the bottom. Keep this tag; the AI owner builds /ai/risk-planner. -->
      <app-ai-slot feature="risk-planner" label="What could go wrong?" />
      </app-data-state>
      <app-confirm-dialog [open]="pendingSessionDelete() !== ''" title="Remove schedule entry?" confirmLabel="Remove" [danger]="true" (confirmed)="removeSession()" (cancelled)="pendingSessionDelete.set('')" />
    </section>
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
