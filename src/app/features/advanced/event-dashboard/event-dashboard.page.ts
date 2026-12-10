// Module #25   |   Owner: Raghad   |   URL: /modules/event-dashboard
// One overview of bookings, suppliers, tasks, schedule, budget, payments, progress.
// Data used: events, bookings, rentals, orders, eventRequirements
// YOUR PROMPT: run  npm run task -- event-dashboard  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import type { EventPlan } from '@data/models/event-plan.model';
import type { Booking } from '@data/models/booking.model';
import type { Rental } from '@data/models/rental.model';
import type { Order } from '@data/models/order.model';
import type { EventRequirement } from '@data/models/event-requirement.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { BookingsRepository } from '@data/repositories/bookings.repository';
import { OrdersRepository } from '@data/repositories/orders.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { EventRequirementsRepository } from '@data/repositories/event-requirements.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import type { Payment } from '@data/models/payment.model';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';

@Component({
  selector: 'app-event-dashboard-page',
  imports: [ReactiveFormsModule, RouterLink, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  styleUrl: './raghad-palette.scss',
  template: `
    <section style="max-width: 50rem; margin: 2rem auto">
      <app-page-header title="Event dashboard" />
      <app-data-state [loading]="isLoading()" [error]="error()" [empty]="events().length === 0" emptyTitle="No events yet" (retry)="load()">
        <a empty-action routerLink="/events/new">Create event</a>
        <label>Event <select #picker [value]="selectedId()" (change)="selectEvent(picker.value)">@for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }</select></label>
        @if (selected(); as event) {
          <a [routerLink]="['/events', event.id]">Event details</a>
          <app-data-state [loading]="isLoadingDetails()" [error]="detailsError()" [empty]="false" (retry)="selectEvent(event.id)">
            <h2>Progress</h2><p>{{ progress() }}% of requirements complete</p><progress [value]="progress()" max="100" aria-label="Requirement progress"></progress>
            <h2>Budget</h2><p>Planned {{ event.budget.total }} {{ event.budget.currency }}</p>
            @for (total of committed(); track total.currency) { <p>Committed {{ total.amount }} {{ total.currency }}</p> }
            @empty { <p>No committed bookings, orders or rentals.</p> }
            <h2>Payments</h2>
            <p>Payment amounts are shown for the full payment; a payment can also cover another event.</p>
            @for (payment of payments(); track payment.id) { <p>{{ payment.reference }} · {{ payment.amount }} {{ payment.currency }} · {{ payment.status }}</p> }
            @empty { <p>No linked payments.</p> }
            <h2>Suppliers</h2>
            @for (supplier of suppliers(); track supplier) { <p>Company {{ supplier }}</p> } @empty { <p>No suppliers yet.</p> }
            <h2>Upcoming</h2><p>Event: {{ event.startDate }}</p>
            @for (booking of bookings(); track booking.id) { <p>{{ booking.date }} · {{ booking.refName }} · {{ booking.status }}</p> }
            <h2>Schedule</h2>
            @for (session of event.schedule ?? []; track session.id) { <p>{{ session.start }}–{{ session.end }} {{ session.title }}</p> } @empty { <p>No schedule yet.</p> }
          </app-data-state>
          <h2>Tasks</h2>
          @for (task of event.tasks ?? []; track task.id) { <label><input type="checkbox" [checked]="task.done" [disabled]="isSaving()" (change)="toggleTask(task.id)" />{{ task.title }}</label> } @empty { <p>No tasks yet.</p> }
          <app-form-field label="New task" [control]="taskTitle"><input [formControl]="taskTitle" /></app-form-field>
          <button type="button" (click)="addTask()" [disabled]="isSaving()">Add task</button>
          @if (saveError()) { <p role="alert">{{ saveError() }}</p> }
        }
      </app-data-state>
    </section>
  `,
})
export class EventDashboardPage {
  private readonly repository = inject(EventsRepository);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly bookingsRepository = inject(BookingsRepository);
  private readonly rentalsRepository = inject(RentalsRepository);
  private readonly ordersRepository = inject(OrdersRepository);
  private readonly requirementsRepository = inject(EventRequirementsRepository);
  private readonly paymentsRepository = inject(PaymentsRepository);
  readonly payments = signal<Payment[]>([]);
  private requestNumber = 0;
  readonly events = signal<EventPlan[]>([]);
  readonly selectedId = signal('');
  readonly selected = computed(() => this.events().find(event => event.id === this.selectedId()) ?? null);
  readonly bookings = signal<Booking[]>([]);
  readonly rentals = signal<Rental[]>([]);
  readonly orders = signal<Order[]>([]);
  readonly requirements = signal<EventRequirement[]>([]);
  readonly isLoading = signal(true);
  readonly isLoadingDetails = signal(false);
  readonly isSaving = signal(false);
  readonly error = signal('');
  readonly detailsError = signal('');
  readonly saveError = signal('');
  readonly taskTitle = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120), Validators.pattern(/\S/)] });
  readonly progress = computed(() => this.requirements().length ? Math.round(this.requirements().filter(item => item.status === 'done').length / this.requirements().length * 100) : 0);
  readonly suppliers = computed(() => Array.from(new Set([...this.bookings(), ...this.rentals(), ...this.orders()].map(item => item.companyId))));
  readonly committed = computed(() => {
    const amounts = [
      ...this.bookings().filter(item => ['accepted', 'completed'].includes(item.status)).map(item => ({ currency: item.price.currency, amount: item.price.total })),
      ...this.rentals().filter(item => !['requested', 'rejected', 'cancelled'].includes(item.status)).map(item => ({ currency: item.currency, amount: item.totalDue })),
      ...this.orders().filter(item => !['pending', 'cancelled', 'refunded'].includes(item.status)).map(item => ({ currency: item.totals.currency, amount: item.totals.total })),
    ];
    return Array.from(new Set(amounts.map(item => item.currency))).map(currency => ({ currency, amount: amounts.filter(item => item.currency === currency).reduce((sum, item) => sum + item.amount, 0) }));
  });
  constructor() { void this.load(); }
  async load(): Promise<void> {
    this.isLoading.set(true);
    this.error.set('');
    try {
      const userId = this.auth.profile()?.id;
      this.events.set(userId ? await firstValueFrom(this.repository.list({ userId })) : []);
      const requestedId = this.route.snapshot.queryParamMap.get('event');
      const event = this.events().find(item => item.id === requestedId) ?? this.events()[0];
      if (event) await this.selectEvent(event.id);
    } catch { this.error.set('Could not load events. Please try again.'); }
    finally { this.isLoading.set(false); }
  }
  async selectEvent(eventId: string): Promise<void> {
    if (!this.events().some(event => event.id === eventId)) return;
    this.selectedId.set(eventId);
    const request = ++this.requestNumber;
    this.isLoadingDetails.set(true);
    this.detailsError.set('');
    try {
      const [bookings, rentals, orders, requirements, payments] = await Promise.all([
        firstValueFrom(this.bookingsRepository.list({ eventId })), firstValueFrom(this.rentalsRepository.list({ eventId })),
        firstValueFrom(this.ordersRepository.list({ eventId })), firstValueFrom(this.requirementsRepository.list({ eventId })),
        firstValueFrom(this.paymentsRepository.list({ userId: this.auth.profile()?.id ?? '' })),
      ]);
      if (request !== this.requestNumber) return;
      this.bookings.set(bookings); this.rentals.set(rentals); this.orders.set(orders); this.requirements.set(requirements);
      const orderIds = new Set(orders.map(item => item.id));
      const rentalIds = new Set(rentals.map(item => item.id));
      const bookingIds = new Set(bookings.map(item => item.id));
      this.payments.set(payments.filter(payment => (payment.targets ?? []).some(target =>
        (target.type === 'order' && orderIds.has(target.id)) || (target.type === 'rental' && rentalIds.has(target.id)) || (target.type === 'booking' && bookingIds.has(target.id)))));
    } catch { if (request === this.requestNumber) this.detailsError.set('Could not load event widgets. Please retry.'); }
    finally { if (request === this.requestNumber) this.isLoadingDetails.set(false); }
  }
  async addTask(): Promise<void> {
    this.taskTitle.markAsTouched();
    const event = this.selected();
    if (!event || this.taskTitle.invalid) return;
    await this.saveTasks(event, [...(event.tasks ?? []), { id: crypto.randomUUID(), title: this.taskTitle.value.trim(), done: false }]);
    if (!this.saveError()) this.taskTitle.reset();
  }
  async toggleTask(id: string): Promise<void> {
    const event = this.selected();
    if (event) await this.saveTasks(event, (event.tasks ?? []).map(task => task.id === id ? { ...task, done: !task.done } : task));
  }
  private async saveTasks(event: EventPlan, tasks: EventPlan['tasks']): Promise<void> {
    if (this.isSaving()) return;
    this.isSaving.set(true);
    this.saveError.set('');
    try {
      const updated = await firstValueFrom(this.repository.update(event.id, { tasks }));
      this.events.update(events => events.map(item => item.id === updated.id ? updated : item));
    } catch { this.saveError.set('Could not save tasks. Please retry.'); }
    finally { this.isSaving.set(false); }
  }
}
